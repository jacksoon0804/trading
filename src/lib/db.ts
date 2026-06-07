import fs from "fs";
import path from "path";
import type { User } from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

const DEFAULT_ADMIN: User = {
  id: "user_admin",
  email: "admin@aitradeify.com",
  name: "Admin",
  passwordHash: "$2a$12$K8huAMgw9mmCEH2H/M4jregvIOxVcLKUlU9Ex2xXVGjQvqDfeuBP6",
  subscription: "yearly",
  subscriptionStatus: "active",
  createdAt: "2025-01-01T00:00:00.000Z",
};

function ensureDefaultAdmin() {
  ensureDataDir();
  const users = readUsersRaw();
  if (!users.some((u) => u.email.toLowerCase() === DEFAULT_ADMIN.email)) {
    users.push(DEFAULT_ADMIN);
    writeUsers(users);
  }
}

function readUsersRaw(): User[] {
  if (!fs.existsSync(USERS_FILE)) {
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readUsers(): User[] {
  ensureDataDir();
  ensureDefaultAdmin();
  return readUsersRaw();
}

function writeUsers(users: User[]) {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

export function getUserByEmail(email: string): User | undefined {
  return readUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function getUserById(id: string): User | undefined {
  return readUsers().find((u) => u.id === id);
}

export function createUser(user: User): User {
  const users = readUsers();
  users.push(user);
  writeUsers(users);
  return user;
}

export function updateUser(id: string, updates: Partial<User>): User | undefined {
  const users = readUsers();
  const index = users.findIndex((u) => u.id === id);
  if (index === -1) return undefined;
  users[index] = { ...users[index], ...updates };
  writeUsers(users);
  return users[index];
}
