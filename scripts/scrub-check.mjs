#!/usr/bin/env node
// Fails if anything personal or secret is in the repo: tracked files, commit history, author emails.
// Put your own private words (names, project id, phone...) in .scrub-private, one per line.
// That file is git-ignored. "allow:<text>" exempts an exact piece of text, such as your GitHub URL.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";

const PLACEHOLDER = /^(your[-_](app|project)([-_]id)?|paste[-_]me|demo-[a-z0-9-]+)$/i;

const GENERIC = [
  ["google-api-key", /AIza[0-9A-Za-z_-]{35}/],
  ["firebase-app-id", /\b1:\d{6,}:(web|android|ios):[0-9a-f]+/],
  ["gmail-address", /[A-Za-z0-9._%+-]+@gmail\.com/i],
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["vapid-key", /VAPID_KEY\s*=\s*["']B[A-Za-z0-9_-]{60,}/],
];
const HOSTNAME = /([A-Za-z0-9_-]+)\.(web\.app|firebaseapp\.com|firebasestorage\.app)\b/g;

const FORBIDDEN = [
  /(^|\/)(node_modules|build|\.gradle|\.firebase|\.kotlin)\//,
  /(^|\/)(local\.properties|google-services\.json|\.env|\.scrub-private)$/,
  /\.(keystore|jks)$/,
  /^web\/(public\/config\.js|\.firebaserc|functions\/config\.json|firestore\.rules)$/,
];

export function forbiddenPath(path) {
  return FORBIDDEN.some((re) => re.test(path));
}

export function parsePrivate(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  return {
    terms: lines.filter((l) => !l.startsWith("allow:")).map((l) => l.toLowerCase()),
    allow: lines.filter((l) => l.startsWith("allow:")).map((l) => l.slice(6).toLowerCase()),
  };
}

export function scanText(path, text, priv = { terms: [], allow: [] }) {
  const found = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const hit = (rule) => found.push({ path, line: i + 1, rule });
    for (const [rule, re] of GENERIC) if (re.test(line)) hit(rule);
    if ([...line.matchAll(HOSTNAME)].some((m) => !PLACEHOLDER.test(m[1]))) hit("firebase-hostname");
    let rest = line.toLowerCase();
    for (const a of priv.allow) rest = rest.split(a).join(" ");
    if (priv.terms.some((t) => rest.includes(t))) hit("private-term");
  });
  return found;
}

/**
 * History scan. Contributors' commit emails are their own business (GitHub shows them anyway),
 * so author lines are only checked against your private terms.
 */
export function scanHistory(log, priv) {
  const lines = log.split(/\r?\n/);
  return scanText("(git history)", log, priv)
    .filter((f) => !(f.rule === "gmail-address" && /^(author|committer) /.test(lines[f.line - 1])));
}

function main() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const root = git("rev-parse", "--show-toplevel").trim();
  process.chdir(root);
  const priv = parsePrivate(existsSync(".scrub-private") ? readFileSync(".scrub-private", "utf8") : "");
  const problems = [];

  // Tracked files plus anything that would be picked up by `git add -A`.
  const files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0").filter(Boolean);
  for (const path of files) {
    if (forbiddenPath(path)) problems.push({ path, line: 0, rule: "forbidden-file" });
    if (!existsSync(path) || !statSync(path).isFile()) continue;
    const buf = readFileSync(path);
    if (!buf.includes(0)) problems.push(...scanText(path, buf.toString("utf8"), priv));
  }

  // History, including commit messages and author/committer emails.
  if (git("rev-list", "--all").trim()) {
    const log = git("log", "--all", "-p", "--no-color", "--format=commit %H%nauthor %an <%ae>%ncommitter %cn <%ce>%n%B");
    problems.push(...scanHistory(log, priv));
  }

  for (const p of problems) console.log(`${p.path}:${p.line}: ${p.rule}`);
  console.log(problems.length
    ? `scrub check FAILED: ${problems.length} finding(s)`
    : `scrub check passed (${files.length} files, ${priv.terms.length} private terms)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
