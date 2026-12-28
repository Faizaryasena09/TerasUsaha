"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, MapPin, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { formatDate, formatTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

type ChatRole = "customer" | "mitra" | "admin";

type ChatPartner = {
  id: string;
  name: string;
  role: ChatRole;
  storeName: string | null;
  avatarUrl: string | null;
  lastActiveAt: string | null;
};

type ChatMessage = {
  id: string;
  threadId: string;
  senderId: string;
  kind: "text" | "image" | "file" | "location";
  body: string;
  fileUrl: string | null;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  lat: number | null;
  lon: number | null;
  createdAt: string;
  readAt: string | null;
  replyToId: string | null;
  replyBody: string | null;
  replySenderName: string | null;
};

type ChatThread = {
  id: string;
  other: ChatPartner;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  updatedAt: string;
};

type RealtimeEvent =
  | { type: "ready"; userId: string }
  | { type: "pong" }
  | { type: "ack"; clientId: string | null; messageId: string | null }
  | {
      type: "message";
      message: ChatMessage;
      threadId: string;
      senderId: string;
      recipientId: string;
      clientId: string | null;
    }
  | { type: "read"; threadId: string; by: string }
  | { type: "error"; error?: string; clientId?: string | null };

const ROLE_LABEL: Record<ChatRole, string> = {
  customer: "Pembeli",
  mitra: "Mitra",
  admin: "Admin TerasUsaha",
};

function partnerLabel(partner: ChatPartner): string {
  if (partner.role === "mitra" && partner.storeName) return `Mitra · ${partner.storeName}`;
  return ROLE_LABEL[partner.role] ?? "Pengguna";
}

function partnerSubtitle(partner: ChatPartner): string {
  if (partner.role === "mitra" && partner.storeName) return partner.name;
  return ROLE_LABEL[partner.role] ?? "Pengguna";
}

function sameDay(a: string, b: string): boolean {
  return formatDate(a) === formatDate(b);
}

function threadTime(iso: string): string {
  return sameDay(iso, new Date().toISOString()) ? formatTime(iso) : formatDate(iso);
}

function lastSeenLabel(iso: string | null): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diffMin = Math.floor((Date.now() - t) / 60000);
  if (diffMin < 2) return "Aktif baru saja";
  if (diffMin < 60) return `Terakhir aktif ${diffMin} menit lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Terakhir aktif ${diffHr} jam lalu`;
  return `Terakhir aktif ${formatDate(iso)}`;
}

function renderMessageBody(text: string, mine: boolean) {
  const urlRe = /(https?:\/\/[^\s<>"']+)/g;
  const parts = text.split(urlRe);
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noreferrer noopener"
          className={cn("break-all underline underline-offset-2", mine ? "text-white" : "text-primary-dark")}
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function ChatClient({
  user,
  initialWith,
}: {
  user: { id: string; name: string; role: ChatRole };
  initialWith: string;
}) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [activeOtherId, setActiveOtherId] = useState<string | null>(null);
  const [other, setOther] = useState<ChatPartner | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [wsStatus, setWsStatus] = useState<"connecting" | "open" | "offline">("connecting");
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const [pendingFile, setPendingFile] = useState<{ file: File; url: string; isImage: boolean } | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeOtherRef = useRef<string | null>(null);
  const activeThreadRef = useRef<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    activeOtherRef.current = activeOtherId;
  }, [activeOtherId]);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, activeOtherId, scrollToBottom]);

  const loadThreads = useCallback(async (): Promise<ChatThread[]> => {
    const res = await fetch("/api/chat/threads", { cache: "no-store" });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; threads?: ChatThread[]; error?: string } | null;
    if (!json?.ok || !Array.isArray(json.threads)) throw new Error(json?.error ?? "Gagal memuat daftar percakapan.");
    setThreads(json.threads);
    return json.threads;
  }, []);

  const openChat = useCallback(
    async (otherId: string) => {
      if (!otherId) return;
      setChatError("");
      setActiveOtherId(otherId);
      setMessagesLoading(true);
      try {
        const res = await fetch(`/api/chat/messages?with=${encodeURIComponent(otherId)}`, { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as
          | { ok?: boolean; threadId?: string | null; other?: ChatPartner; messages?: ChatMessage[]; error?: string }
          | null;
        if (!json?.ok || !json.other) throw new Error(json?.error ?? "Gagal memuat pesan.");
        setOther(json.other);
        setMessages(json.messages ?? []);
        activeThreadRef.current = json.threadId ?? null;
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/chat?with=${encodeURIComponent(otherId)}`);
        }
        // Tandai thread aktif sebagai sudah dibaca di daftar.
        setThreads((prev) => prev.map((t) => (t.other.id === otherId ? { ...t, unreadCount: 0 } : t)));
      } catch (error) {
        setChatError(error instanceof Error ? error.message : "Gagal memuat pesan.");
        setMessages([]);
      } finally {
        setMessagesLoading(false);
      }
    },
    [],
  );

  // Muat daftar percakapan & buka chat awal.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await loadThreads();
        if (cancelled) return;
        if (initialWith) {
          void openChat(initialWith);
        } else if (!autoOpenedRef.current && list.length > 0 && window.matchMedia("(min-width: 1024px)").matches) {
          autoOpenedRef.current = true;
          void openChat(list[0].other.id);
        }
      } catch (error) {
        if (!cancelled) setChatError(error instanceof Error ? error.message : "Gagal memuat daftar percakapan.");
      } finally {
        if (!cancelled) setThreadsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialWith, loadThreads, openChat]);

  // Koneksi WebSocket realtime (port & origin yang sama, path /api/chat/ws).
  useEffect(() => {
    let stopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let socket: WebSocket | null = null;

    const handleEvent = (event: RealtimeEvent) => {
      if (event.type === "ack") {
        if (pendingRef.current && (!event.clientId || event.clientId === pendingRef.current)) {
          pendingRef.current = null;
          setSending(false);
        }
        return;
      }
      if (event.type === "error") {
        if (event.clientId && event.clientId === pendingRef.current) {
          pendingRef.current = null;
          setSending(false);
        }
        toast.error(event.error || "Pesan gagal dikirim.");
        return;
      }
      if (event.type === "read") {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === user.id && m.threadId === event.threadId && !m.readAt ? { ...m, readAt: new Date().toISOString() } : m)),
        );
        return;
      }
      if (event.type !== "message") return;

      const msg = event.message;
      const partnerId = event.senderId === user.id ? event.recipientId : event.senderId;
      const isMine = event.senderId === user.id;
      const isActive = activeOtherRef.current === partnerId;

      if (isMine && pendingRef.current && event.clientId && event.clientId === pendingRef.current) {
        pendingRef.current = null;
        setSending(false);
      }

      if (isActive) {
        activeThreadRef.current = event.threadId;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (!isMine) {
          // Sedang dibuka: langsung tandai dibaca agar pengirim melihat status "Dibaca".
          void fetch("/api/chat/read", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ with: partnerId }),
          }).catch(() => undefined);
        }
      }

      setThreads((prev) => {
        const existing = prev.find((t) => t.other.id === partnerId);
        if (!existing) {
          void loadThreads().catch(() => undefined);
          return prev;
        }
        const updated: ChatThread = {
          ...existing,
          id: event.threadId,
          lastMessage: msg,
          unreadCount: isActive || isMine ? existing.unreadCount : existing.unreadCount + 1,
          updatedAt: msg.createdAt,
        };
        return [updated, ...prev.filter((t) => t.other.id !== partnerId)];
      });
    };

    const connect = () => {
      if (stopped) return;
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      try {
        socket = new WebSocket(`${proto}://${window.location.host}/api/chat/ws`);
      } catch {
        setWsStatus("offline");
        retryTimer = setTimeout(connect, 4000);
        return;
      }
      wsRef.current = socket;
      setWsStatus("connecting");
      socket.onopen = () => {
        if (!stopped) setWsStatus("open");
      };
      socket.onmessage = (raw) => {
        try {
          handleEvent(JSON.parse(String(raw.data)) as RealtimeEvent);
        } catch {
          // abaikan payload tidak dikenal
        }
      };
      socket.onclose = () => {
        if (wsRef.current === socket) wsRef.current = null;
        if (stopped) return;
        setWsStatus("offline");
        retryTimer = setTimeout(connect, 3000);
      };
      socket.onerror = () => {
        // onclose akan menangani reconnect
      };
    };

    connect();
    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      wsRef.current = null;
    };
  }, [loadThreads, user.id]);

  async function sendPayload(payload: { kind?: ChatMessage["kind"]; body?: string; fileUrl?: string; fileName?: string; fileMime?: string; fileSize?: number; lat?: number; lon?: number; replyToId?: string | null }) {
    if (!activeOtherId || sending) return;
    const kind = payload.kind ?? "text";
    const body = (payload.body ?? "").trim();
    if (kind === "text" && !body) return;
    setSending(true);
    setChatError("");
    const clientId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const target = activeOtherId;
    const ws = wsRef.current;
    const full = { type: "send", to: target, clientId, kind, body, ...payload, replyToId: payload.replyToId ?? null };

    if (ws && ws.readyState === WebSocket.OPEN && kind === "text") {
      pendingRef.current = clientId;
      setDraft("");
      setReplyTo(null);
      ws.send(JSON.stringify(full));
      setTimeout(() => {
        if (pendingRef.current === clientId) {
          pendingRef.current = null;
          setSending(false);
          toast.error("Pesan belum terkonfirmasi. Periksa koneksi lalu coba lagi.");
        }
      }, 12_000);
      return;
    }

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: target, clientId, kind, body, fileUrl: payload.fileUrl, fileName: payload.fileName, fileMime: payload.fileMime, fileSize: payload.fileSize, lat: payload.lat, lon: payload.lon, replyToId: payload.replyToId ?? null }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: ChatMessage; error?: string } | null;
      if (!json?.ok || !json.message) {
        toast.error(json?.error ?? "Pesan gagal dikirim.");
        return;
      }
      const msg = json.message;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setThreads((prev) => {
        const existing = prev.find((t) => t.other.id === target);
        if (!existing) {
          void loadThreads().catch(() => undefined);
          return prev;
        }
        const updated: ChatThread = { ...existing, lastMessage: msg, updatedAt: msg.createdAt, unreadCount: existing.unreadCount };
        return [updated, ...prev.filter((t) => t.other.id !== target)];
      });
      if (kind === "text") setDraft("");
      setReplyTo(null);
    } catch {
      toast.error("Tidak dapat terhubung ke server chat. Coba lagi.");
    } finally {
      setSending(false);
      pendingRef.current = null;
    }
  }

  async function sendMessage() {
    await sendPayload({ kind: "text", body: draft, replyToId: replyTo?.id ?? null });
  }

  async function handlePickFile(file: File | null) {
    if (!file || !activeOtherId) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Ukuran file maksimal 10 MB.");
      return;
    }
    const isImage = (file.type || "").startsWith("image/");
    const url = isImage ? URL.createObjectURL(file) : "";
    setPendingFile({ file, url, isImage });
  }

  async function sendPendingFile() {
    if (!pendingFile || !activeOtherId || sending) return;
    setSending(true);
    try {
      const form = new FormData();
      form.append("file", pendingFile.file);
      form.append("folder", "chat");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
      if (!json?.ok || !json.url) {
        toast.error(json?.error ?? "Gagal mengunggah file.");
        return;
      }
      await sendPayload({
        kind: pendingFile.isImage ? "image" : "file",
        body: draft.trim(),
        fileUrl: json.url,
        fileName: pendingFile.file.name,
        fileMime: pendingFile.file.type,
        fileSize: pendingFile.file.size,
        replyToId: replyTo?.id ?? null,
      });
      setDraft("");
      if (pendingFile.url) URL.revokeObjectURL(pendingFile.url);
      setPendingFile(null);
    } catch {
      toast.error("Gagal mengunggah file. Coba lagi.");
    } finally {
      setSending(false);
    }
  }

  async function shareLocation() {
    if (!activeOtherId) return;
    if (!navigator.geolocation) {
      toast.error("Perangkat ini tidak mendukung berbagi lokasi.");
      return;
    }
    setSending(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await sendPayload({ kind: "location", body: "Lokasi saya", lat: pos.coords.latitude, lon: pos.coords.longitude });
        } finally {
          setSending(false);
        }
      },
      () => {
        setSending(false);
        toast.error("Lokasi tidak bisa diambil. Izinkan akses lokasi lalu coba lagi.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (pendingFile) void sendPendingFile();
      else void sendMessage();
    }
  }

  const otherInitials = useMemo(() => (other ? initials(other.name) : ""), [other]);

  return (
    <div className="grid gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
      {/* Daftar percakapan */}
      <section
        className={cn(
          "flex h-[calc(100dvh-260px)] min-h-[560px] max-h-[720px] flex-col overflow-hidden rounded-2xl border border-line bg-surface",
          activeOtherId ? "hidden lg:flex" : "flex",
        )}
        aria-label="Daftar percakapan"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.12em] text-ink">Percakapan</h2>
          <span className="text-[11px] font-medium text-muted">{threads.length} obrolan</span>
        </div>
        <div className="max-h-[620px] flex-1 overflow-y-auto">
          {threadsLoading ? (
            <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat percakapan…
            </p>
          ) : threads.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <MessageCircle className="mx-auto size-8 text-muted" aria-hidden="true" />
              <p className="mt-3 font-display text-sm font-bold text-ink">Belum ada percakapan</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Mulai chat dari halaman toko, detail pesanan, atau daftar pesanan mitra. Semua pesan tersimpan di dalam web ini.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/stores">Lihat Toko</Link>
                </Button>
                {user.role === "mitra" ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/mitra/orders">Pesanan Masuk</Link>
                  </Button>
                ) : user.role === "admin" ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/admin/mitra">Daftar Mitra</Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/customer/orders">Pesanan Saya</Link>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {threads.map((thread) => {
                const active = thread.other.id === activeOtherId;
                const last = thread.lastMessage;
                return (
                  <li key={thread.id}>
                    <button
                      type="button"
                      onClick={() => void openChat(thread.other.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors",
                        active ? "bg-primary-soft" : "hover:bg-background",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold",
                          thread.other.role === "mitra" ? "bg-primary text-white" : thread.other.role === "admin" ? "bg-amber-100 text-amber-800" : "bg-primary-light text-primary-dark",
                        )}
                        aria-hidden="true"
                      >
                        {initials(thread.other.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-display text-sm font-bold text-ink">{thread.other.name}</span>
                          <span className="shrink-0 text-[10px] text-muted">{last ? threadTime(last.createdAt) : ""}</span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5">
                          <span className="truncate text-[11px] font-medium text-primary">{partnerLabel(thread.other)}</span>
                          {thread.unreadCount > 0 ? (
                            <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[10px] font-bold leading-5 text-ink">
                              {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
                            </span>
                          ) : null}
                        </span>
                        <span className={cn("mt-1 block truncate text-xs", thread.unreadCount > 0 ? "font-semibold text-ink" : "text-muted")}>
                          {last ? `${last.senderId === user.id ? "Anda: " : ""}${last.body || (last.kind === "image" ? "Foto" : last.kind === "file" ? (last.fileName || "File") : last.kind === "location" ? "Lokasi" : "Pesan")}` : "Belum ada pesan"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Panel percakapan */}
      <section
        className={cn(
          "h-[calc(100dvh-260px)] min-h-[560px] max-h-[720px] flex-col overflow-hidden rounded-2xl border border-line bg-surface",
          activeOtherId ? "flex" : "hidden lg:flex",
        )}
        aria-label="Percakapan aktif"
      >
        {activeOtherId ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setActiveOtherId(null);
                  setOther(null);
                  setMessages([]);
                  activeOtherRef.current = null;
                  activeThreadRef.current = null;
                  if (typeof window !== "undefined") window.history.replaceState(null, "", "/chat");
                }}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-ink transition-colors hover:bg-primary-soft lg:hidden"
                aria-label="Kembali ke daftar percakapan"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold",
                  other?.role === "mitra" ? "bg-primary text-white" : other?.role === "admin" ? "bg-amber-100 text-amber-800" : "bg-primary-light text-primary-dark",
                )}
                aria-hidden="true"
              >
                {other ? initials(other.name) : "?"}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-base font-bold text-ink">{other?.name ?? "Memuat percakapan..."}</h2>
                <p className="truncate text-xs text-muted">
                  {other ? partnerSubtitle(other) : "Mengambil detail percakapan"}
                  {other?.lastActiveAt ? <span className="text-muted/80"> · {lastSeenLabel(other.lastActiveAt)}</span> : null}
                </p>
              </div>
            </div>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-background/60 px-4 py-5 sm:px-5" aria-live="polite">
              {messagesLoading ? (
                <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat pesan...</p>
              ) : messages.length === 0 ? (
                <div className="mx-auto max-w-sm py-12 text-center">
                  <MessageCircle className="mx-auto size-8 text-muted" aria-hidden="true" />
                  <p className="mt-3 font-display text-sm font-bold text-ink">Belum ada pesan</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    Tulis pesan pertama untuk {other?.name ?? "pengguna ini"}. Percakapan ini hanya terlihat oleh Anda berdua.
                  </p>
                </div>
              ) : (
                messages.map((m, index) => {
                  const mine = m.senderId === user.id;
                  const prev = messages[index - 1];
                  const showDate = !prev || !sameDay(prev.createdAt, m.createdAt);
                  return (
                    <div key={m.id}>
                      {showDate ? (
                        <p className="my-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                          {formatDate(m.createdAt)}
                        </p>
                      ) : null}
                      <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                        <div
                          className={cn(
                            "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[75%]",
                            mine
                              ? "rounded-br-md bg-primary text-white"
                              : "rounded-bl-md border border-line bg-surface text-ink",
                          )}
                        >
                          {m.replyBody ? (
                            <div className={cn("mb-2 rounded-lg border-l-2 px-2.5 py-1.5 text-xs", mine ? "border-white/50 bg-white/10 text-white/85" : "border-primary/40 bg-primary-soft/60 text-muted")}>
                              <p className={cn("font-semibold", mine ? "text-white" : "text-primary-dark")}>{m.replySenderName || "Pesan"}</p>
                              <p className="truncate">{m.replyBody}</p>
                            </div>
                          ) : null}
                          {m.kind === "image" && m.fileUrl ? (
                            <button type="button" onClick={() => setPreviewImage({ url: m.fileUrl!, name: m.fileName || "Gambar" })} className="block w-full overflow-hidden rounded-lg text-left">
                              <img src={m.fileUrl} alt={m.fileName || "Gambar"} className="max-h-72 w-full rounded-lg object-cover" />
                            </button>
                          ) : null}
                          {m.kind === "file" && m.fileUrl ? (
                            <button type="button" onClick={() => setPreviewImage({ url: m.fileUrl!, name: m.fileName || "File lampiran" })} className={cn("flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium", mine ? "border-white/30 bg-white/10 text-white" : "border-line bg-background text-ink")}>
                              <Paperclip className="size-4 shrink-0" />
                              <span className="min-w-0 truncate">{m.fileName || "File lampiran"}</span>
                            </button>
                          ) : null}
                          {m.kind === "location" && m.lat != null && m.lon != null ? (
                            <a href={`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}`} target="_blank" rel="noreferrer" className={cn("block rounded-lg border px-3 py-2 text-xs font-medium underline underline-offset-2", mine ? "border-white/30 bg-white/10 text-white" : "border-line bg-background text-primary-dark")}>
                              Lihat lokasi di peta
                            </a>
                          ) : null}
                          {m.body ? <p className={m.kind !== "text" ? "mt-2" : ""}>{renderMessageBody(m.body, mine)}</p> : null}
                          <div className={cn("mt-1 flex items-center justify-between gap-3 text-[10px]", mine ? "text-white/70" : "text-muted")}>
                            <button type="button" onClick={() => setReplyTo(m)} className={cn("underline-offset-2 hover:underline", mine ? "text-white/80" : "text-primary-dark")}>Balas</button>
                            <span className="flex items-center gap-1.5">
                              {formatTime(m.createdAt)}
                              {mine ? <span>{m.readAt ? "Dibaca" : "Terkirim"}</span> : null}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-line px-4 py-3.5 sm:px-5">
              {chatError ? (
                <p role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {chatError}
                </p>
              ) : null}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (pendingFile) void sendPendingFile();
                  else void sendMessage();
                }}
                className="space-y-2"
              >
                {replyTo ? (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-background px-3 py-2">
                    <div className="min-w-0 flex-1 border-l-2 border-primary/40 pl-2">
                      <p className="text-[11px] font-semibold text-primary-dark">Membalas {replyTo.senderId === user.id ? "Anda" : (other?.name ?? "pengguna")}</p>
                      <p className="truncate text-xs text-muted">{replyTo.body || (replyTo.kind === "image" ? "Foto" : replyTo.kind === "file" ? (replyTo.fileName || "File") : "Pesan")}</p>
                    </div>
                    <button type="button" onClick={() => setReplyTo(null)} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface" aria-label="Batal balas">
                      <X className="size-4" />
                    </button>
                  </div>
                ) : null}
                {pendingFile ? (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-background p-3">
                    {pendingFile.isImage ? (
                      <img src={pendingFile.url} alt={pendingFile.file.name} className="size-14 rounded-lg object-cover" />
                    ) : (
                      <div className="grid size-14 place-items-center rounded-lg bg-primary-soft text-primary"><Paperclip className="size-5" /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{pendingFile.file.name}</p>
                      <p className="text-xs text-muted">Tambahkan caption lalu kirim.</p>
                    </div>
                    <button type="button" onClick={() => { if (pendingFile.url) URL.revokeObjectURL(pendingFile.url); setPendingFile(null); }} className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-surface" aria-label="Batalkan lampiran">
                      <X className="size-4" />
                    </button>
                  </div>
                ) : null}
                <label htmlFor="chat-message" className="sr-only">
                  Tulis pesan
                </label>
                <Textarea
                  id="chat-message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  maxLength={2000}
                  rows={2}
                  placeholder={pendingFile ? "Tulis caption (opsional)..." : `Tulis pesan untuk ${other?.name ?? "pengguna ini"}...`}
                  className="min-h-[52px] w-full resize-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="chat-file"
                    type="file"
                    className="hidden"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      void handlePickFile(f);
                      e.currentTarget.value = "";
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("chat-file")?.click()} disabled={sending}>
                    <Paperclip className="size-4" /> Lampiran
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void shareLocation()} disabled={sending || Boolean(pendingFile)}>
                    <MapPin className="size-4" /> Lokasi
                  </Button>
                  <div className="ml-auto">
                    <Button type="submit" disabled={sending || (!pendingFile && !draft.trim())} className="h-10 shrink-0 px-4">
                      {sending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                      <span className="hidden sm:inline">{sending ? "Mengirim..." : "Kirim"}</span>
                    </Button>
                  </div>
                </div>
              </form>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Enter untuk mengirim, Shift+Enter untuk baris baru. Bisa kirim gambar, file, atau lokasi. Link akan bisa diklik otomatis.
              </p>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
              <MessageCircle className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-extrabold tracking-tight text-ink">Pilih percakapan</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
              Pilih percakapan di samping, atau mulai chat baru dari halaman toko dan pesanan. Semua obrolan berlangsung di dalam TerasUsaha.
            </p>
          </div>
        )}
      </section>

      {previewImage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Pratinjau lampiran" onClick={() => setPreviewImage(null)}>
          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-3 text-white">
              <p className="truncate text-sm font-medium">{previewImage.name}</p>
              <div className="flex items-center gap-2">
                <a href={previewImage.url} download={previewImage.name} className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20">
                  <Download className="size-4" /> Unduh
                </a>
                <button type="button" onClick={() => setPreviewImage(null)} className="grid size-9 place-items-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20" aria-label="Tutup pratinjau">
                  <X className="size-4" />
                </button>
              </div>
            </div>
            {/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(previewImage.url) || previewImage.url.startsWith("blob:") ? (
              <img src={previewImage.url} alt={previewImage.name} className="max-h-[80vh] w-full rounded-2xl bg-black object-contain" />
            ) : (
              <div className="rounded-2xl border border-white/10 bg-surface p-8 text-center">
                <Paperclip className="mx-auto size-10 text-primary" />
                <p className="mt-3 font-display font-bold text-ink">{previewImage.name}</p>
                <p className="mt-1 text-sm text-muted">Pratinjau tidak tersedia untuk tipe file ini. Gunakan tombol unduh untuk membuka file.</p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
