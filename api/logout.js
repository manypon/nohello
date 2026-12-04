'use strict';
const { sessionCookie, send } = require('./_lib');

module.exports = (req, res) => {
  res.setHeader('Set-Cookie', sessionCookie('', 0));
  return send(res, 200, { ok: true });
};
