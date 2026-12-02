/* 뉴로아트 갤러리 가로 슬라이드 (powernap.kr/pages/gallery)
   - 클릭엔 코드 블록은 shadow DOM 안에서 렌더되므로 문서와 shadow root를 모두 훑는다.
   - 자동 슬라이드(4초) · 좌우 화살표 · 1/25 카운터 · 진행바 · 마우스 드래그 · 키보드 · 클릭 확대 연동 */
(function () {
  if (window.__ngSlider) return;
  window.__ngSlider = true;

  var AUTO_MS = 4000;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pauseAll = false;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function init(root) {
    if (!root || root.dataset.ngReady === '1') return;
    var vp = root.querySelector('.ng-sl-vp');
    var tr = root.querySelector('.ng-sl-tr');
    if (!vp || !tr) return;
    var cards = [].slice.call(tr.children);
    if (cards.length < 2) return;

    root.dataset.ngReady = '1';
    root.classList.add('is-on');

    var prevBtn = root.querySelector('.ng-sl-prev');
    var nextBtn = root.querySelector('.ng-sl-next');
    var curEl = root.querySelector('.ng-sl-cur');
    var totalEl = root.querySelector('.ng-sl-total');
    var fill = root.querySelector('.ng-sl-pg i');
    var rawAuto = root.dataset.auto;
    var period = (rawAuto === undefined || rawAuto === '') ? AUTO_MS : (parseInt(rawAuto, 10) || 0);
    var total = cards.length;
    var cur = 0;
    var timer = null;
    var hover = false;
    var touchHold = false;
    var zoomOpen = false;
    var suppressClick = false;

    if (totalEl) totalEl.textContent = pad(total);

    function step() {
      if (cards.length > 1) return Math.round(cards[1].offsetLeft - cards[0].offsetLeft);
      return Math.round(cards[0].getBoundingClientRect().width);
    }
    function maxScroll() { return Math.max(0, vp.scrollWidth - vp.clientWidth); }
    function indexNow() {
      var s = step() || 1;
      var i = Math.round(vp.scrollLeft / s);
      if (i < 0) i = 0;
      if (i > total - 1) i = total - 1;
      return i;
    }
    function goTo(i, smooth) {
      var s = step() || 1;
      var left = Math.min(Math.max(0, i) * s, maxScroll());
      try {
        vp.scrollTo({ left: left, behavior: (smooth && !reduce) ? 'smooth' : 'auto' });
      } catch (e) {
        vp.scrollLeft = left;
      }
    }
    function paint() {
      cur = indexNow();
      if (curEl) curEl.textContent = pad(cur + 1);
      if (fill) {
        var pct = total > 1 ? ((cur + 1) / total) * 100 : 100;
        fill.style.width = Math.min(100, Math.max(4, pct)) + '%';
      }
      root.classList.toggle('at-start', vp.scrollLeft <= 2);
      root.classList.toggle('at-end', vp.scrollLeft >= maxScroll() - 2);
    }
    function next() {
      if (vp.scrollLeft >= maxScroll() - 2) goTo(0, true);
      else goTo(cur + 1, true);
    }
    function prev() {
      if (vp.scrollLeft <= 2) goTo(total - 1, true);
      else goTo(cur - 1, true);
    }
    function fits() { return maxScroll() < 8; }
    function canAuto() { return !reduce && !hover && !touchHold && !zoomOpen && !pauseAll && !document.hidden && !fits(); }
    function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
    function startAuto() {
      stopAuto();
      if (period <= 0 || reduce) return;
      timer = setInterval(function () { if (canAuto()) next(); }, period);
    }

    /* 영상 슬라이드: 재생 중에는 자동 전환을 멈춘다 */
    [].slice.call(root.querySelectorAll('video')).forEach(function (v) {
      v.addEventListener('play', function () { stopAuto(); });
      v.addEventListener('pause', function () { startAuto(); });
      v.addEventListener('ended', function () { startAuto(); });
    });

    if (prevBtn) prevBtn.addEventListener('click', function (e) { e.preventDefault(); prev(); startAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', function (e) { e.preventDefault(); next(); startAuto(); });

    vp.addEventListener('scroll', function () {
      if (vp.__ngRaf) return;
      vp.__ngRaf = requestAnimationFrame(function () { vp.__ngRaf = 0; paint(); });
    }, { passive: true });

    root.addEventListener('mouseenter', function () { hover = true; });
    root.addEventListener('mouseleave', function () { hover = false; startAuto(); });
    root.addEventListener('focusin', function () { hover = true; });
    root.addEventListener('focusout', function () { hover = false; });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === 'Escape') { uncheckAll(); }
    });
    vp.addEventListener('touchstart', function () { touchHold = true; }, { passive: true });
    vp.addEventListener('touchend', function () { setTimeout(function () { touchHold = false; }, 6000); }, { passive: true });

    /* desktop drag */
    var down = false, startX = 0, startLeft = 0, moved = 0;
    vp.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; startX = e.clientX; startLeft = vp.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > moved) moved = Math.abs(dx);
      if (moved > 5) {
        suppressClick = true;
        vp.scrollLeft = startLeft - dx;
      }
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      if (suppressClick) {
        goTo(indexNow(), true);
        setTimeout(function () { suppressClick = false; }, 60);
      }
    });
    vp.addEventListener('click', function (e) {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    /* click-to-zoom (checkbox) */
    function boxes() { return [].slice.call(root.querySelectorAll('.pcard > input, .acard > input, .ecard > input')); }
    function uncheckAll() {
      boxes().forEach(function (b) { if (b.checked) b.checked = false; });
      zoomOpen = false;
      startAuto();
    }
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || t.type !== 'checkbox') return;
      if (t.checked) {
        boxes().forEach(function (b) { if (b !== t) b.checked = false; });
        zoomOpen = true;
        stopAuto();
      } else {
        zoomOpen = false;
        startAuto();
      }
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && zoomOpen) uncheckAll();
    });

    paint();
    if (fits()) { root.classList.add('is-off'); stopAuto(); }
    else { startAuto(); }
    function refresh() {
      var f = fits();
      root.classList.toggle('is-off', f);
      if (f) { stopAuto(); } else { paint(); if (!timer) startAuto(); }
    }
    setTimeout(refresh, 300);
    setTimeout(refresh, 1500);
    window.addEventListener('load', refresh);
    var rz = null;
    window.addEventListener('resize', function () {
      if (rz) clearTimeout(rz);
      rz = setTimeout(refresh, 200);
    });
  }

  function scan(root, found) {
    try {
      var list = root.querySelectorAll('.ng-sl');
      for (var i = 0; i < list.length; i++) { found.push(list[i]); }
    } catch (e) { }
    var all;
    try { all = root.querySelectorAll('*'); } catch (e) { return; }
    for (var j = 0; j < all.length; j++) {
      var sr = null;
      try { sr = all[j].shadowRoot; } catch (e) { sr = null; }
      if (sr) scan(sr, found);
    }
  }

  function boot() {
    var found = [];
    scan(document, found);
    found.forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  [250, 700, 1500, 3000, 6000].forEach(function (t) { setTimeout(boot, t); });
  try {
    var pending = null;
    new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(function () { pending = null; boot(); }, 400);
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { }
  document.addEventListener('visibilitychange', function () { pauseAll = document.hidden; });

  /* ── 작가 소개 아래 바로가기 카드: 해당 섹션으로 부드럽게 이동 ── */
  function findDeep(sel) {
    var hit = null;
    (function walk(root) {
      if (hit) return;
      try { var e = root.querySelector(sel); if (e) { hit = e; return; } } catch (err) { }
      var all;
      try { all = root.querySelectorAll('*'); } catch (err) { return; }
      for (var i = 0; i < all.length; i++) {
        var sr = null;
        try { sr = all[i].shadowRoot; } catch (err) { sr = null; }
        if (sr) { walk(sr); if (hit) return; }
      }
    })(document);
    return hit;
  }
  function headerOffset() {
    var h = document.getElementById('skinHeaderSection');
    var hh = 0;
    if (h) {
      var cs = window.getComputedStyle(h);
      var box = h.querySelector('#gnbUtilArea') || h;
      if (cs.position === 'fixed' || cs.position === 'sticky') hh = h.getBoundingClientRect().height;
      else hh = box.getBoundingClientRect().height;
    }
    if (!hh || hh < 48) hh = 72;
    return Math.min(Math.round(hh) + 10, 220);
  }
  function scrollToTarget(el) {
    if (!el) return;
    var top = el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - headerOffset();
    if (top < 0) top = 0;
    try { window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, top); }
  }
  document.addEventListener('click', function (e) {
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length; i++) {
      var el = path[i];
      if (!el || !el.getAttribute) continue;
      var sel = el.getAttribute('data-ng-go');
      if (!sel) continue;
      e.preventDefault();
      var target = findDeep(sel) || document.querySelector(sel);
      scrollToTarget(target);
      return;
    }
  }, true);
})();
