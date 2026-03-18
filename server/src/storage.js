import path from "node:path";
import fs from "node:fs";

export const uploadsRoot = path.resolve(process.cwd(), "uploads");
export const imagesDir = path.join(uploadsRoot, "images");
export const buildsDir = path.join(uploadsRoot, "builds");

export function ensureUploads() {
  for (const p of [uploadsRoot, imagesDir, buildsDir]) {
    if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  }
}

export function safeBasename(name) {
  return path.basename(name).replace(/[^\w.\- ]/g, "_");
}

