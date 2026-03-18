import express from "express";
import session from "express-session";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import multer from "multer";

import { db } from "./db.js";
import {
  createUser,
  getUserByUsername,
  loginAsAdmin,
  loginAsUser,
  requireAdmin,
  requireAuth,
  verifyUserPassword,
} from "./auth.js";
import { buildsDir, ensureUploads, imagesDir, safeBasename } from "./storage.js";

ensureUploads();

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 5173;
const WEB_DIR = path.resolve(process.cwd(), "..", "web");

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "alphacore-dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" },
  })
);

// Static
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));
app.use("/", express.static(WEB_DIR));

function nowIso() {
  return new Date().toISOString();
}

function requireNotAdmin(req, res, next) {
  if (req.session?.user?.isAdmin) return res.status(400).json({ error: "admin_has_no_profile" });
  next();
}

function getSessionUser(req) {
  return req.session?.user || null;
}

// ---------- Auth ----------
app.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "missing_fields" });
  if (typeof username !== "string" || typeof password !== "string")
    return res.status(400).json({ error: "invalid_fields" });
  if (username.length < 3) return res.status(400).json({ error: "username_too_short" });
  if (password.length < 4) return res.status(400).json({ error: "password_too_short" });
  if (username.toLowerCase() === "admin") return res.status(400).json({ error: "reserved_username" });

  try {
    const user = createUser({ username, password });
    loginAsUser(req, user);
    return res.json({ ok: true, user: getSessionUser(req) });
  } catch (e) {
    if (String(e?.message || "").includes("UNIQUE")) {
      return res.status(409).json({ error: "username_taken" });
    }
    return res.status(500).json({ error: "server_error" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "missing_fields" });

  if (String(username).toLowerCase() === "admin") {
    if (String(password) === "1234") {
      loginAsAdmin(req);
      return res.json({ ok: true, user: getSessionUser(req) });
    }
    return res.status(401).json({ error: "invalid_credentials" });
  }

  const user = getUserByUsername(username);
  if (!user) return res.status(401).json({ error: "invalid_credentials" });
  if (!verifyUserPassword(user, password)) return res.status(401).json({ error: "invalid_credentials" });
  loginAsUser(req, { id: user.id, username: user.username });
  return res.json({ ok: true, user: getSessionUser(req) });
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get("/api/me", (req, res) => {
  return res.json({ user: getSessionUser(req) });
});

// ---------- Feedback ----------
app.post("/api/feedback", (req, res) => {
  const { email, message } = req.body || {};
  if (!message || typeof message !== "string") return res.status(400).json({ error: "missing_message" });
  const u = getSessionUser(req);
  db.prepare("INSERT INTO feedback (user_id, email, message, created_at) VALUES (?, ?, ?, ?)")
    .run(u?.isAdmin ? null : u?.id ?? null, email || null, message, nowIso());
  return res.json({ ok: true });
});

// ---------- Games ----------
app.get("/api/games", (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, name, description, hero_image_path, build_path, created_at, updated_at FROM games ORDER BY id DESC"
    )
    .all();
  res.json({ games: rows });
});

app.get("/api/games/:id", (req, res) => {
  const id = Number(req.params.id);
  const game = db
    .prepare(
      "SELECT id, name, description, hero_image_path, build_path, created_at, updated_at FROM games WHERE id = ?"
    )
    .get(id);
  if (!game) return res.status(404).json({ error: "not_found" });
  res.json({ game });
});

// Uploads (admin)
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, imagesDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}_${safeBasename(file.originalname)}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const buildUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, buildsDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}_${safeBasename(file.originalname)}`),
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
});

app.post("/api/admin/games", requireAdmin, (req, res) => {
  const { name, description } = req.body || {};
  if (!name || !description) return res.status(400).json({ error: "missing_fields" });
  const now = nowIso();
  const info = db
    .prepare(
      "INSERT INTO games (name, description, hero_image_path, build_path, created_at, updated_at) VALUES (?, ?, NULL, NULL, ?, ?)"
    )
    .run(String(name), String(description), now, now);
  const game = db
    .prepare(
      "SELECT id, name, description, hero_image_path, build_path, created_at, updated_at FROM games WHERE id = ?"
    )
    .get(info.lastInsertRowid);
  res.json({ ok: true, game });
});

app.put("/api/admin/games/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { name, description } = req.body || {};
  const existing = db.prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "not_found" });

  const now = nowIso();
  db.prepare("UPDATE games SET name = ?, description = ?, updated_at = ? WHERE id = ?").run(
    String(name ?? ""),
    String(description ?? ""),
    now,
    id
  );
  const game = db
    .prepare(
      "SELECT id, name, description, hero_image_path, build_path, created_at, updated_at FROM games WHERE id = ?"
    )
    .get(id);
  res.json({ ok: true, game });
});

app.delete("/api/admin/games/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const game = db.prepare("SELECT hero_image_path, build_path FROM games WHERE id = ?").get(id);
  if (!game) return res.status(404).json({ error: "not_found" });

  db.prepare("DELETE FROM games WHERE id = ?").run(id);

  for (const p of [game.hero_image_path, game.build_path]) {
    if (p && typeof p === "string") {
      const abs = path.resolve(process.cwd(), p.replace(/^\//, ""));
      if (abs.startsWith(path.resolve(process.cwd(), "uploads")) && fs.existsSync(abs)) {
        try {
          fs.unlinkSync(abs);
        } catch {}
      }
    }
  }

  res.json({ ok: true });
});

app.post("/api/admin/games/:id/hero", requireAdmin, imageUpload.single("image"), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "not_found" });
  if (!req.file) return res.status(400).json({ error: "missing_file" });

  const rel = `/uploads/images/${req.file.filename}`;
  db.prepare("UPDATE games SET hero_image_path = ?, updated_at = ? WHERE id = ?").run(rel, nowIso(), id);
  res.json({ ok: true, hero_image_path: rel });
});

app.post("/api/admin/games/:id/build", requireAdmin, buildUpload.single("build"), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "not_found" });
  if (!req.file) return res.status(400).json({ error: "missing_file" });

  const rel = `/uploads/builds/${req.file.filename}`;
  db.prepare("UPDATE games SET build_path = ?, updated_at = ? WHERE id = ?").run(rel, nowIso(), id);
  res.json({ ok: true, build_path: rel });
});

// ---------- Library / Download ----------
app.get("/api/library", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const rows = db
    .prepare(
      `SELECT g.id, g.name, g.description, g.hero_image_path, g.build_path, l.added_at
       FROM library l
       JOIN games g ON g.id = l.game_id
       WHERE l.user_id = ?
       ORDER BY l.added_at DESC`
    )
    .all(u.id);
  res.json({ games: rows });
});

app.post("/api/library/add/:gameId", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const gameId = Number(req.params.gameId);
  const game = db.prepare("SELECT id FROM games WHERE id = ?").get(gameId);
  if (!game) return res.status(404).json({ error: "not_found" });
  db.prepare("INSERT OR IGNORE INTO library (user_id, game_id, added_at) VALUES (?, ?, ?)").run(
    u.id,
    gameId,
    nowIso()
  );
  res.json({ ok: true });
});

app.get("/api/download/:gameId", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const gameId = Number(req.params.gameId);
  const game = db.prepare("SELECT id, name, build_path FROM games WHERE id = ?").get(gameId);
  if (!game) return res.status(404).json({ error: "not_found" });

  // Ensure it's in library
  db.prepare("INSERT OR IGNORE INTO library (user_id, game_id, added_at) VALUES (?, ?, ?)").run(
    u.id,
    gameId,
    nowIso()
  );

  if (game.build_path) {
    const abs = path.resolve(process.cwd(), game.build_path.replace(/^\//, ""));
    if (fs.existsSync(abs)) return res.download(abs, safeBasename(path.basename(abs)));
  }

  // Fallback: tiny placeholder file
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${safeBasename(game.name)}.txt"`);
  res.send(
    `Obrigado por baixar ${game.name}!\n\n(O admin ainda não enviou um build. Faça upload em Admin -> Editar jogo -> Build.)\n`
  );
});

// ---------- Friends ----------
app.get("/api/users", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const q = String(req.query.q || "").trim();
  const limit = 20;
  let rows;
  if (q) {
    rows = db
      .prepare("SELECT id, username FROM users WHERE username LIKE ? AND id != ? ORDER BY username LIMIT ?")
      .all(`%${q}%`, u.id, limit);
  } else {
    rows = db
      .prepare("SELECT id, username FROM users WHERE id != ? ORDER BY username LIMIT ?")
      .all(u.id, limit);
  }
  res.json({ users: rows });
});

app.get("/api/friends", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);

  const accepted = db
    .prepare(
      `SELECT fr.id, fr.from_user_id, fr.to_user_id, fr.status, fr.created_at,
              u1.username as from_username, u2.username as to_username
       FROM friend_requests fr
       JOIN users u1 ON u1.id = fr.from_user_id
       JOIN users u2 ON u2.id = fr.to_user_id
       WHERE fr.status = 'accepted' AND (fr.from_user_id = ? OR fr.to_user_id = ?)
       ORDER BY fr.created_at DESC`
    )
    .all(u.id, u.id);

  const incoming = db
    .prepare(
      `SELECT fr.id, fr.from_user_id, fr.to_user_id, fr.status, fr.created_at,
              u1.username as from_username
       FROM friend_requests fr
       JOIN users u1 ON u1.id = fr.from_user_id
       WHERE fr.status = 'pending' AND fr.to_user_id = ?
       ORDER BY fr.created_at DESC`
    )
    .all(u.id);

  const outgoing = db
    .prepare(
      `SELECT fr.id, fr.from_user_id, fr.to_user_id, fr.status, fr.created_at,
              u2.username as to_username
       FROM friend_requests fr
       JOIN users u2 ON u2.id = fr.to_user_id
       WHERE fr.status = 'pending' AND fr.from_user_id = ?
       ORDER BY fr.created_at DESC`
    )
    .all(u.id);

  res.json({ accepted, incoming, outgoing });
});

app.post("/api/friends/request/:toUserId", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const toUserId = Number(req.params.toUserId);
  if (!toUserId || toUserId === u.id) return res.status(400).json({ error: "invalid_target" });

  // If opposite pending exists, accept it
  const opposite = db
    .prepare(
      "SELECT id FROM friend_requests WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending'"
    )
    .get(toUserId, u.id);

  if (opposite) {
    db.prepare("UPDATE friend_requests SET status = 'accepted' WHERE id = ?").run(opposite.id);
    return res.json({ ok: true, status: "accepted" });
  }

  try {
    db.prepare(
      "INSERT INTO friend_requests (from_user_id, to_user_id, status, created_at) VALUES (?, ?, 'pending', ?)"
    ).run(u.id, toUserId, nowIso());
    return res.json({ ok: true, status: "pending" });
  } catch (e) {
    return res.status(409).json({ error: "already_requested" });
  }
});

app.post("/api/friends/respond/:requestId", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);
  const requestId = Number(req.params.requestId);
  const { action } = req.body || {};
  if (!["accept", "reject"].includes(String(action))) return res.status(400).json({ error: "invalid_action" });

  const fr = db
    .prepare("SELECT id, to_user_id, status FROM friend_requests WHERE id = ?")
    .get(requestId);
  if (!fr) return res.status(404).json({ error: "not_found" });
  if (fr.to_user_id !== u.id) return res.status(403).json({ error: "not_allowed" });
  if (fr.status !== "pending") return res.status(409).json({ error: "already_resolved" });

  db.prepare("UPDATE friend_requests SET status = ? WHERE id = ?").run(action === "accept" ? "accepted" : "rejected", requestId);
  res.json({ ok: true });
});

// ---------- Profile ----------
app.get("/api/profile", requireAuth, requireNotAdmin, (req, res) => {
  const u = getSessionUser(req);

  const gamesCount = db.prepare("SELECT COUNT(*) as c FROM library WHERE user_id = ?").get(u.id).c;

  const friendsCount = db
    .prepare(
      `SELECT COUNT(*) as c
       FROM friend_requests
       WHERE status='accepted' AND (from_user_id = ? OR to_user_id = ?)`
    )
    .get(u.id, u.id).c;

  res.json({
    user: { id: u.id, username: u.username },
    stats: { games: gamesCount, friends: friendsCount },
  });
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}`);
});

