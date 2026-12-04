'use strict';
const crypto = require('crypto');
const {
  PREFIX, redis, storageConfigured,
  safeEqual, makeToken, sessionCookie, SESSION_TTL,
  send, readBody,
} = require('./_lib');

const MAX_ATTEMPTS = 8;      // попыток
const WINDOW = 15 * 60;      // за 15 минут

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const password = process.env.ADMIN_PASSWORD;
  if (!password) return send(res, 500, { error: 'ADMIN_PASSWORD не задан в переменных окружения' });

  // Защита от перебора. Ключ — необратимый хэш IP, живёт 15 минут и только для /api/login.
  if (storageConfigured()) {
    try {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const key = PREFIX + 'rl:' + crypto.createHash('sha256').update(ip + password).digest('hex').slice(0, 24);
      const [n] = await redis([['INCR', key], ['EXPIRE', key, WINDOW]]);
      if (n > MAX_ATTEMPTS) return send(res, 429, { error: 'Слишком много попыток. Подожди 15 минут.' });
    } catch (e) { /* без лимита, но не блокируем вход */ }
  }

  const given = readBody(req).password;
  if (typeof given !== 'string' || !safeEqual(given, password)) {
    return send(res, 401, { error: 'Неверный пароль' });
  }

  res.setHeader('Set-Cookie', sessionCookie(makeToken(), SESSION_TTL));
  return send(res, 200, { ok: true });
};
