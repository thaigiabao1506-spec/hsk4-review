/* =============================================================
 * core/05-fx.js — hiệu ứng thị giác & hoạt ảnh tương tác
 *  • loang mực khi bấm nút          • vệt mực theo chuột ở Hero
 *  • thị sai các lớp núi (parallax)  • khối nội dung hiện dần khi cuộn tới
 *  • số liệu đếm dần                 • dấu triện 对/错 khi trả lời
 *  • vết mực bung ra khi lật thẻ
 * Tự tắt khi hệ điều hành bật "giảm chuyển động".
 * ============================================================= */
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Loang mực từ chỗ bấm */
document.addEventListener('pointerdown', e => {
  if (REDUCED) return;
  const b = e.target.closest('.btn, .grade button, .lbtn, .opt, .chip, .seg button, .tabs button');
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height);
  const s = document.createElement('span');
  s.className = 'ink-ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.style.overflow = 'hidden';
  b.appendChild(s);
  setTimeout(() => s.remove(), 700);
});

/* Dấu triện phản hồi: 对 (đỏ son) khi đúng, 错 (mực) khi sai */
function fxStamp(el, ok) {
  if (!el) return;
  if (!ok && !REDUCED) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  if (REDUCED) return;
  const r = el.getBoundingClientRect();
  const s = document.createElement('div');
  s.className = 'fx-stamp ' + (ok ? 'ok' : 'bad');
  s.textContent = ok ? '对' : '错';
  s.style.left = Math.min(window.innerWidth - 64, r.right - 40) + 'px';
  s.style.top = Math.max(8, r.top - 18) + 'px';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 1150);
}

/* Vết mực bung ra sau thẻ khi lật */
function fxSplash(stage) {
  if (!stage || REDUCED) return;
  stage.classList.remove('splash'); void stage.offsetWidth; stage.classList.add('splash');
}

/* Số liệu đếm dần từ 0 */
function fxCount(el) {
  const node = el.firstChild; if (!node || node.nodeType !== 3) return;
  const end = parseInt(node.textContent, 10); if (!end) return;
  const t0 = performance.now(), dur = 900;
  const step = t => { const k = Math.min(1, (t - t0) / dur); node.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  node.textContent = '0'; requestAnimationFrame(step);
}

/* Khối hiện dần khi cuộn tới */
const revealer = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); }
}), { threshold: .08 }) : null;

/* Gọi sau mỗi lần vẽ màn hình (từ route()) */
function fxAfterRender() {
  if (REDUCED) return;
  const items = $$('#view .card:not(.hero), #view .ritem, #view .ltile');
  items.forEach((el, i) => {
    el.classList.add('rv'); el.style.transitionDelay = Math.min(i * 40, 600) + 'ms';
    if (revealer) revealer.observe(el); else el.classList.add('in');
  });
  $$('#view .stat .n').forEach(fxCount);

  const hero = $('#hero'); if (!hero) return;
  const layers = $$('[data-depth]', hero);
  let mx = 0, my = 0, sy = 0;
  const paint = () => layers.forEach(el => {
    const k = +el.dataset.depth;
    el.style.transform = `translate(${(-mx * k).toFixed(1)}px, ${(-my * k * .4 + sy * k * .045).toFixed(1)}px)`;
  });
  const move = (x, y) => { mx = x; my = y; paint(); };
  const onScroll = () => { if (!document.body.contains(hero)) return window.removeEventListener('scroll', onScroll); sy = Math.min(window.scrollY, 600); paint(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  let last = 0;
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    move((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5);
    const now = performance.now();
    if (now - last > 70 && !e.target.closest('.btn')) {          // vệt mực theo chuột
      last = now;
      const d = document.createElement('span'); d.className = 'ink-dot';
      d.style.left = (e.clientX - r.left) + 'px'; d.style.top = (e.clientY - r.top) + 'px';
      hero.appendChild(d); setTimeout(() => d.remove(), 1200);
    }
  });
  hero.addEventListener('pointerleave', () => move(0, 0));
}
