import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import type { SubscriptionPlan, User } from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const SQLITE_FILE = path.join(DATA_DIR, "app.sqlite");
const LEGACY_USERS_FILE = path.join(DATA_DIR, "users.json");

const DEFAULT_ADMIN: User = {
  id: "user_admin",
  email: "admin@aitradeify.com",
  name: "Admin",
  passwordHash: "$2a$12$K8huAMgw9mmCEH2H/M4jregvIOxVcLKUlU9Ex2xXVGjQvqDfeuBP6",
  subscription: "yearly",
  subscriptionStatus: "active",
  createdAt: "2025-01-01T00:00:00.000Z",
};

type UserRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  subscription: SubscriptionPlan;
  subscription_status: "active" | "inactive" | "cancelled";
  subscription_ends_at: string | null;
  stripe_customer_id: string | null;
  crypto_charge_id: string | null;
  created_at: string;
};

let db: Database.Database | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getDb() {
  if (db) return db;

  ensureDataDir();
  db = new Database(SQLITE_FILE);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      subscription TEXT,
      subscription_status TEXT NOT NULL DEFAULT 'inactive',
      subscription_ends_at TEXT,
      stripe_customer_id TEXT,
      crypto_charge_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  `);
  ensureColumn("users", "subscription_ends_at", "TEXT");

  migrateLegacyUsers();
  ensureDefaultAdmin();

  return db;
}

function rowToUser(row: UserRow | undefined): User | undefined {
  if (!row) return undefined;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    subscription: row.subscription,
    subscriptionStatus: row.subscription_status,
    subscriptionEndsAt: row.subscription_ends_at || undefined,
    stripeCustomerId: row.stripe_customer_id || undefined,
    cryptoChargeId: row.crypto_charge_id || undefined,
    createdAt: row.created_at,
  };
}

function writeUser(user: User) {
  const database = getDb();

  database
    .prepare(`
      INSERT INTO users (
        id,
        email,
        name,
        password_hash,
        subscription,
        subscription_status,
        subscription_ends_at,
        stripe_customer_id,
        crypto_charge_id,
        created_at
      )
      VALUES (
        @id,
        @email,
        @name,
        @passwordHash,
        @subscription,
        @subscriptionStatus,
        @subscriptionEndsAt,
        @stripeCustomerId,
        @cryptoChargeId,
        @createdAt
      )
      ON CONFLICT(id) DO UPDATE SET
        email = excluded.email,
        name = excluded.name,
        password_hash = excluded.password_hash,
        subscription = excluded.subscription,
        subscription_status = excluded.subscription_status,
        subscription_ends_at = excluded.subscription_ends_at,
        stripe_customer_id = excluded.stripe_customer_id,
        crypto_charge_id = excluded.crypto_charge_id,
        created_at = excluded.created_at
    `)
    .run({
      ...user,
      subscriptionEndsAt: user.subscriptionEndsAt || null,
      stripeCustomerId: user.stripeCustomerId || null,
      cryptoChargeId: user.cryptoChargeId || null,
    });
}

function ensureColumn(table: string, column: string, definition: string) {
  const existing = db!
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;

  if (!existing.some((item) => item.name === column)) {
    db!.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function ensureDefaultAdmin() {
  const existing = db
    ?.prepare("SELECT id FROM users WHERE email = ?")
    .get(DEFAULT_ADMIN.email) as { id: string } | undefined;

  if (!existing) writeUser(DEFAULT_ADMIN);
}

function migrateLegacyUsers() {
  if (!fs.existsSync(LEGACY_USERS_FILE)) return;

  let users: User[] = [];
  try {
    users = JSON.parse(fs.readFileSync(LEGACY_USERS_FILE, "utf-8")) as User[];
  } catch {
    return;
  }

  const insert = db!.prepare(`
    INSERT OR IGNORE INTO users (
      id,
      email,
      name,
      password_hash,
      subscription,
      subscription_status,
      subscription_ends_at,
      stripe_customer_id,
      crypto_charge_id,
      created_at
    )
    VALUES (
      @id,
      @email,
      @name,
      @passwordHash,
      @subscription,
      @subscriptionStatus,
      @subscriptionEndsAt,
      @stripeCustomerId,
      @cryptoChargeId,
      @createdAt
    )
  `);

  const migrate = db!.transaction((rows: User[]) => {
    for (const user of rows) {
      if (!user.id || !user.email || !user.passwordHash) continue;
      insert.run({
        ...user,
        name: user.name || user.email,
        subscription: user.subscription || null,
        subscriptionStatus: user.subscriptionStatus || "inactive",
        subscriptionEndsAt: user.subscriptionEndsAt || null,
        stripeCustomerId: user.stripeCustomerId || null,
        cryptoChargeId: user.cryptoChargeId || null,
        createdAt: user.createdAt || new Date().toISOString(),
      });
    }
  });

  migrate(users);
}

export function getUserByEmail(email: string): User | undefined {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email) as UserRow | undefined;

  return rowToUser(row);
}

export function getUserById(id: string): User | undefined {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(id) as UserRow | undefined;

  return rowToUser(row);
}

export function createUser(user: User): User {
  writeUser(user);
  return user;
}

export function updateUser(id: string, updates: Partial<User>): User | undefined {
  const existing = getUserById(id);
  if (!existing) return undefined;

  const definedUpdates = Object.fromEntries(
    Object.entries(updates).filter(([, value]) => value !== undefined)
  ) as Partial<User>;
  const next: User = { ...existing, ...definedUpdates };
  writeUser(next);
  return next;
}
