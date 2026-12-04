// Keeps the Supabase project awake and saves an encrypted copy of the v2 campaign.
// Runs from .github/workflows/hub-backup.yml. Needs repository secrets:
//   HUB_GM_EMAIL, HUB_GM_PASSWORD  the GM login used on the hub
//   HUB_BACKUP_PASSPHRASE          any long phrase; needed again to restore a backup
// Without them it only wakes the database and saves nothing.
import { webcrypto as crypto } from 'node:crypto';
import { mkdirSync, writeFileSync, readdirSync, unlinkSync, readFileSync } from 'node:fs';

const URL = process.env.HUB_SUPABASE_URL || 'https://zutsfliszfgdzlbfgttt.supabase.co';
const KEY = process.env.HUB_SUPABASE_KEY || 'sb_publishable_1YMhQREfZlITx9ewH2z33w_QDDEu5yY';
const CAMPAIGN = process.env.HUB_CAMPAIGN || '21840000-0000-4000-8000-000000000001';
const DIR = process.env.HUB_BACKUP_DIR || 'backups';
const KEEP = 40;
const MONTHLY_DAYS = 30; // save at least this often even when nothing has changed
const { HUB_GM_EMAIL: email, HUB_GM_PASSWORD: password, HUB_BACKUP_PASSPHRASE: phrase } = process.env;

const b64 = (u8) => Buffer.from(u8).toString('base64');
async function post(path, body, token) {
  const r = await fetch(URL + path, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}
export async function encrypt(obj, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 210000;
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return { format: 'traveller-hub-backup', v: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), data: b64(data) };
}
/* the newest backup's unlocked details: when it was saved and the campaign's change counter */
function latestBackup() {
  try {
    const files = readdirSync(DIR).filter((f) => /^hub-backup-.*\.json$/.test(f)).sort();
    if (!files.length) return null;
    const b = JSON.parse(readFileSync(`${DIR}/${files[files.length - 1]}`, 'utf8'));
    return { saved: String(b.saved || ''), rev: b.rev };
  } catch (e) { return null; }
}
/* skip only when the campaign is unchanged and the last backup is less than a month old */
export function shouldSkip(last, rev, now) {
  if (!last || last.rev == null || !last.saved) return false;
  const age = (now - Date.parse(last.saved)) / 86400000;
  return Number(last.rev) === Number(rev) && age < MONTHLY_DAYS;
}
async function main() {
  if (!email || !password || !phrase) {
    const r = await post('/rest/v1/rpc/hub2_pull', { p_campaign: CAMPAIGN, p_since: 0 });
    console.log(`Database is awake (revision ${r.rev}). No backup saved: add the HUB_GM_EMAIL, HUB_GM_PASSWORD and HUB_BACKUP_PASSPHRASE secrets to enable backups.`);
    return;
  }
  const auth = await post('/auth/v1/token?grant_type=password', { email, password });
  const pull = await post('/rest/v1/rpc/hub2_pull', { p_campaign: CAMPAIGN, p_since: 0 }, auth.access_token);
  if (!pull.gm) throw new Error('Signed in, but that account is not the GM of this campaign, so the backup would be incomplete.');
  const live = pull.rows.filter((r) => !r.del);
  const stamp = new Date().toISOString();
  const last = latestBackup();
  const skip = shouldSkip(last, pull.rev, Date.now());
  if (skip) { console.log(`Database is awake. Nothing has changed since the backup of ${last.saved.slice(0, 10)} (revision ${pull.rev}), so no new file was saved.`); return; }
  const box = await encrypt({ campaign: CAMPAIGN, saved: stamp, rev: pull.rev, rows: live, audit: pull.audit }, phrase);
  box.saved = stamp; box.records = live.length; box.rev = pull.rev;
  mkdirSync(DIR, { recursive: true });
  const name = `${DIR}/hub-backup-${stamp.slice(0, 10)}.json`;
  writeFileSync(name, JSON.stringify(box));
  const files = readdirSync(DIR).filter((f) => /^hub-backup-.*\.json$/.test(f)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP))) unlinkSync(`${DIR}/${f}`);
  console.log(`Saved ${name}: ${live.length} records, revision ${pull.rev}.`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
