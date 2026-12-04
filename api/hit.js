'use strict';
const { PREFIX, redis, storageConfigured, dayKey, send, readBody } = require('./_lib');

const BOT = /bot|crawl|spider|slurp|headless|preview|fetch|monitor|curl|wget|python|axios|lighthouse|facebookexternalhit|telegram|discord|whatsapp/i;

// Считает визит. User-Agent используется только чтобы отсеять ботов и нигде не сохраняется.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const ua = String(req.headers['user-agent'] || '');
  if (!ua || BOT.test(ua) || !storageConfigured()) return send(res, 204);

  const b = readBody(req);
  const d = dayKey(Date.now());
  const cmds = [
    ['INCR', `${PREFIX}v:${d}`],
    ['INCR', `${PREFIX}v:total`],
  ];
  if (b.u === true) cmds.push(['INCR', `${PREFIX}u:${d}`]);
  if (b.n === true) cmds.push(['INCR', `${PREFIX}u:total`]);

  try { await redis(cmds); } catch (e) { /* счётчик не должен ломать сайт */ }
  return send(res, 204);
};
