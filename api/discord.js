'use strict';
// Подтверждение домена для Discord: https://nohello.manypon.ru/.well-known/discord
// (путь /.well-known/discord перенаправляется сюда в vercel.json)
module.exports = (req, res) => {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.end('dh=ea818742b242685f60f7da9a1ab7f9869cfcc213');
};
