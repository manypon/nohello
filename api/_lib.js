'use strict';
const crypto = require('crypto');

const PREFIX = 'nohello:';
const COOKIE = 'nh_session';
const SESSION_TTL = 7 * 24 * 3600; // секунды
const TZ = process.env.STATS_TZ || 'Asia/Yakutsk';

/* ---------- хранилище (Upstash Redis по REST, без зависимостей) ---------- */
function redisCfg() {
  return {
    url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
  };
}
function storageConfigured() {
  const c = redisCfg();
  return !!(c.url && c.token);
}
async function redis(commands) {
  const { url, token } = redisCfg();
  if (!url || !token) throw new Error('storage_not_configured');
  const r = await fetch(url.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('storage_error_' + r.status);
  const data = await r.json();
  return data.map((x) => {
    if (x && x.error) throw new Error(x.error);
    return x ? x.result : null;
  });
}

/* ---------- даты ---------- */
function dayKey(ms) {
  // YYYY-MM-DD в часовом поясе статистики
  return new Date(ms).toLocaleDateString('sv-SE', { timeZone: TZ });
}
function lastDays(n) {
  const out = [];
  const now = Date.now();
  for (let i = n - 1; i >= 0; i--) {
    const k = dayKey(now - i * 86400000);
    if (out[out.length - 1] !== k) out.push(k);
  }
  return out;
}

/* ---------- сессия админки ---------- */
function secret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
}
function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('hex');
}
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function makeToken() {
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_TTL);
  return exp + '.' + sign(exp);
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  return out;
}
function isAuthed(req) {
  if (!secret()) return false;
  const t = parseCookies(req)[COOKIE];
  if (!t) return false;
  const [exp, mac] = t.split('.');
  if (!exp || !mac) return false;
  if (!safeEqual(sign(exp), mac)) return false;
  return Number(exp) > Date.now() / 1000;
}
// host-only cookie (без Domain=) — не виден manypon.ru и другим поддоменам
function sessionCookie(token, maxAge) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

/* ---------- http-хелперы ---------- */
function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(obj === undefined ? '' : JSON.stringify(obj));
}
function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') {
    try { b = JSON.parse(b); } catch (e) { b = {}; }
  }
  return b && typeof b === 'object' ? b : {};
}

module.exports = {
  PREFIX, COOKIE, SESSION_TTL,
  redis, storageConfigured,
  dayKey, lastDays,
  safeEqual, makeToken, isAuthed, sessionCookie,
  send, readBody,
};
