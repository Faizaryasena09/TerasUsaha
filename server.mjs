// Server kustom TerasUsaha: Next.js + WebSocket chat internal di port yang sama.
// Dipakai untuk `npm run dev`, `npm run start`, dan CMD Docker (tanpa port tambahan).
import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number(process.env.PORT || 3000);
const internalBase = `http://127.0.0.1:${port}`;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();
// getUpgradeHandler() hanya boleh dipanggil setelah prepare() selesai.
const upgradeHandler = typeof app.getUpgradeHandler === "function" ? app.getUpgradeHandler() : null;

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error("[TerasUsaha] Request handler error:", error);
    if (!res.headersSent) res.statusCode = 500;
    res.end("Internal Server Error");
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
/** @type {Map<string, Set<import("ws").WebSocket>>} */
const socketsByUser = new Map();

function registerSocket(ws) {
  let set = socketsByUser.get(ws.user.id);
  if (!set) {
    set = new Set();
    socketsByUser.set(ws.user.id, set);
  }
  set.add(ws);
}

function unregisterSocket(ws) {
  const set = socketsByUser.get(ws.user?.id);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) socketsByUser.delete(ws.user.id);
}

function safeSend(ws, payload) {
  try {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
  } catch {
    // soket mungkin sedang menutup
  }
}

// Route handler Next.js memanggil fungsi ini (proses sama) untuk broadcast realtime.
globalThis.__terasChatBroadcast = ({ userIds, event }) => {
  const raw = JSON.stringify(event);
  for (const userId of userIds || []) {
    const set = socketsByUser.get(userId);
    if (!set) continue;
    for (const ws of set) {
      try {
        if (ws.readyState === ws.OPEN) ws.send(raw);
      } catch {
        // abaikan soket yang gagal
      }
    }
  }
};

function readSessionCookie(header) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === "teras_session") {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

async function authenticateUpgrade(req) {
  const token = readSessionCookie(req.headers.cookie);
  if (!token) return null;
  const res = await fetch(`${internalBase}/api/chat/me`, {
    headers: { cookie: `teras_session=${encodeURIComponent(token)}` },
  });
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  if (!json || json.ok !== true || !json.user?.id) return null;
  return { user: json.user, token };
}

server.on("upgrade", (req, socket, head) => {
  let pathname = "";
  try {
    pathname = new URL(req.url || "/", "http://localhost").pathname;
  } catch {
    pathname = "";
  }
  if (pathname !== "/api/chat/ws") {
    if (upgradeHandler) upgradeHandler(req, socket, head);
    else socket.destroy();
    return;
  }
  authenticateUpgrade(req)
    .then((auth) => {
      if (!auth) {
        try {
          socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
        } catch {
          // abaikan
        }
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        ws.user = auth.user;
        ws.sessionToken = auth.token;
        ws.isAlive = true;
        wss.emit("connection", ws, req);
      });
    })
    .catch((error) => {
      console.error("[TerasUsaha] Autentikasi WebSocket gagal:", error);
      try {
        socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
      } catch {
        // abaikan
      }
      socket.destroy();
    });
});

async function handleClientMessage(ws, data) {
  let msg;
  try {
    msg = JSON.parse(String(data));
  } catch {
    safeSend(ws, { type: "error", error: "Format pesan tidak valid." });
    return;
  }
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "ping") {
    safeSend(ws, { type: "pong" });
    return;
  }
  if (msg.type === "send") {
    const clientId = typeof msg.clientId === "string" ? msg.clientId.slice(0, 80) : undefined;
    try {
      const res = await fetch(`${internalBase}/api/chat/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `teras_session=${encodeURIComponent(ws.sessionToken)}`,
        },
        body: JSON.stringify({ to: String(msg.to ?? ""), body: String(msg.body ?? ""), kind: typeof msg.kind === "string" ? msg.kind : "text", fileUrl: typeof msg.fileUrl === "string" ? msg.fileUrl : undefined, fileName: typeof msg.fileName === "string" ? msg.fileName : undefined, fileMime: typeof msg.fileMime === "string" ? msg.fileMime : undefined, fileSize: typeof msg.fileSize === "number" ? msg.fileSize : undefined, lat: typeof msg.lat === "number" ? msg.lat : undefined, lon: typeof msg.lon === "number" ? msg.lon : undefined, replyToId: typeof msg.replyToId === "string" ? msg.replyToId : undefined, clientId }),
      });
      const json = await res.json().catch(() => null);
      if (!json || json.ok !== true) {
        safeSend(ws, {
          type: "error",
          code: json?.code ?? "SEND_FAILED",
          error: json?.error ?? "Pesan gagal dikirim.",
          clientId: clientId ?? null,
        });
      } else {
        safeSend(ws, { type: "ack", clientId: clientId ?? null, messageId: json.message?.id ?? null });
      }
    } catch (error) {
      console.error("[TerasUsaha] Gagal meneruskan pesan chat:", error);
      safeSend(ws, { type: "error", error: "Pesan gagal dikirim. Coba lagi.", clientId: clientId ?? null });
    }
  }
}

wss.on("connection", (ws) => {
  registerSocket(ws);
  safeSend(ws, { type: "ready", userId: ws.user.id });
  ws.on("pong", () => {
    ws.isAlive = true;
  });
  ws.on("message", (data) => {
    void handleClientMessage(ws, data);
  });
  ws.on("close", () => unregisterSocket(ws));
  ws.on("error", () => unregisterSocket(ws));
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      // abaikan
    }
  }
}, 30_000);
heartbeat.unref?.();

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[TerasUsaha] Menerima ${signal}, menutup server...`);
  clearInterval(heartbeat);
  for (const ws of wss.clients) {
    try {
      ws.close(1001, "Server berhenti");
    } catch {
      // abaikan
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

server.on("error", (error) => {
  console.error("[TerasUsaha] Server error:", error);
  process.exit(1);
});

server.listen(port, hostname, () => {
  console.log(`> TerasUsaha siap di http://${hostname}:${port} (${dev ? "development" : "production"}) · WebSocket chat: /api/chat/ws`);
});
