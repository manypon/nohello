'use strict';
const { PREFIX, redis, storageConfigured, lastDays, isAuthed, send } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  if (!isAuthed(req)) return send(res, 401, { error: 'unauthorized' });
  if (!storageConfigured()) return send(res, 503, { error: 'storage_not_configured' });

  const q = Number(new URL(req.url, 'http://x').searchParams.get('days'));
  const n = [7, 30, 90].includes(q) ? q : 30;
  const days = lastDays(n);

  try {
    const [v, u, totals] = await redis([
      ['MGET', ...days.map((d) => `${PREFIX}v:${d}`)],
      ['MGET', ...days.map((d) => `${PREFIX}u:${d}`)],
      ['MGET', `${PREFIX}v:total`, `${PREFIX}u:total`],
    ]);
    const num = (x) => Number(x) || 0;
    const rows = days.map((date, i) => ({ date, visits: num(v[i]), uniques: num(u[i]) }));
    return send(res, 200, {
      rows,
      totals: { visits: num(totals[0]), uniques: num(totals[1]) },
    });
  } catch (e) {
    return send(res, 502, { error: 'storage_error' });
  }
};
