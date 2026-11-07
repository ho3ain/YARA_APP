/**
 * OPTIONAL helper for QA: temporarily point the app at the local QA server.
 *
 * It backs up the tracked `.env` to `.env.qa-backup` and writes ONE clean line.
 * It NEVER touches git, never commits, never prints secrets.
 *
 *   node qa/use-qa-env.mjs http://192.168.1.20:3099
 *   node qa/use-qa-env.mjs --restore
 *
 * NOTE: the existing `.env` in this repo contains UNRESOLVED GIT CONFLICT
 * MARKERS (<<<<<<< HEAD / ======= / >>>>>>>). This helper resolves that for
 * the QA session only; the original file is restored verbatim afterwards.
 * PREFER the shell override instead, which changes no file:
 *   EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP>:3099 npx expo start --go -c
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const envPath = path.join(root, ".env");
const backupPath = path.join(root, ".env.qa-backup");

if (process.argv[2] === "--restore") {
  if (!fs.existsSync(backupPath)) {
    console.error("No .env.qa-backup found — nothing to restore.");
    process.exit(1);
  }
  fs.copyFileSync(backupPath, envPath);
  fs.unlinkSync(backupPath);
  console.log("Restored the original .env verbatim.");
  process.exit(0);
}

const url = (process.argv[2] ?? "").trim();
if (!/^https?:\/\/\S+$/.test(url)) {
  console.error("Usage: node qa/use-qa-env.mjs http://<LAN-IP>:3099 | --restore");
  process.exit(1);
}
if (!fs.existsSync(backupPath)) fs.copyFileSync(envPath, backupPath);
fs.writeFileSync(envPath, `# QA session only — restore with: node qa/use-qa-env.mjs --restore\nEXPO_PUBLIC_API_BASE_URL=${url}\n`, "utf8");
console.log(`Wrote a clean .env pointing at ${url}`);
console.log("Restart Metro: npx expo start --go -c");
console.log("Restore later: node qa/use-qa-env.mjs --restore");
