/* powernap.kr 뉴스룸 통합 게시판 — board_1(News) 데이터 연동 렌더러 v1 (2026-12-02) */
(function () {
  'use strict';
  var BOARD_ID = 'board_1';
  var PER_PAGE = 8;

  function all(sel) {
    var out = [];
    try { out = out.concat(Array.prototype.slice.call(document.querySelectorAll(sel))); } catch (e) {}
    var hosts = Array.prototype.slice.call(document.querySelectorAll('*')).filter(function (n) { return n.shadowRoot; });
    hosts.forEach(function (h) {
      try { out = out.concat(Array.prototype.slice.call(h.shadowRoot.querySelectorAll(sel))); } catch (e) {}
    });
    return out;
  }

  function pickDate(p) {
    var d = (p.post_date && p.post_date !== 'None') ? p.post_date : p.regist_date;
    return d ? String(d).slice(0, 10) : '';
  }

  function dotDate(iso) {
    return iso ? iso.replace(/-/g, '.') : '';
  }

  function firstImg(doc) {
    var img = doc.querySelector('img[src]');
    return img ? img.getAttribute('src') : '';
  }

  function parsePost(p) {
    var doc = new DOMParser().parseFromString('<div id="w">' + (p.post_content || '') + '</div>', 'text/html');
    var pressEl = doc.querySelector('[data-nrm-press]');
    var press = pressEl ? (pressEl.getAttribute('data-nrm-press') || '').trim() : '';
    var origin = '';
    if (press) {
      var a = doc.querySelector('a[href^="http"]');
      if (a) origin = a.getAttribute('href');
    }
    var title = (p.post_subject || '').trim();
    if (!press) {
      var m = /^\[([^\]]{1,24})\]\s*/.exec(title);
      if (m) { press = m[1]; title = title.replace(/^\[[^\]]{1,24}\]\s*/, ''); }
    }
    if (!press) {
      press = (p.post_category === '기업소식') ? '에이아이브레인솔루션' : '파워냅';
    }
    // 원문 주소: 본문에 외부 링크가 있으면 그 링크, 없으면 게시글 보기
    if (!pressEl && p.post_category !== '기업소식') {
      var a2 = doc.querySelector('a[href^="http"]');
      if (a2 && a2.getAttribute('href').indexOf('powernap.kr') < 0) origin = a2.getAttribute('href');
    }
    if (!origin) origin = '/boards/' + p.post_seq + '/view';
    var img = p.post_title_img || firstImg(doc);
    if (img && img.indexOf('//') !== 0 && img.charAt(0) === '/') img = img;
    return {
      seq: parseInt(p.post_seq, 10) || 0,
      cat: (p.post_category || '').trim(),
      press: press,
      title: title,
      origin: origin,
      date: pickDate(p),
      img: img
    };
  }

  function sortItems(items) {
    items.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.seq - b.seq;
    });
    return items;
  }

  function render(root, state) {
    var list = root.querySelector('[data-nrm-list]');
    var empty = root.querySelector('[data-nrm-empty]');
    var more = root.querySelector('[data-nrm-more]');
    if (!list) return;
    var q = state.q.toLowerCase();
    var items = state.items.filter(function (it) {
      if (state.cat && it.cat !== state.cat) return false;
      if (q && (it.title + ' ' + it.press).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var slice = items.slice(0, state.shown);
    var html = '';
    slice.forEach(function (it) {
      var img = it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : '';
      html += '<li class="nrm-item"><a class="nrm-card" href="' + esc(it.origin) + '" target="_blank" rel="noopener">' +
        '<span class="nrm-thumb">' + img + '</span>' +
        '<span class="nrm-body"><span class="nrm-press">' + esc(it.press) + '</span>' +
        '<span class="nrm-title">' + esc(it.title) + '</span>' +
        '<span class="nrm-date">' + esc(dotDate(it.date)) + '</span></span></a></li>';
    });
    list.innerHTML = html;
    if (empty) empty.hidden = items.length > 0;
    if (more) more.hidden = items.length <= state.shown;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function boot() {
    var roots = all('[data-nrm-news]');
    if (!roots.length) return;
    var root = roots[0];
    if (root.__nrmReady) return;
    root.__nrmReady = true;

    var state = { items: [], cat: '', q: '', shown: PER_PAGE };

    var tabs = Array.prototype.slice.call(root.querySelectorAll('.nrm-tab'));
    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabs.forEach(function (b) { b.classList.remove('is-on'); });
        btn.classList.add('is-on');
        state.cat = btn.getAttribute('data-cat') || '';
        state.shown = PER_PAGE;
        render(root, state);
      });
    });

    var input = root.querySelector('.nrm-q');
    if (input) {
      input.addEventListener('input', function () {
        state.q = input.value || '';
        state.shown = PER_PAGE;
        render(root, state);
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
    }
    var sbtn = root.querySelector('.nrm-sbtn');
    if (sbtn && input) sbtn.addEventListener('click', function () { input.focus(); });

    var more = root.querySelector('[data-nrm-more]');
    if (more) more.addEventListener('click', function () {
      state.shown += PER_PAGE;
      render(root, state);
    });

    var url = '/boards/' + BOARD_ID + '?page=1&per_page=60&category=&keyword_type=&keyword=&_=' + Date.now();
    fetch(url, { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        var rows = (res && res.data) || [];
        state.items = sortItems(rows.map(parsePost));
        render(root, state);
        root.setAttribute('data-nrm-loaded', String(state.items.length));
      })
      .catch(function () {
        var empty = root.querySelector('[data-nrm-empty]');
        if (empty) { empty.hidden = false; empty.textContent = '소식을 불러오지 못했습니다.'; }
      });
  }

  // 코드 블록(섀도 DOM)이 늦게 그려지거나 다시 그려질 수 있으므로 재시도 + 감시
  var tries = 0;
  function waitBoot() {
    boot();
    var roots = all('[data-nrm-news]');
    if (!roots.length && tries < 40) { tries++; setTimeout(waitBoot, 300); }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(waitBoot, 0); });
  } else {
    setTimeout(waitBoot, 0);
  }
  try {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; boot(); }, 250);
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
