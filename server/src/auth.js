import bcrypt from "bcryptjs";
import { db } from "./db.js";

export function isAuthed(req) {
  return Boolean(req.session?.user);
}

export function requireAuth(req, res, next) {
  if (!isAuthed(req)) return res.status(401).json({ error: "not_authenticated" });
  next();
}

export function isAdminSession(req) {
  return req.session?.user?.isAdmin === true;
}

export function requireAdmin(req, res, next) {
  if (!isAdminSession(req)) return res.status(403).json({ error: "admin_only" });
  next();
}

export function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    isAdmin: Boolean(u.isAdmin),
  };
}

export function loginAsUser(req, user) {
  req.session.user = {
    id: user.id,
    username: user.username,
    isAdmin: false,
  };
}

export function loginAsAdmin(req) {
  req.session.user = {
    id: 0,
    username: "admin",
    isAdmin: true,
  };
}

export function getUserByUsername(username) {
  return db.prepare("SELECT id, username, password_hash FROM users WHERE username = ?").get(username);
}

export function createUser({ username, password }) {
  const now = new Date().toISOString();
  const password_hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare("INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)")
    .run(username, password_hash, now);
  return { id: info.lastInsertRowid, username };
}

export function verifyUserPassword(user, password) {
  return bcrypt.compareSync(password, user.password_hash);
}

