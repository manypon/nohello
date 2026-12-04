// Анонимный счётчик визитов. Никаких персональных данных:
// сервер получает только два флага «новый сегодня» и «новый навсегда».
// Ни IP, ни User-Agent, ни cookie, ни идентификаторы не сохраняются.
(function () {
  var body = { u: false, n: false };
  try {
    var d = new Date();
    var today = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    body.u = localStorage.getItem('nh_day') !== today;
    body.n = !localStorage.getItem('nh_seen');
    localStorage.setItem('nh_day', today);
    localStorage.setItem('nh_seen', '1');
  } catch (e) { /* localStorage недоступен — считаем только визит */ }

  try {
    fetch('/api/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true
    }).catch(function () {});
  } catch (e) {}
})();
