(function () {
  var $ = function (id) { return document.getElementById(id); };
  var days = 30;
  var nf = new Intl.NumberFormat('ru-RU');

  function show(which) {
    $('login').hidden = which !== 'login';
    $('dash').hidden = which !== 'dash';
    if (which === 'login') $('pw').focus();
  }

  function load() {
    return fetch('/api/stats?days=' + days, { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401) { show('login'); return null; }
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error === 'storage_not_configured'
          ? 'Хранилище не подключено (см. README: Upstash Redis)' : 'Ошибка загрузки');
        return j;
      });
    }).then(function (data) {
      if (!data) return;
      show('dash');
      render(data);
    }).catch(function (e) {
      show('dash');
      $('rows').innerHTML = '<tr><td colspan="3">' + esc(e.message) + '</td></tr>';
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fmtDate(iso) {
    var p = iso.split('-');
    return p[2] + '.' + p[1] + '.' + p[0];
  }
  function short(iso) { var p = iso.split('-'); return p[2] + '.' + p[1]; }

  function render(d) {
    var rows = d.rows, last = rows[rows.length - 1] || { visits: 0, uniques: 0 };
    $('t-v').textContent = nf.format(last.visits);
    $('t-u').textContent = nf.format(last.uniques);
    $('t-vt').textContent = nf.format(d.totals.visits);
    $('t-ut').textContent = nf.format(d.totals.uniques);

    $('rows').innerHTML = rows.slice().reverse().map(function (r) {
      return '<tr><td>' + fmtDate(r.date) + '</td><td class="r">' + nf.format(r.visits) +
        '</td><td class="r">' + nf.format(r.uniques) + '</td></tr>';
    }).join('');

    chart(rows);
  }

  function niceMax(m) {
    if (m <= 5) return 5;
    var p = Math.pow(10, Math.floor(Math.log10(m)));
    var f = m / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }

  function chart(rows) {
    var W = 980, H = 300, L = 40, R = 8, T = 10, B = 28;
    var iw = W - L - R, ih = H - T - B;
    var max = niceMax(Math.max.apply(null, rows.map(function (r) { return r.visits; }).concat([1])));
    var step = iw / rows.length, bw = Math.max(2, step * 0.62);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Визиты и уникальные по дням">';

    for (var g = 0; g <= 4; g++) {
      var y = T + ih - (ih * g / 4);
      s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + nf.format(Math.round(max * g / 4)) + '</text>';
    }

    var every = Math.ceil(rows.length / 10);
    rows.forEach(function (r, i) {
      var x = L + i * step + (step - bw) / 2;
      var hv = ih * r.visits / max, hu = ih * Math.min(r.uniques, r.visits || r.uniques) / max;
      s += '<rect x="' + x + '" y="' + (T + ih - hv) + '" width="' + bw + '" height="' + hv + '" rx="2" class="bv"/>';
      s += '<rect x="' + (x + bw * 0.22) + '" y="' + (T + ih - hu) + '" width="' + (bw * 0.56) + '" height="' + hu + '" rx="2" class="bu"/>';
      if (i % every === 0 || i === rows.length - 1) {
        s += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + short(r.date) + '</text>';
      }
      s += '<rect class="hit" data-i="' + i + '" x="' + (L + i * step) + '" y="' + T + '" width="' + step + '" height="' + ih + '"/>';
    });
    s += '</svg>';

    var el = $('chart'), tip = $('tip');
    el.innerHTML = s;
    el.querySelectorAll('.hit').forEach(function (h) {
      h.addEventListener('mousemove', function (e) {
        var r = rows[+h.getAttribute('data-i')], box = el.parentNode.getBoundingClientRect();
        tip.innerHTML = '<b>' + fmtDate(r.date) + '</b><br>Визиты: ' + nf.format(r.visits) + '<br>Уникальные: ' + nf.format(r.uniques);
        tip.hidden = false;
        var x = e.clientX - box.left + 14;
        if (x + 150 > box.width) x = e.clientX - box.left - 150;
        tip.style.left = x + 'px';
        tip.style.top = (e.clientY - box.top + 14) + 'px';
      });
      h.addEventListener('mouseleave', function () { tip.hidden = true; });
    });
  }

  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = e.target.querySelector('button'), err = $('login-err');
    err.textContent = ''; btn.disabled = true;
    fetch('/api/login', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: $('pw').value })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { err.textContent = j.error || 'Ошибка входа'; return; }
        $('pw').value = '';
        return load();
      });
    }).catch(function () { err.textContent = 'Нет связи с сервером'; })
      .then(function () { btn.disabled = false; });
  });

  $('logout').addEventListener('click', function () {
    fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).then(function () { show('login'); });
  });

  $('range').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    days = +b.getAttribute('data-d');
    [].forEach.call($('range').children, function (x) { x.classList.toggle('on', x === b); });
    load();
  });

  load();
})();
