-- TerasUsaha — Skema database (SQLite / node:sqlite)
-- Semua kolom memakai camelCase agar baris database dapat dipetakan langsung ke tipe TypeScript.
-- Uang disimpan sebagai INTEGER rupiah (tanpa desimal). Waktu disimpan sebagai ISO-8601 UTC.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT,
  googleId TEXT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','mitra','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  avatarUrl TEXT,
  storeName TEXT,
  storeSlug TEXT,
  storeSlugUpdatedAt TEXT,
  storeDesc TEXT,
  storePhoto TEXT,
  storeCover TEXT,
  locationText TEXT,
  lat REAL,
  lon REAL,
  isClosed INTEGER NOT NULL DEFAULT 0,
  openTime TEXT NOT NULL DEFAULT '08:00',
  closeTime TEXT NOT NULL DEFAULT '21:00',
  danaNumber TEXT,
  gopayNumber TEXT,
  bankAccount TEXT,
  qrisUrl TEXT,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  isPlus INTEGER NOT NULL DEFAULT 0,
  plusExpiresAt TEXT,
  isGo INTEGER NOT NULL DEFAULT 0,
  goExpiresAt TEXT,
  bonusBannerSlots INTEGER NOT NULL DEFAULT 0,
  bonusPlusGoSlots INTEGER NOT NULL DEFAULT 0,
  aiUsageDate TEXT,
  aiUsageCount INTEGER NOT NULL DEFAULT 0,
  memberCode TEXT,
  inviteCode TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  deletedAt TEXT
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(userId);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'UtensilsCrossed',
  sortOrder INTEGER NOT NULL DEFAULT 0,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  mitraId TEXT NOT NULL REFERENCES users(id),
  categoryId TEXT NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  status TEXT NOT NULL DEFAULT 'Tersedia' CHECK (status IN ('Tersedia','Habis','Nonaktif')),
  imageUrl TEXT NOT NULL DEFAULT '',
  isHighlighted INTEGER NOT NULL DEFAULT 0,
  promotionExpiresAt TEXT,
  removedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_mitra ON products(mitraId);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(categoryId);

CREATE TABLE IF NOT EXISTS cart_items (
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  productId TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty > 0),
  updatedAt TEXT NOT NULL,
  PRIMARY KEY (userId, productId)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  orderNumber TEXT NOT NULL UNIQUE,
  userId TEXT NOT NULL REFERENCES users(id),
  mitraId TEXT NOT NULL REFERENCES users(id),
  storeName TEXT NOT NULL,
  userName TEXT NOT NULL,
  userPhone TEXT NOT NULL DEFAULT '',
  deliveryType TEXT NOT NULL DEFAULT 'Diantarkan',
  deliveryAddress TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  pointsUsed INTEGER NOT NULL DEFAULT 0,
  totalPrice INTEGER NOT NULL,
  status TEXT NOT NULL,
  paymentMethod TEXT NOT NULL CHECK (paymentMethod IN ('saldo','transfer')),
  paymentProofUrl TEXT,
  paymentVerified INTEGER NOT NULL DEFAULT 0,
  paymentVerifiedAt TEXT,
  pointsAwarded INTEGER NOT NULL DEFAULT 0,
  adminFeeTotal INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  expiresAt TEXT,
  paidAt TEXT,
  completedAt TEXT,
  cancelledAt TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(userId);
CREATE INDEX IF NOT EXISTS idx_orders_mitra ON orders(mitraId);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(createdAt);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  productId TEXT NOT NULL,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(orderId);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(productId);

CREATE TABLE IF NOT EXISTS order_events (
  id TEXT PRIMARY KEY,
  orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  actorId TEXT,
  actorName TEXT NOT NULL DEFAULT 'Sistem',
  actorRole TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  fromStatus TEXT,
  toStatus TEXT,
  note TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(orderId);

CREATE TABLE IF NOT EXISTS topups (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  proofUrl TEXT,
  status TEXT NOT NULL DEFAULT 'menunggu_pembayaran',
  note TEXT,
  adminNote TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  reviewedBy TEXT,
  reviewedAt TEXT
);
CREATE INDEX IF NOT EXISTS idx_topups_user ON topups(userId);
CREATE INDEX IF NOT EXISTS idx_topups_status ON topups(status);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balanceAfter INTEGER NOT NULL,
  referenceType TEXT,
  referenceId TEXT,
  note TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(userId);

CREATE TABLE IF NOT EXISTS point_transactions (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balanceAfter INTEGER NOT NULL,
  referenceType TEXT,
  referenceId TEXT,
  note TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_point_tx_user ON point_transactions(userId);

CREATE TABLE IF NOT EXISTS memberships (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  plan TEXT NOT NULL CHECK (plan IN ('plus','go')),
  price INTEGER NOT NULL,
  durationDays INTEGER NOT NULL,
  startsAt TEXT NOT NULL,
  endsAt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktif',
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(userId);

CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  imageUrl TEXT NOT NULL DEFAULT '',
  linkUrl TEXT NOT NULL DEFAULT '',
  slot INTEGER NOT NULL DEFAULT 1,
  isActive INTEGER NOT NULL DEFAULT 1,
  startsAt TEXT,
  endsAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu',
  createdAt TEXT NOT NULL,
  resolvedAt TEXT,
  resolvedBy TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actorId TEXT,
  actorName TEXT NOT NULL DEFAULT 'Sistem',
  action TEXT NOT NULL,
  targetType TEXT,
  targetId TEXT,
  detail TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(createdAt);

-- Chat internal (WebSocket + REST). Satu thread per pasangan pengguna; userAId < userBId.
CREATE TABLE IF NOT EXISTS chat_threads (
  id TEXT PRIMARY KEY,
  userAId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  userBId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE (userAId, userBId)
);
CREATE INDEX IF NOT EXISTS idx_chat_threads_a ON chat_threads(userAId);
CREATE INDEX IF NOT EXISTS idx_chat_threads_b ON chat_threads(userBId);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  threadId TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  senderId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  readAt TEXT,
  kind TEXT NOT NULL DEFAULT 'text',
  fileUrl TEXT,
  fileName TEXT,
  fileMime TEXT,
  fileSize INTEGER,
  lat REAL,
  lon REAL,
  replyToId TEXT,
  replyBody TEXT,
  replySenderName TEXT
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(threadId, createdAt);


-- Laporan/bantuan dari pelanggan/mitra ke admin.
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  userRole TEXT NOT NULL,
  userName TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'lainnya',
  description TEXT NOT NULL,
  orderId TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  resolvedAt TEXT
);
CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(userId);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);

CREATE TABLE IF NOT EXISTS report_messages (
  id TEXT PRIMARY KEY,
  reportId TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  senderId TEXT NOT NULL REFERENCES users(id),
  senderRole TEXT NOT NULL,
  senderName TEXT NOT NULL,
  message TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_report_messages_report ON report_messages(reportId, createdAt);

-- Program stempel member per mitra.
CREATE TABLE IF NOT EXISTS stamp_programs (
  id TEXT PRIMARY KEY,
  mitraId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  stampTarget INTEGER NOT NULL DEFAULT 10 CHECK (stampTarget > 0),
  rewardNote TEXT NOT NULL DEFAULT '',
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE (mitraId)
);
CREATE INDEX IF NOT EXISTS idx_stamp_programs_mitra ON stamp_programs(mitraId);

-- Kartu stempel pelanggan per program mitra.
CREATE TABLE IF NOT EXISTS stamp_cards (
  id TEXT PRIMARY KEY,
  programId TEXT NOT NULL REFERENCES stamp_programs(id) ON DELETE CASCADE,
  mitraId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customerId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stamps INTEGER NOT NULL DEFAULT 0 CHECK (stamps >= 0),
  rewardsRedeemed INTEGER NOT NULL DEFAULT 0 CHECK (rewardsRedeemed >= 0),
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE (programId, customerId)
);
CREATE INDEX IF NOT EXISTS idx_stamp_cards_customer ON stamp_cards(customerId);
CREATE INDEX IF NOT EXISTS idx_stamp_cards_mitra ON stamp_cards(mitraId);

-- Riwayat perubahan stempel.
CREATE TABLE IF NOT EXISTS stamp_entries (
  id TEXT PRIMARY KEY,
  cardId TEXT NOT NULL REFERENCES stamp_cards(id) ON DELETE CASCADE,
  mitraId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customerId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  stampsAfter INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  note TEXT,
  actorId TEXT,
  actorName TEXT NOT NULL DEFAULT 'Sistem',
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stamp_entries_card ON stamp_entries(cardId, createdAt);
CREATE INDEX IF NOT EXISTS idx_stamp_entries_customer ON stamp_entries(customerId, createdAt);
