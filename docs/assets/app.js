/* HSK4 Ôn luyện — tệp sinh tự động từ template/js bởi R/build.R. Đừng sửa trực tiếp. */
(function () {
'use strict';
/* =============================================================
 * core/00-utils.js — hàm tiện ích dùng chung (DOM, mảng, thời gian, âm thanh)
 * ============================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const DAY = 86400000;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const hanCount = s => (s.match(/[\u4e00-\u9fff]/g) || []).length;
/* =============================================================
 * core/01-state.js — dữ liệu từ R (window.HSK_DATA) + tiến độ người học (localStorage)
 * ============================================================= */
const D = window.HSK_DATA;
const KEY = 'hsk4-review-v1';
const VOCAB_BY_ID = Object.fromEntries(D.vocab.map(w => [w.id, w]));
const LESSON = Object.fromEntries(D.lessons.map(l => [l.lesson, l]));

const DEFAULT = {
  sel: [1], srs: {}, mistakes: { words: {}, sentences: {} }, done: { reading: {}, grammar: {} },
  custom: { readings: [] }, drafts: {}, log: {},
  opt: { newPerDay: 20, dir: 'zh', beyond: true, tts: true, autoSpeak: false, lang: 'en', hanviet: true }
};
let S;
try { S = Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = JSON.parse(JSON.stringify(DEFAULT)); }
S.opt = Object.assign({}, DEFAULT.opt, S.opt); S.mistakes = Object.assign({ words: {}, sentences: {} }, S.mistakes);
S.done = Object.assign({ reading: {}, grammar: {} }, S.done); S.custom = Object.assign({ readings: [] }, S.custom);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const logToday = (k, n = 1) => { const t = new Date().toISOString().slice(0, 10); S.log[t] = S.log[t] || {}; S.log[t][k] = (S.log[t][k] || 0) + n; save(); };

const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800); };
const speak = txt => {
  if (!S.opt.tts || !window.speechSynthesis) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'zh-CN'; u.rate = .85; speechSynthesis.speak(u);
};
const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('Đã sao chép'); } catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Đã sao chép'); } };

/* --- bài đang chọn --- */
const inSel = ls => ls.some(l => S.sel.includes(l));
const selVocab = () => D.vocab.filter(w => inSel(w.lessons) && (S.opt.beyond || !w.beyond));
const selLabel = () => {
  const s = S.sel.slice().sort((a, b) => a - b); if (!s.length) return 'chưa chọn bài';
  const parts = []; let st = s[0], pv = s[0];
  for (let i = 1; i <= s.length; i++) { if (s[i] === pv + 1) { pv = s[i]; continue; } parts.push(st === pv ? `${st}` : `${st}–${pv}`); st = pv = s[i]; }
  return 'Bài ' + parts.join(', ');
};

/* --- ngôn ngữ nghĩa: 'en' (mặc định), 'vi', 'both' ---
 * Dữ liệu có cặp cột <base>_en / <base>_vi (câu luyện: en / vi).
 * tr(obj, 'meaning') → nghĩa theo ngôn ngữ đang chọn. */
const LANG_LABEL = { en: 'Anh', vi: 'Việt', both: 'Anh + Việt' };
function tr(o, base) {
  if (!o) return '';
  const k = l => base ? `${base}_${l}` : l;
  const en = o[k('en')] || '', vi = o[k('vi')] || '';
  if (S.opt.lang === 'vi') return vi || en;
  if (S.opt.lang === 'both') return en && vi ? `${en} · ${vi}` : (en || vi);
  return en || vi;
}
const langName = () => S.opt.lang === 'vi' ? 'tiếng Việt' : 'tiếng Anh';
const hv = w => S.opt.hanviet && w.hanviet ? w.hanviet : '';
/* =============================================================
 * core/02-srs.js — lặp lại ngắt quãng (SM-2 rút gọn) + sổ lỗi (đúng 3 lần liên tiếp thì gỡ)
 * ============================================================= */
const srsOf = id => S.srs[id];
const isDue = id => { const s = srsOf(id); return s && s.due <= Date.now(); };
const isMastered = id => { const s = srsOf(id); return s && s.iv >= 21; };
function grade(id, g) { // g: 1 Quên, 2 Khó, 3 Nhớ, 4 Dễ
  const s = S.srs[id] || { iv: 0, ef: 2.5, reps: 0, lapses: 0, due: 0 };
  if (g === 1) { s.iv = 0; s.lapses++; s.ef = Math.max(1.3, s.ef - .2); s.due = Date.now() + 60 * 1000; addWordMistake(id); }
  else {
    if (g === 2) { s.iv = Math.max(1, Math.round((s.iv || 1) * 1.2)); s.ef = Math.max(1.3, s.ef - .15); }
    if (g === 3) { s.iv = s.iv === 0 ? 1 : s.iv === 1 ? 3 : Math.round(s.iv * s.ef); }
    if (g === 4) { s.iv = s.iv === 0 ? 4 : Math.round(s.iv * s.ef * 1.3); s.ef += .15; }
    s.due = today() + s.iv * DAY; s.reps++;
    wordCorrect(id);
  }
  s.last = Date.now(); S.srs[id] = s; logToday('cards'); save();
}

/* --- sổ lỗi --- */
function addWordMistake(id) { const m = S.mistakes.words[id] || { n: 0, streak: 0 }; m.n++; m.streak = 0; m.t = Date.now(); S.mistakes.words[id] = m; save(); }
function wordCorrect(id) { const m = S.mistakes.words[id]; if (!m) return; m.streak++; if (m.streak >= 3) { delete S.mistakes.words[id]; toast('Đã gỡ 1 từ khỏi sổ lỗi 🎉'); } save(); }
function addSentMistake(key, info) { const m = S.mistakes.sentences[key] || Object.assign({ n: 0, streak: 0 }, info); m.n++; m.streak = 0; m.t = Date.now(); m.user = info.user || m.user; S.mistakes.sentences[key] = m; save(); }
function sentCorrect(key) { const m = S.mistakes.sentences[key]; if (!m) return; m.streak++; if (m.streak >= 3) delete S.mistakes.sentences[key]; save(); }
/* =============================================================
 * core/03-shell.js — khung ứng dụng: điều hướng, chọn bài, hộp thoại
 * ============================================================= */
const VIEWS = {};

/* Trang con: bọc tiêu đề h1 + dòng mô tả vào một băng tranh sơn thuỷ */
function decoratePage(v) {
  if ($('#hero', v)) return;
  const h = v.querySelector(':scope > h1'); if (!h) return;
  const band = document.createElement('header'); band.className = 'page-banner';
  band.innerHTML = '<div class="cloud-band" aria-hidden="true"></div>';
  h.before(band); band.appendChild(h);
  const sub = band.nextElementSibling; if (sub && sub.classList.contains('sub')) band.appendChild(sub);
}   // mỗi tệp trong views/ đăng ký một màn hình: VIEWS.<tên> = () => {...}

const ROUTES = [
  ['home', '首', 'Tổng quan'], ['lesson', '讲', 'Bài giảng'], ['book', '书', 'Sách gốc'], ['flash', '卡', 'Flashcard'], ['quiz', '测', 'Trắc nghiệm'], ['write', '写', 'Luyện viết'],
  ['read', '读', 'Luyện đọc'], ['grammar', '法', 'Ngữ pháp'], ['mistakes', '错', 'Sổ lỗi'], ['settings', '设', 'Cài đặt']
];
function renderNav() {
  const r = (location.hash.slice(1).split('/')[0]) || 'home';
  const dueN = D.vocab.filter(w => isDue(w.id)).length;
  const misN = Object.keys(S.mistakes.words).length + Object.keys(S.mistakes.sentences).length;
  $('#nav').innerHTML = ROUTES.map(([k, ic, t]) => `<a href="#${k}" class="${k === r ? 'active' : ''}"><span class="ic">${ic}</span>${t}${k === 'flash' && dueN ? `<span class="badge">${dueN}</span>` : ''}${k === 'mistakes' && misN ? `<span class="badge" style="background:var(--red)">${misN}</span>` : ''}</a>`).join('');
  $('#mobNav').innerHTML = ROUTES.filter(x => ['home', 'lesson', 'flash', 'write', 'read'].includes(x[0])).map(([k, ic, t]) => `<a href="#${k}" class="${k === r ? 'active' : ''}"><span class="ic">${ic}</span>${t}</a>`).join('');
  const v = selVocab();
  $('#selSummary').innerHTML = `<span class="lbl">Đang ôn:</span><span class="pill">${selLabel()}</span><span class="pill green">${v.length} từ</span><button class="pill" id="langBtn" title="Đổi ngôn ngữ nghĩa" style="border:0;cursor:pointer;background:var(--green-100);color:var(--green-700)">Nghĩa: ${S.opt.lang === 'both' ? 'EN+VI' : S.opt.lang.toUpperCase()}</button>`;
  $('#langBtn').onclick = () => { S.opt.lang = { en: 'both', both: 'vi', vi: 'en' }[S.opt.lang] || 'en'; save(); refresh(); toast('Nghĩa: ' + LANG_LABEL[S.opt.lang]); };
}
function route() {
  renderNav();
  const [r, arg] = location.hash.slice(1).split('/');
  const fn = VIEWS[r || 'home'] || VIEWS.home;
  window.scrollTo(0, 0); fn(arg);
  const v = $('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  decoratePage(v);
  if (typeof fxAfterRender === 'function') fxAfterRender();
}
window.addEventListener('hashchange', route);
const refresh = () => route();

/* ---------- lesson picker ---------- */
function openPicker() {
  let tmp = S.sel.slice();
  const draw = () => {
    const btn = l => { const n = D.vocab.filter(w => w.lessons.includes(l.lesson)).length; return `<button class="lbtn ${tmp.includes(l.lesson) ? 'on' : ''}" data-l="${l.lesson}" title="${esc(l.title_zh)}"><b>${l.lesson}</b><small>${n} từ</small></button>`; };
    const book = b => D.lessons.filter(l => l.book === b);
    const cnt = D.vocab.filter(w => w.lessons.some(l => tmp.includes(l))).length;
    $('#picker').innerHTML = `
      <header><div class="row"><h2 style="margin:0">Chọn bài để ôn</h2><span class="spacer"></span><button class="icon-btn" data-x>✕</button></div>
      <p class="muted" style="margin:6px 0 0;font-size:13px">Chọn một hoặc nhiều bài. Flashcard, bài viết, bài đọc và ngữ pháp đều chỉ lấy nội dung từ các bài được chọn.</p></header>
      <div class="body">
        ${['上', '下'].map(b => `<div class="book-h"><h3 style="margin:0">Quyển ${b} · Bài ${b === '上' ? '1–10' : '11–20'}</h3><button class="btn sm ghost" data-book="${b}">Chọn cả quyển</button></div><div class="lgrid">${book(b).map(btn).join('')}</div>`).join('')}
        <div class="row" style="margin-bottom:16px"><button class="btn sm" data-q="1-5">Bài 1–5</button><button class="btn sm" data-q="6-10">6–10</button><button class="btn sm" data-q="11-15">11–15</button><button class="btn sm" data-q="16-20">16–20</button><button class="btn sm" data-q="clear">Bỏ chọn</button></div>
        <div class="lesson-list">${D.lessons.filter(l => tmp.includes(l.lesson)).map(l => `<div class="li"><b>Bài ${l.lesson}</b><div><span class="zh">${esc(l.title_zh)}</span><br><span class="muted">${esc(tr(l, 'topic'))}</span></div></div>`).join('')}</div>
      </div>
      <footer><span class="muted">${tmp.length} bài · ${cnt} từ</span><span class="spacer"></span><button class="btn" data-x>Huỷ</button><button class="btn primary" data-ok ${tmp.length ? '' : 'disabled'}>Áp dụng</button></footer>`;
  };
  draw();
  $('#picker').onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.l) { const l = +t.dataset.l; tmp = tmp.includes(l) ? tmp.filter(x => x !== l) : [...tmp, l]; draw(); }
    else if (t.dataset.book) { const ls = D.lessons.filter(l => l.book === t.dataset.book).map(l => l.lesson); const all = ls.every(l => tmp.includes(l)); tmp = all ? tmp.filter(l => !ls.includes(l)) : [...new Set([...tmp, ...ls])]; draw(); }
    else if (t.dataset.q) { if (t.dataset.q === 'clear') tmp = []; else { const [a, b] = t.dataset.q.split('-').map(Number); tmp = []; for (let i = a; i <= b; i++) tmp.push(i); } draw(); }
    else if ('x' in t.dataset) closePicker();
    else if ('ok' in t.dataset) { S.sel = tmp.sort((a, b) => a - b); save(); closePicker(); refresh(); toast('Đã chọn ' + selLabel()); }
  };
  $('#picker').classList.add('open'); $('#pickerBd').classList.add('open');
}
function closePicker() { $('#picker').classList.remove('open'); $('#pickerBd').classList.remove('open'); }
$('#openPicker').onclick = openPicker; $('#pickerBd').onclick = closePicker;

/* ---------- modal ---------- */
function modal(html) { $('#modal').innerHTML = html; $('#modalBd').classList.add('open'); }
function closeModal() { $('#modalBd').classList.remove('open'); }
$('#modalBd').addEventListener('click', e => { if (e.target.id === 'modalBd' || e.target.closest('[data-close]')) closeModal(); });
function promptModal(title, desc, text) {
  modal(`<div class="row"><h2 style="margin:0">${title}</h2><span class="spacer"></span><button class="icon-btn" data-close>✕</button></div>
    <p class="muted">${desc}</p><pre id="pmText">${esc(text)}</pre>
    <div class="row"><button class="btn primary" id="pmCopy">Sao chép prompt</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Mở Claude</a></div>`);
  $('#pmCopy').onclick = () => copy(text);
}
/* =============================================================
 * core/04-prompts.js — tạo prompt gửi Claude (soạn bài đọc, chấm bài viết)
 * ============================================================= */
const lessonCtx = () => S.sel.map(l => `第${l}课《${LESSON[l].title_zh}》（${tr(LESSON[l], 'topic')}）`).join('；');
const grammarCtx = () => D.grammar.filter(g => S.sel.includes(g.lesson)).map(g => `${g.pattern}`).join('；');
function promptReading(len) {
  const words = pick(selVocab(), 25).map(w => w.hanzi).join('、');
  return `Bạn là giáo viên tiếng Trung của tôi (trình độ giữa HSK3–HSK4, học giáo trình 新HSK教程4 bản 3.0).
Hãy soạn MỘT bài đọc mới dựa trên các bài: ${lessonCtx()}.
Yêu cầu:
- Độ dài khoảng ${len} chữ Hán, chủ đề kết hợp các bài trên, văn phong tự nhiên, trình độ HSK4.
- Dùng ít nhất 12 từ trong danh sách: ${words}
- Dùng ít nhất 2 cấu trúc ngữ pháp: ${grammarCtx()}
- Sau bài đọc, ra 4 câu hỏi trắc nghiệm 4 lựa chọn bằng tiếng Trung (hỏi ý chính, chi tiết, nghĩa của từ/câu trong ngữ cảnh), kèm đáp án và giải thích ngắn bằng ${langName()}.
- Kèm tiêu đề và bản dịch toàn bài sang ${langName()} (tôi học song song tiếng Trung và tiếng Anh).
- TRẢ LỜI ĐÚNG THEO ĐỊNH DẠNG SAU (để tôi dán vào website), không thêm gì khác:

@title: <tiêu đề tiếng Trung>
@title_en: <tiêu đề ${langName()}>
@lessons: ${S.sel.join(',')}
@text:
<bài đọc>
@translation:
<bản dịch ${langName()}>
@q: <câu hỏi 1>
A. <...>
B. <...>
C. <...>
D. <...>
@answer: <A/B/C/D>
@explain: <giải thích ${langName()}>
(lặp lại @q … @explain cho các câu còn lại)`;
}
function promptGrade(task, text, words) {
  return `Bạn là giám khảo HSK4 và là giáo viên tiếng Trung của tôi. Hãy chấm bài viết sau.
Đề: ${task}
${words && words.length ? 'Từ bắt buộc dùng: ' + words.join('、') + '\n' : ''}Phạm vi bài học: ${lessonCtx()}

Bài làm của tôi:
"""
${text}
"""

Yêu cầu chấm:
1. Cho điểm /100 theo tiêu chí HSK: nội dung & bám đề, ngữ pháp, từ vựng, mạch lạc, chữ viết/dấu câu.
2. Liệt kê TỪNG lỗi theo bảng: câu gốc → câu sửa → mã lỗi ([TV] từ vựng, [NP] ngữ pháp, [TT] trật tự từ, [ĐN]/[TN]/[BN] 的/地/得, [LT] lượng từ, [DC] dấu câu) → giải thích ngắn bằng ${langName()}.
3. Viết lại bản hoàn chỉnh tự nhiên ở trình độ HSK4–5 (giữ ý của tôi), kèm bản dịch ${langName()}.
4. Gợi ý 3 cấu trúc/ từ nâng cao có thể dùng thêm.
5. Cuối cùng, tóm tắt các lỗi cần đưa vào sổ lỗi của tôi.`;
}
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
/* =============================================================
 * views/home.js — Tổng quan
 * ============================================================= */
VIEWS.home = () => {
  const v = selVocab();
  const due = v.filter(w => isDue(w.id)).length;
  const fresh = v.filter(w => !srsOf(w.id)).length;
  const learned = D.vocab.filter(w => srsOf(w.id)).length;
  const mastered = D.vocab.filter(w => isMastered(w.id)).length;
  const t = new Date().toISOString().slice(0, 10); const tl = S.log[t] || {};
  let streak = 0; for (let i = 0; ; i++) { const d = new Date(Date.now() - i * DAY).toISOString().slice(0, 10); if (S.log[d]) streak++; else if (i > 0) break; else continue; if (i > 400) break; }
  const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  const tile = l => {
    const ws = D.vocab.filter(w => w.lessons.includes(l.lesson));
    const p = Math.round(100 * ws.filter(w => srsOf(w.id)).length / ws.length);
    return `<div class="ltile ${p >= 100 ? 'done' : ''}" style="${S.sel.includes(l.lesson) && p < 100 ? 'border-color:var(--blue-500)' : ''}" title="${esc(l.title_zh)}"><b>${l.lesson}</b>${p}%<div class="bar"><i style="width:${p}%"></i></div></div>`;
  };
  $('#view').innerHTML = `
  <section class="hero" id="hero" aria-label="Lời chào">
    <div class="scene" aria-hidden="true">
      <div class="sun" data-depth="2"></div>
      <img class="birds" src="assets/img/birds.svg" alt="">
      <div class="cloud-band c-top"></div>
      <img class="layer l-far" data-depth="5" src="assets/img/p-far.svg" alt="">
      <div class="cloud-band c-back"></div>
      <img class="layer l-water" data-depth="3" src="assets/img/p-water.svg" alt="">
      <img class="layer l-mid" data-depth="11" src="assets/img/p-main.svg" alt="">
      <div class="cloud-band c-mid"></div>
      <svg class="layer l-anim" data-depth="11" viewBox="0 0 1600 560" preserveAspectRatio="xMaxYMax slice">
        <g class="fall"><path d="M1266,252 Q1272,300 1266,350 T1274,402"/><path d="M1271,252 Q1277,300 1271,350 T1279,402"/><path d="M1262,256 Q1268,304 1262,352 T1270,400"/></g>
        <ellipse class="spray" cx="1272" cy="404" rx="46" ry="11"/>
        <g class="ripples"><ellipse cx="652" cy="470" rx="60" ry="6"/><ellipse cx="652" cy="470" rx="60" ry="6"/><ellipse cx="652" cy="470" rx="60" ry="6"/></g>
        <g class="boat"><image href="assets/img/boat.svg" x="574" y="391" width="220" height="99"/></g>
      </svg>
      <img class="layer l-near" data-depth="20" src="assets/img/p-fore.svg" alt="">
      <div class="cloud-band c-front"></div>
    </div>
    <div class="vertical" aria-hidden="true">千里江山<br><span class="stamp">嘉宝</span></div>
    <div class="copy">
      <h1>你好，嘉宝！</h1>
      <p>${selLabel()} · ${v.length} từ — <b>${due}</b> thẻ đến hạn, <b>${fresh}</b> từ chưa học.</p>
      <div class="row"><a class="btn primary" href="#flash">Ôn flashcard ngay</a><a class="btn" href="#write">Luyện viết</a><a class="btn" href="#read">Luyện đọc</a></div>
    </div>
  </section>
  <div class="grid g4" style="margin-bottom:18px">
    <div class="card stat"><div class="n">${tl.cards || 0}</div><div class="t">thẻ đã ôn hôm nay</div></div>
    <div class="card stat"><div class="n">${streak}</div><div class="t">ngày học liên tiếp</div></div>
    <div class="card stat"><div class="n">${learned}<span class="muted" style="font-size:15px">/${D.vocab.length}</span></div><div class="t">từ đã học (${mastered} thuộc chắc)</div></div>
    <div class="card stat"><div class="n" style="color:var(--red)">${Object.keys(S.mistakes.words).length}</div><div class="t">từ trong sổ lỗi</div></div>
  </div>
  <div class="card" style="margin-bottom:18px"><div class="row" style="margin-bottom:12px"><h2 style="margin:0">Tiến độ 20 bài</h2><span class="spacer"></span><span class="muted" style="font-size:13px">% từ đã học · đủ 100% thành dấu triện đỏ</span></div><div class="lesson-tiles">${D.lessons.map(tile).join('')}</div></div>
  <div class="grid g3">
    ${S.sel.slice(0, 6).map(l => `<div class="card lesson-card" style="padding-bottom:58px"><span class="seal" aria-hidden="true">${CN[l] && CN[l].length < 3 ? CN[l] : l}</span><span class="tag">Bài ${l}</span><h3 class="zh" style="margin:10px 46px 4px 0;font-family:var(--han);font-size:18px">${esc(LESSON[l].title_zh)}</h3><p class="muted" style="margin:0 0 8px;font-size:13px">${esc(tr(LESSON[l], 'title'))} — ${esc(tr(LESSON[l], 'topic'))}</p><div style="font-size:13px;line-height:1.8">${D.grammar.filter(g => g.lesson === l).map(g => `<div class="zh">· ${esc(g.pattern)}</div>`).join('')}</div></div>`).join('')}
  </div>`;
};
/* =============================================================
 * views/flashcard.js — Flashcard từ vựng
 * ============================================================= */
let FC = null;
VIEWS.flash = () => {
  const v = selVocab();
  const due = v.filter(w => isDue(w.id)), fresh = v.filter(w => !srsOf(w.id));
  const mis = v.filter(w => S.mistakes.words[w.id]);
  $('#view').innerHTML = `
  <h1>Flashcard từ vựng</h1><p class="sub">${selLabel()} · ${v.length} từ · ${due.length} đến hạn · ${fresh.length} chưa học</p>
  <div class="card" style="margin-bottom:18px">
    <div class="row" style="margin-bottom:14px">
      <div class="seg" id="fcMode"><button data-m="srs" class="on">Ôn theo lịch (${Math.min(fresh.length, S.opt.newPerDay) + due.length})</button><button data-m="all">Tất cả (${v.length})</button><button data-m="mis">Sổ lỗi (${mis.length})</button></div>
      <span class="spacer"></span>
      <div class="seg" id="fcDir"><button data-d="zh" class="${S.opt.dir === 'zh' ? 'on' : ''}">汉 → Nghĩa</button><button data-d="vi" class="${S.opt.dir === 'vi' ? 'on' : ''}">Nghĩa → 汉</button><button data-d="py" class="${S.opt.dir === 'py' ? 'on' : ''}">Pinyin → 汉</button></div>
    </div>
    <div class="row"><label class="chk"><input type="checkbox" id="fcBeyond" ${S.opt.beyond ? 'checked' : ''}> Gồm từ vượt cấp (*)</label><label class="chk"><input type="checkbox" id="fcSpeak" ${S.opt.autoSpeak ? 'checked' : ''}> Tự đọc khi lật</label><span class="spacer"></span><button class="btn green" id="fcStart">Bắt đầu</button></div>
  </div>
  <div id="fcArea"></div>`;
  let mode = 'srs';
  $('#fcMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; $$('#fcMode button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#fcDir').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.opt.dir = b.dataset.d; save(); $$('#fcDir button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#fcBeyond').onchange = e => { S.opt.beyond = e.target.checked; save(); refresh(); };
  $('#fcSpeak').onchange = e => { S.opt.autoSpeak = e.target.checked; save(); };
  $('#fcStart').onclick = () => {
    let deck;
    if (mode === 'srs') deck = [...shuffle(due), ...shuffle(fresh).slice(0, S.opt.newPerDay)];
    else if (mode === 'all') deck = shuffle(v);
    else deck = shuffle(mis);
    if (!deck.length) { toast(mode === 'mis' ? 'Sổ lỗi trống 👍' : 'Hôm nay không còn thẻ đến hạn 👍'); return; }
    FC = { deck: deck.map(w => w.id), i: 0, flipped: false, stats: { 1: 0, 2: 0, 3: 0, 4: 0 } };
    drawCard();
  };
  if (location.hash.includes('/mis')) { mode = 'mis'; $$('#fcMode button').forEach(x => x.classList.toggle('on', x.dataset.m === 'mis')); $('#fcStart').click(); }
};
function drawCard() {
  const area = $('#fcArea'); if (!area) return;
  if (FC.i >= FC.deck.length) {
    const s = FC.stats;
    area.innerHTML = `<div class="card empty"><h2>Xong phiên ôn! 🎉</h2><p>Quên ${s[1]} · Khó ${s[2]} · Nhớ ${s[3]} · Dễ ${s[4]}</p><button class="btn primary" onclick="location.reload()">Phiên mới</button></div>`;
    renderNav(); return;
  }
  const w = VOCAB_BY_ID[FC.deck[FC.i]]; const dir = S.opt.dir; const st = srsOf(w.id);
  const front = dir === 'zh' ? `<div class="fc-han ${w.hanzi.length > 3 ? 'long' : ''}">${esc(w.hanzi)}</div>`
    : dir === 'vi' ? `<div class="fc-mean" style="font-size:26px">${esc(tr(w, 'meaning'))}</div>${hv(w) ? `<div class="fc-hv">${esc(hv(w))}</div>` : ''}`
      : `<div class="fc-py" style="font-size:34px">${esc(w.pinyin)}</div>`;
  const ex = D.sentences.find(s => s.zh_chunks.replace(/\//g, '').includes(w.hanzi) && s.lessons.some(l => w.lessons.includes(l)));
  area.innerHTML = `
  <div class="fc-wrap">
    <div>
      <div class="fc-stage"><div class="fc" id="fc">
        <div class="fc-face front"><div class="corner"><span>Bài ${w.lessons.join(', ')}${w.beyond ? ' · vượt cấp *' : ''}</span><span>${FC.i + 1}/${FC.deck.length}</span></div>${front}<div class="fc-hint">Bấm thẻ hoặc phím <span class="kbd">Space</span> để lật</div></div>
        <div class="fc-face back"><div class="corner"><span>Bài ${w.lessons.join(', ')}</span><span>${st ? 'khoảng cách ' + st.iv + ' ngày' : 'từ mới'}</span></div>
          <div class="fc-han ${w.hanzi.length > 3 ? 'long' : ''}">${esc(w.hanzi)}</div><div class="fc-py">${esc(w.pinyin)}</div>
          <div class="fc-mean">${esc(tr(w, 'meaning'))}</div>${hv(w) ? `<div class="fc-hv">Hán Việt: ${esc(hv(w))}</div>` : ''}
          ${ex ? `<div class="zh" style="margin-top:14px;font-size:15px;color:var(--ink-2)">${esc(ex.zh_chunks.replace(/\//g, ''))}</div>` : ''}
        </div>
      </div></div>
      <div class="grade" id="grade" style="visibility:hidden">
        <button class="g1" data-g="1">Quên<small>phím 1 · <1 phút</small></button>
        <button class="g2" data-g="2">Khó<small>phím 2</small></button>
        <button class="g3" data-g="3">Nhớ<small>phím 3</small></button>
        <button class="g4" data-g="4">Dễ<small>phím 4</small></button>
      </div>
    </div>
    <div class="card">
      <div class="row"><h3 style="margin:0">Phiên hiện tại</h3><span class="spacer"></span><button class="icon-btn" id="fcSay" title="Phát âm (S)">🔊</button></div>
      <div class="bar" style="margin:12px 0"><i style="width:${Math.round(100 * FC.i / FC.deck.length)}%"></i></div>
      <div style="font-size:14px;line-height:2">Quên: <b style="color:var(--red)">${FC.stats[1]}</b> · Khó: <b style="color:var(--amber)">${FC.stats[2]}</b><br>Nhớ: <b style="color:var(--blue-600)">${FC.stats[3]}</b> · Dễ: <b style="color:var(--green-600)">${FC.stats[4]}</b></div>
      <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
      <div class="muted" style="font-size:13px">Phím tắt: <span class="kbd">Space</span> lật · <span class="kbd">1</span>–<span class="kbd">4</span> chấm · <span class="kbd">S</span> phát âm<br><br>Chọn <b>Quên</b>: thẻ quay lại cuối phiên và vào sổ lỗi. Từ trong sổ lỗi được gỡ khi bạn nhớ đúng 3 lần liên tiếp.</div>
    </div>
  </div>`;
  const flip = () => { if (FC.flipped) return; FC.flipped = true; $('#fc').classList.add('flip'); fxSplash($('.fc-stage')); $('#grade').style.visibility = 'visible'; if (S.opt.autoSpeak) speak(w.hanzi); };
  $('#fc').onclick = flip;
  $('#fcSay').onclick = () => speak(w.hanzi);
  $('#grade').onclick = e => { const b = e.target.closest('button'); if (b) doGrade(+b.dataset.g); };
  FC.flip = flip; FC.flipped = false; FC.word = w;
}
function doGrade(g) {
  if (!FC || !FC.flipped) return;
  const id = FC.deck[FC.i]; grade(id, g); FC.stats[g]++;
  const gb = $(`#grade [data-g="${g}"]`); if (gb) fxStamp(gb, g >= 3);
  if (g === 1) FC.deck.push(id);
  FC.i++; drawCard();
}
document.addEventListener('keydown', e => {
  if (!location.hash.startsWith('#flash') || !FC || !$('#fc')) return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); FC.flip(); }
  else if (['1', '2', '3', '4'].includes(e.key)) doGrade(+e.key);
  else if (e.key === 's' || e.key === 'S') speak(FC.word.hanzi);
});
/* =============================================================
 * views/quiz.js — Trắc nghiệm từ vựng
 * ============================================================= */
VIEWS.quiz = () => {
  const v = selVocab();
  $('#view').innerHTML = `<h1>Trắc nghiệm từ vựng</h1><p class="sub">Câu hỏi chỉ lấy từ ${selLabel()} (${v.length} từ). Câu sai tự động vào sổ lỗi.</p>
  <div class="card" style="margin-bottom:18px"><div class="row">
    <div class="seg" id="qType"><button data-t="mix" class="on">Trộn</button><button data-t="h2m">汉 → Nghĩa</button><button data-t="m2h">Nghĩa → 汉</button><button data-t="py">Chọn pinyin</button></div>
    <div class="seg" id="qN"><button data-n="10" class="on">10 câu</button><button data-n="20">20</button><button data-n="40">40</button></div>
    <span class="spacer"></span><button class="btn green" id="qStart" ${v.length < 4 ? 'disabled' : ''}>Bắt đầu</button></div></div><div id="qArea"></div>`;
  let type = 'mix', n = 10;
  $('#qType').onclick = e => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.t; $$('#qType button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#qN').onclick = e => { const b = e.target.closest('button'); if (!b) return; n = +b.dataset.n; $$('#qN button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#qStart').onclick = () => {
    const qs = pick(v, Math.min(n, v.length)).map(w => {
      const t = type === 'mix' ? ['h2m', 'm2h', 'py'][Math.floor(Math.random() * 3)] : type;
      const others = pick(v.filter(x => x.id !== w.id && tr(x, 'meaning') !== tr(w, 'meaning') && x.pinyin !== w.pinyin), 3);
      return { w, t, opts: shuffle([w, ...others]) };
    });
    let i = 0, score = 0;
    const draw = () => {
      if (i >= qs.length) { $('#qArea').innerHTML = `<div class="card empty"><h2>${score}/${qs.length} câu đúng (${Math.round(100 * score / qs.length)}%)</h2><button class="btn primary" id="qAgain">Làm lại</button> <a class="btn" href="#mistakes">Xem sổ lỗi</a></div>`; $('#qAgain').onclick = () => $('#qStart').click(); logToday('quiz', qs.length); return; }
      const q = qs[i];
      const stem = q.t === 'h2m' || q.t === 'py' ? `<div class="q-han">${esc(q.w.hanzi)}</div>` : `<div style="font-size:22px;font-weight:600">${esc(tr(q.w, 'meaning'))}</div>`;
      const lab = o => q.t === 'h2m' ? esc(tr(o, 'meaning')) : q.t === 'py' ? esc(o.pinyin) : `<span class="zh" style="font-size:20px">${esc(o.hanzi)}</span>`;
      $('#qArea').innerHTML = `<div class="card" style="max-width:640px;margin:0 auto"><div class="row"><span class="tag">Câu ${i + 1}/${qs.length}</span><span class="tag g">${q.t === 'h2m' ? 'Chọn nghĩa' : q.t === 'py' ? 'Chọn pinyin' : 'Chọn chữ Hán'}</span><span class="spacer"></span><span class="muted">Đúng: ${score}</span></div>
        <div style="text-align:center;margin:22px 0 6px">${stem}</div><div class="opts">${q.opts.map((o, k) => `<button class="opt" data-k="${k}">${'ABCD'[k]}. ${lab(o)}</button>`).join('')}</div><div id="qFb"></div></div>`;
      $$('.opt').forEach(b => b.onclick = () => {
        if ($('.opt.ok')) return;
        const o = q.opts[+b.dataset.k], ok = o.id === q.w.id;
        $$('.opt').forEach((x, k) => { if (q.opts[k].id === q.w.id) x.classList.add('ok'); });
        if (ok) { score++; wordCorrect(q.w.id); } else { b.classList.add('bad'); addWordMistake(q.w.id); }
        fxStamp(b, ok);
        $('#qFb').innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}"><b class="zh">${esc(q.w.hanzi)}</b> ${esc(q.w.pinyin)} — ${esc(tr(q.w, 'meaning'))}${hv(q.w) ? ` · <i>${esc(hv(q.w))}</i>` : ''}</div><div style="text-align:right;margin-top:12px"><button class="btn primary" id="qNext">Câu tiếp →</button></div>`;
        $('#qNext').onclick = () => { i++; draw(); }; speak(q.w.hanzi);
      });
    };
    draw();
  };
};
/* =============================================================
 * views/writing.js — Luyện viết: sắp xếp câu, dịch, đặt câu, viết đoạn
 * ============================================================= */
VIEWS.write = (tab) => {
  tab = tab || 'order';
  const tabs = [['order', 'Sắp xếp câu'], ['trans', 'Dịch câu'], ['make', 'Đặt câu với từ'], ['essay', 'Viết đoạn văn']];
  $('#view').innerHTML = `<h1>Luyện viết</h1><p class="sub">Đề bài xoay quanh chủ đề, từ vựng và ngữ pháp của ${selLabel()}.</p>
  <div class="tabs">${tabs.map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" onclick="location.hash='#write/${k}'">${t}</button>`).join('')}</div><div id="wArea"></div>`;
  ({ order: wOrder, trans: wTrans, make: wMake, essay: wEssay })[tab]();
};
const selSentences = () => D.sentences.filter(s => inSel(s.lessons));
function wOrder() {
  const pool = shuffle(selSentences()); let i = 0, score = 0;
  if (!pool.length) { $('#wArea').innerHTML = '<div class="card empty">Chưa có câu cho các bài này.</div>'; return; }
  const draw = () => {
    if (i >= pool.length) { $('#wArea').innerHTML = `<div class="card empty"><h2>Hoàn thành ${score}/${pool.length}</h2><button class="btn primary" onclick="location.reload()">Làm lại</button></div>`; return; }
    const s = pool[i]; const chunks = s.zh_chunks.split('/'); let bank = shuffle(chunks.map((c, k) => ({ c, k }))); if (bank.length > 1 && bank.every((b, k) => b.k === k)) bank.reverse(); let ans = [];
    const render = () => {
      $('#wArea').innerHTML = `<div class="card"><div class="row"><span class="tag">Câu ${i + 1}/${pool.length}</span><span class="tag g">Bài ${s.lessons.join(', ')}</span><span class="spacer"></span><span class="muted">完成句子 · Đúng ${score}</span></div>
      <p class="muted" style="margin:14px 0 6px">Bấm các cụm từ theo đúng thứ tự để tạo câu hoàn chỉnh:</p>
      <div class="chips ans" id="ans">${ans.map((a, k) => `<span class="chip" data-a="${k}">${esc(a.c)}</span>`).join('') || '<span class="muted" style="padding:8px">Câu trả lời của bạn…</span>'}</div>
      <div class="chips" id="bank">${bank.map((b, k) => `<span class="chip" data-b="${k}">${esc(b.c)}</span>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn" id="oHint">Gợi ý nghĩa</button><button class="btn" id="oReset">Làm lại câu</button><span class="spacer"></span><button class="btn primary" id="oCheck" ${bank.length ? 'disabled' : ''}>Kiểm tra</button></div><div id="oFb"></div></div>`;
      $('#bank').onclick = e => { const c = e.target.closest('[data-b]'); if (!c) return; ans.push(bank.splice(+c.dataset.b, 1)[0]); render(); };
      $('#ans').onclick = e => { const c = e.target.closest('[data-a]'); if (!c) return; bank.push(ans.splice(+c.dataset.a, 1)[0]); render(); };
      $('#oReset').onclick = () => { bank = shuffle(chunks.map((c, k) => ({ c, k }))); ans = []; render(); };
      $('#oHint').onclick = () => { $('#oFb').innerHTML = `<div class="result ok" style="background:var(--blue-50);color:var(--blue-900)">💡 ${esc(tr(s, ''))}</div>`; };
      $('#oCheck').onclick = () => {
        const user = ans.map(a => a.c).join(''), right = chunks.join(''); const ok = user === right;
        if (ok) { score++; sentCorrect('o:' + s.id); } else addSentMistake('o:' + s.id, { kind: 'Sắp xếp câu', zh: right, mean: tr(s, ''), user });
        fxStamp($('#ans'), ok);
        $('#oFb').innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}">${ok ? '✓ Chính xác!' : '✗ Chưa đúng. Đáp án:'} <div class="big-zh">${esc(right)}</div><div>${esc(tr(s, ''))}</div></div><div style="text-align:right;margin-top:10px"><button class="btn primary" id="oNext">Câu tiếp →</button></div>`;
        $('#oCheck').disabled = true; $('#oNext').onclick = () => { i++; draw(); }; logToday('sentences');
      };
    };
    render();
  };
  draw();
}
function wTrans() {
  const pool = shuffle(selSentences()); let i = 0; let dir = 'x2zh';
  const draw = () => {
    if (!pool.length) { $('#wArea').innerHTML = '<div class="card empty">Chưa có câu cho các bài này.</div>'; return; }
    if (i >= pool.length) i = 0;
    const s = pool[i]; const zh = s.zh_chunks.replace(/\//g, '');
    $('#wArea').innerHTML = `<div class="card">
      <div class="row"><div class="seg" id="tDir"><button data-d="x2zh" class="${dir === 'x2zh' ? 'on' : ''}">${LANG_LABEL[S.opt.lang]} → Trung</button><button data-d="zh2x" class="${dir === 'zh2x' ? 'on' : ''}">Trung → ${LANG_LABEL[S.opt.lang]}</button></div><span class="spacer"></span><span class="tag g">Bài ${s.lessons.join(', ')}</span><span class="tag">${i + 1}/${pool.length}</span></div>
      <div style="margin:20px 0 10px;font-size:20px;font-weight:600" class="${dir === 'zh2x' ? 'zh' : ''}">${esc(dir === 'x2zh' ? tr(s, '') : zh)}</div>
      <textarea id="tIn" placeholder="${dir === 'x2zh' ? 'Gõ câu tiếng Trung của bạn…' : 'Gõ bản dịch ' + langName() + '…'}" style="${dir === 'zh2x' ? 'font-family:var(--ui);font-size:16px' : ''}"></textarea>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="tShow">Xem đáp án</button><button class="btn" id="tClaude">Nhờ Claude chấm</button><span class="spacer"></span><button class="btn" id="tNext">Bỏ qua →</button></div><div id="tFb"></div></div>`;
    $('#tDir').onclick = e => { const b = e.target.closest('button'); if (b) { dir = b.dataset.d; draw(); } };
    $('#tNext').onclick = () => { i++; draw(); };
    $('#tClaude').onclick = () => { const u = $('#tIn').value.trim(); if (!u) return toast('Hãy viết câu trước'); promptModal('Nhờ Claude chấm câu dịch', 'Dán prompt này vào cuộc trò chuyện với Claude.', `Chấm câu dịch ${dir === 'x2zh' ? langName() + ' → tiếng Trung' : 'tiếng Trung → ' + langName()} của tôi (tiếng Trung trình độ HSK4, đồng thời tôi đang học tiếng Anh). Câu gốc: "${dir === 'x2zh' ? tr(s, '') : zh}". Bản dịch của tôi: "${u}". Đáp án tham khảo: "${dir === 'x2zh' ? zh : tr(s, '')}". Hãy chỉ ra lỗi (mã [TV]/[NP]/[TT]/[ĐN]/[TN]/[BN]/[LT]; nếu tôi dịch sang tiếng Anh thì sửa cả lỗi tiếng Anh), cho biết bản dịch có chấp nhận được không, và đưa thêm 1 cách diễn đạt tự nhiên khác.`); };
    $('#tShow').onclick = () => {
      const u = $('#tIn').value.trim();
      $('#tFb').innerHTML = `<div class="result" style="background:var(--blue-50)"><div class="muted" style="font-size:12px">ĐÁP ÁN THAM KHẢO</div><div class="big-zh">${esc(zh)}</div><div>${esc(tr(s, ''))}</div></div>
      <div class="row" style="margin-top:10px"><span class="muted">Tự đánh giá:</span><button class="btn sm" data-r="ok" style="color:var(--green-700)">✓ Đúng</button><button class="btn sm" data-r="near" style="color:var(--amber)">≈ Gần đúng</button><button class="btn sm" data-r="bad" style="color:var(--red)">✗ Sai → sổ lỗi</button></div>`;
      $$('#tFb [data-r]').forEach(b => b.onclick = () => { const r = b.dataset.r; if (r === 'bad') addSentMistake('t:' + s.id, { kind: 'Dịch câu', zh, mean: tr(s, ''), user: u }); else if (r === 'ok') sentCorrect('t:' + s.id); logToday('sentences'); i++; draw(); });
    };
  };
  draw();
}
function wMake() {
  const v = selVocab(); const g = D.grammar.filter(x => S.sel.includes(x.lesson));
  let words = pick(v, 3), gp = pick(g, 1)[0];
  const draw = () => {
    $('#wArea').innerHTML = `<div class="card"><div class="row"><h3 style="margin:0">Đặt câu (用词造句)</h3><span class="spacer"></span><button class="btn sm" id="mNew">↻ Đổi đề</button></div>
      <p class="muted" style="font-size:14px">Mỗi từ đặt 1 câu (≥ 10 chữ). Câu cuối dùng cấu trúc ngữ pháp được giao.</p>
      ${words.map((w, k) => `<div style="margin:14px 0"><div class="row"><span class="wb zh" id="wb${k}">${esc(w.hanzi)}</span><span class="muted">${esc(w.pinyin)} · ${esc(tr(w, 'meaning'))}</span></div><input type="text" class="zh" data-k="${k}" placeholder="Câu với 「${esc(w.hanzi)}」" style="margin-top:6px;font-size:17px"></div>`).join('')}
      ${gp ? `<div style="margin:14px 0"><div class="row"><span class="tag">Ngữ pháp bài ${gp.lesson}</span><b class="zh">${esc(gp.pattern)}</b></div><div class="muted" style="font-size:13px">${esc(tr(gp, 'explain'))}</div><input type="text" class="zh" data-k="g" placeholder="Câu dùng ${esc(gp.pattern)}" style="margin-top:6px;font-size:17px"></div>` : ''}
      <div class="row"><button class="btn" id="mCheck">Tự kiểm tra</button><button class="btn primary" id="mClaude">Nhờ Claude chấm</button></div><div id="mFb"></div></div>`;
    $('#mNew').onclick = () => { words = pick(v, 3); gp = pick(g, 1)[0]; draw(); };
    $$('#wArea input').forEach(inp => inp.oninput = () => { const k = inp.dataset.k; if (k !== 'g') $('#wb' + k).classList.toggle('used', inp.value.includes(words[k].hanzi)); });
    const collect = () => $$('#wArea input').map(inp => inp.value.trim());
    $('#mCheck').onclick = () => {
      const a = collect(); const msgs = words.map((w, k) => !a[k] ? `Câu ${k + 1}: chưa viết` : !a[k].includes(w.hanzi) ? `Câu ${k + 1}: chưa dùng 「${w.hanzi}」` : hanCount(a[k]) < 10 ? `Câu ${k + 1}: hơi ngắn (${hanCount(a[k])} chữ)` : `Câu ${k + 1}: ✓ đã dùng từ, ${hanCount(a[k])} chữ`);
      if (gp) { msgs.push(`Câu ngữ pháp — ví dụ mẫu: ${gp.example_zh}`); }
      $('#mFb').innerHTML = `<div class="result" style="background:var(--blue-50)">${msgs.map(esc).join('<br>')}</div>`;
    };
    $('#mClaude').onclick = () => { const a = collect(); const body = words.map((w, k) => `${k + 1}. (${w.hanzi}) ${a[k] || '(chưa viết)'}`).join('\n') + (gp ? `\n${words.length + 1}. (${gp.pattern}) ${a[words.length] || '(chưa viết)'}` : ''); promptModal('Nhờ Claude chấm đặt câu', 'Dán vào Claude để được chấm chi tiết.', promptGrade('Đặt câu với từ/cấu trúc cho sẵn (mỗi câu ≥ 10 chữ)', body, words.map(w => w.hanzi).concat(gp ? [gp.pattern] : []))); };
  };
  draw();
}
function wEssay() {
  const bank = D.writing.filter(w => inSel(w.lessons));
  const v = selVocab(); const g = D.grammar.filter(x => S.sel.includes(x.lesson));
  const mixed = () => {
    const ls = pick(S.sel, Math.min(3, S.sel.length)).sort((a, b) => a - b);
    const ws = pick(v.filter(w => !w.beyond && w.hanzi.length > 1), 5).map(w => w.hanzi); const gs = pick(g, 2).map(x => x.pattern);
    return { id: 'mix', lessons: ls, type: 'tong_hop', prompt_zh: `请结合${ls.map(l => '第' + l + '课「' + LESSON[l].title_zh + '」').join('、')}的话题，写一篇短文，谈谈你自己的经历或看法。`, prompt_en: `Combined topic: ${ls.map(l => LESSON[l].topic_en.split(',')[0]).join(' + ')}. Write about your own experience or opinion, linking the topics naturally. Use at least one of: ${gs.join(' / ')}.`, prompt_vi: `Đề tổng hợp: ${ls.map(l => LESSON[l].topic_vi.split(',')[0]).join(' + ')}. Viết về trải nghiệm hoặc quan điểm của bạn, nối các chủ đề một cách tự nhiên. Dùng ít nhất 1 trong 2 cấu trúc: ${gs.join(' / ')}.`, min_chars: ls.length > 1 ? 140 : 100, words: ws };
  };
  let cur = bank.length ? bank[Math.floor(Math.random() * bank.length)] : mixed();
  const draw = () => {
    const key = 'essay:' + cur.id + (cur.id === 'mix' ? ':' + cur.prompt_zh : '');
    const draft = (S.drafts[key] || '');
    $('#wArea').innerHTML = `<div class="grid split"><div class="card">
      <div class="row"><span class="tag">${cur.id === 'mix' ? 'Đề tổng hợp' : 'Bài ' + cur.lessons.join(', ')}</span><span class="tag g">≥ ${cur.min_chars} chữ</span><span class="spacer"></span><button class="btn sm" id="eMix">🎲 Đề tổng hợp mới</button><button class="btn sm" id="eNext">Đề khác trong ngân hàng</button></div>
      <h3 class="zh" style="margin:14px 0 4px;font-size:19px;line-height:1.6">${esc(cur.prompt_zh)}</h3><p class="muted" style="margin:0 0 12px">${esc(tr(cur, 'prompt'))}</p>
      <div class="wordbank" id="eWords">${cur.words.map(w => `<span class="wb" data-w="${esc(w)}">${esc(w)}</span>`).join('')}</div>
      <textarea id="eText" style="margin-top:14px;min-height:240px" placeholder="Viết bài của bạn ở đây… (tự động lưu nháp)">${esc(draft)}</textarea>
      <div class="row" style="margin-top:8px"><span class="counter" id="eCount"></span><span class="spacer"></span><button class="btn primary" id="eClaude">Nhờ Claude chấm bài</button></div></div>
      <div class="card"><h3>Gợi ý dàn ý</h3><ol style="padding-left:18px;font-size:14px;color:var(--ink-2);margin:0 0 14px"><li>Mở bài: nêu chủ đề / quan điểm (1–2 câu).</li><li>Thân bài: 2 ý hoặc 1 trải nghiệm cụ thể, dùng từ nối 首先…然后…, 一方面…另一方面….</li><li>Kết bài: cảm nghĩ, bài học, dự định.</li></ol>
      <h3>Ngữ pháp nên dùng</h3><div style="font-size:14px">${g.slice(0, 8).map(x => `<div class="zh" title="${esc(tr(x, 'explain'))}">• ${esc(x.pattern)}</div>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin-top:14px">Từ trong khung sẽ chuyển xanh khi bạn đã dùng. Bản nháp lưu trong trình duyệt này.</p></div></div>`;
    const upd = () => { const t = $('#eText').value; S.drafts[key] = t; save(); const n = hanCount(t); const c = $('#eCount'); c.textContent = `${n}/${cur.min_chars} chữ Hán`; c.classList.toggle('ok', n >= cur.min_chars); $$('#eWords .wb').forEach(s => s.classList.toggle('used', t.includes(s.dataset.w))); };
    $('#eText').oninput = upd; upd();
    $('#eMix').onclick = () => { cur = mixed(); draw(); };
    $('#eNext').onclick = () => { cur = bank.length ? bank[Math.floor(Math.random() * bank.length)] : mixed(); draw(); };
    $('#eClaude').onclick = () => { const t = $('#eText').value.trim(); if (!t) return toast('Hãy viết bài trước'); logToday('essays'); promptModal('Nhờ Claude chấm bài viết', 'Sao chép prompt, mở Claude và dán vào. Claude sẽ chấm theo mã lỗi và gợi ý bản sửa.', promptGrade(`${cur.prompt_zh}（${cur.prompt_en || ''}；不少于${cur.min_chars}字）`, t, cur.words)); };
  };
  draw();
}
/* =============================================================
 * views/reading.js — Luyện đọc + bài đọc tự thêm từ Claude
 * ============================================================= */
function parseCustom(txt) {
  const get = (k) => { const m = txt.match(new RegExp('@' + k + ':[ \\t]*([\\s\\S]*?)(?=\\n@|$)')); return m ? m[1].trim() : ''; };
  const title = get('title'), text = get('text'); if (!title || !text) throw new Error('Thiếu @title hoặc @text');
  const lessons = (get('lessons') || S.sel.join(',')).split(/[,，\s]+/).map(Number).filter(Boolean);
  const qs = []; const re = /@q:\s*([\s\S]*?)\n\s*A[.、．]\s*(.*)\n\s*B[.、．]\s*(.*)\n\s*C[.、．]\s*(.*)\n\s*D[.、．]\s*(.*)\n\s*@answer:\s*([ABCD])[^\n]*(?:\n\s*@explain:\s*([^\n]*))?/g; let m;
  while ((m = re.exec(txt))) qs.push({ q: m[1].trim(), options: [m[2], m[3], m[4], m[5]].map(s => s.trim()), answer: m[6], explain: (m[7] || '').trim() });
  return { id: 'c' + Date.now(), lessons, title, title_en: get('title_en'), text, text_en: get('translation'), questions: qs, custom: true };
}
const allReadings = () => [...D.readings, ...S.custom.readings];
VIEWS.read = (id) => {
  if (id) return readOne(id);
  const list = allReadings().filter(r => inSel(r.lessons));
  $('#view').innerHTML = `<h1>Luyện đọc</h1><p class="sub">Bài đọc theo ${selLabel()}. Từ của các bài đã chọn được gạch chân — chạm để xem nghĩa.</p>
  <div class="card" style="margin-bottom:18px"><div class="row"><div><b>Cần bài đọc mới trộn các bài đã chọn?</b><div class="muted" style="font-size:13px">Lấy prompt → Claude soạn bài + câu hỏi → dán kết quả vào đây, bài sẽ được lưu vào thư viện.</div></div><span class="spacer"></span>
  <div class="seg" id="rLen"><button data-l="200" class="on">~200 chữ</button><button data-l="350">~350</button><button data-l="500">~500</button></div><button class="btn" id="rPrompt">Lấy prompt cho Claude</button><button class="btn primary" id="rPaste">Dán bài từ Claude</button></div></div>
  <div class="rlist">${list.map(r => `<div class="ritem" data-id="${r.id}"><div class="rnum">${r.custom ? '✦' : r.lessons[0]}</div><div style="flex:1"><b class="zh" style="font-size:17px">${esc(r.title)}</b>${r.title_en ? ` <span class="muted" style="font-size:14px">· ${esc(r.title_en)}</span>` : ''}<div class="muted" style="font-size:13px">Bài ${r.lessons.join(', ')} · ${hanCount(r.text)} chữ · ${r.questions.length} câu hỏi${r.custom ? ' · do Claude soạn' : ''}</div></div>${S.done.reading[r.id] != null ? `<span class="tag g">${S.done.reading[r.id]}/${r.questions.length}</span>` : '<span class="tag">Chưa đọc</span>'}</div>`).join('') || '<div class="card empty">Chưa có bài đọc cho các bài đã chọn.</div>'}</div>`;
  let len = 200;
  $('#rLen').onclick = e => { const b = e.target.closest('button'); if (!b) return; len = +b.dataset.l; $$('#rLen button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#rPrompt').onclick = () => promptModal('Prompt soạn bài đọc', `Bài đọc ~${len} chữ, dùng từ vựng & ngữ pháp của ${selLabel()}.`, promptReading(len));
  $('#rPaste').onclick = () => {
    modal(`<div class="row"><h2 style="margin:0">Dán bài đọc từ Claude</h2><span class="spacer"></span><button class="icon-btn" data-close>✕</button></div><p class="muted">Dán nguyên văn câu trả lời (định dạng @title / @text / @q…).</p><textarea id="pIn" style="min-height:300px;font-size:14px"></textarea><div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="pOk">Lưu bài đọc</button></div>`);
    $('#pOk').onclick = () => { try { const r = parseCustom($('#pIn').value); S.custom.readings.push(r); save(); closeModal(); toast(`Đã lưu "${r.title}" (${r.questions.length} câu hỏi)`); location.hash = '#read/' + r.id; } catch (e) { toast('Không đọc được: ' + e.message); } };
  };
  $$('.ritem').forEach(el => el.onclick = () => location.hash = '#read/' + el.dataset.id);
};
function segment(text, words) {
  const set = new Map(words.map(w => [w.hanzi, w])); const maxL = Math.max(1, ...words.map(w => w.hanzi.length));
  let out = '', i = 0;
  while (i < text.length) {
    let hit = null;
    for (let L = Math.min(maxL, text.length - i); L >= 1; L--) { const s = text.substr(i, L); if (set.has(s) && (L > 1 || /[\u4e00-\u9fff]/.test(s))) { hit = set.get(s); break; } }
    if (hit && hit.hanzi.length >= 2) { out += `<span class="w" data-id="${hit.id}">${esc(hit.hanzi)}</span>`; i += hit.hanzi.length; }
    else { out += esc(text[i]); i++; }
  }
  return out;
}
function readOne(id) {
  const r = allReadings().find(x => x.id === id); if (!r) { location.hash = '#read'; return; }
  const words = D.vocab.filter(w => inSel(w.lessons) || w.lessons.some(l => r.lessons.includes(l)));
  $('#view').innerHTML = `<a href="#read" class="btn ghost sm">← Danh sách bài đọc</a>
  <div class="grid split" style="margin-top:10px">
    <div class="card"><div class="row"><span class="tag">Bài ${r.lessons.join(', ')}</span><span class="tag g">${hanCount(r.text)} chữ</span><span class="spacer"></span><label class="chk"><input type="checkbox" id="hl" checked> Gạch chân từ vựng</label><button class="icon-btn" id="rSay" title="Đọc to">🔊</button>${r.custom ? '<button class="btn sm" id="rDel" style="color:var(--red)">Xoá</button>' : ''}</div>
      <h2 class="zh" style="margin:14px 0">${esc(r.title)}</h2><div class="reader" id="reader">${r.text.split(/\n+/).map(p => `<p>${segment(p, words)}</p>`).join('')}</div>
      ${r.text_en ? `<div style="margin-top:14px"><button class="btn sm" id="rTrans">Xem bản dịch English</button><div id="rTransBox" style="display:none;margin-top:12px;padding:14px 16px;background:var(--blue-50);border-radius:12px;line-height:1.7">${r.title_en ? `<b>${esc(r.title_en)}</b><br>` : ''}${esc(r.text_en)}</div></div>` : ''}</div>
    <div class="card"><h3>Câu hỏi đọc hiểu</h3><div id="rq">${r.questions.map((q, k) => `<div style="margin-bottom:16px" data-q="${k}"><div class="zh" style="font-weight:600;margin-bottom:6px">${k + 1}. ${esc(q.q)}</div>${q.options.map((o, j) => `<button class="opt zh" style="width:100%;margin-bottom:6px;font-size:15px;padding:8px 12px" data-j="${j}">${'ABCD'[j]}. ${esc(o)}</button>`).join('')}<div class="fb"></div></div>`).join('') || '<p class="muted">Bài này chưa có câu hỏi.</p>'}</div><div id="rScore"></div></div>
  </div>`;
  $('#hl').onchange = e => $('#reader').classList.toggle('nohl', !e.target.checked);
  $('#rSay').onclick = () => speak(r.text);
  if ($('#rTrans')) $('#rTrans').onclick = () => { const b = $('#rTransBox'), on = b.style.display === 'none'; b.style.display = on ? 'block' : 'none'; $('#rTrans').textContent = on ? 'Ẩn bản dịch' : 'Xem bản dịch English'; };
  if ($('#rDel')) $('#rDel').onclick = () => { if (confirm('Xoá bài đọc này?')) { S.custom.readings = S.custom.readings.filter(x => x.id !== r.id); save(); location.hash = '#read'; } };
  let pop;
  $('#reader').onclick = e => {
    const w = e.target.closest('.w'); if (pop) { pop.remove(); pop = null; } $$('.w.act').forEach(x => x.classList.remove('act')); if (!w) return;
    const v = VOCAB_BY_ID[w.dataset.id]; w.classList.add('act');
    pop = document.createElement('div'); pop.className = 'pop'; pop.innerHTML = `<b>${esc(v.hanzi)}</b>${esc(v.pinyin)}<br>${esc(tr(v, 'meaning'))}<br><span style="opacity:.7">Bài ${v.lessons.join(', ')}${hv(v) ? ' · ' + esc(hv(v)) : ''}</span>`;
    document.body.appendChild(pop); const b = w.getBoundingClientRect(); pop.style.left = Math.min(window.innerWidth - 270, b.left + window.scrollX) + 'px'; pop.style.top = (b.bottom + window.scrollY + 6) + 'px'; speak(v.hanzi);
  };
  let answered = 0, right = 0;
  $$('#rq [data-q]').forEach(box => {
    const q = r.questions[+box.dataset.q];
    $$('.opt', box).forEach(b => b.onclick = () => {
      if (box.dataset.done) return; box.dataset.done = 1; answered++;
      const j = +b.dataset.j, ok = 'ABCD'[j] === q.answer; if (ok) right++;
      $$('.opt', box).forEach((x, k) => { if ('ABCD'[k] === q.answer) x.classList.add('ok'); }); if (!ok) b.classList.add('bad');
      fxStamp(b, ok);
      if (!ok) addSentMistake('r:' + r.id + ':' + box.dataset.q, { kind: 'Đọc hiểu', zh: q.q + ' → ' + q.answer + '. ' + q.options['ABCD'.indexOf(q.answer)], vi: q.explain, user: 'ABCD'[j] });
      $('.fb', box).innerHTML = q.explain ? `<div class="result ${ok ? 'ok' : 'bad'}" style="margin-top:4px">${esc(q.explain)}</div>` : '';
      if (answered === r.questions.length) { S.done.reading[r.id] = right; save(); logToday('readings'); $('#rScore').innerHTML = `<div class="result ok"><b>Kết quả: ${right}/${answered}</b></div>`; }
    });
  });
}
/* =============================================================
 * views/lecture.js — Bài giảng: bài khoá, từ vựng, ngữ pháp, bài tập,
 * mở rộng & ghi chú của từng bài, học liền mạch trên một trang.
 * Nội dung lấy từ data/lectures/lessonNN.json (Claude tự soạn theo
 * chủ đề, từ vựng và ngữ pháp của giáo trình; không chép từ sách).
 * ============================================================= */
const LECT = Object.fromEntries((D.lectures || []).map(x => [x.lesson, x]));
const SECTIONS = [['muc-tieu', '目标', 'Mục tiêu'], ['bai-khoa', '课文', 'Bài khoá'], ['tu-vung', '生词', 'Từ vựng'], ['ngu-phap', '语法', 'Ngữ pháp'], ['bai-tap', '练习', 'Bài tập'], ['mo-rong', '拓展', 'Mở rộng & ghi chú']];

function speakSeq(lines, onLine) {
  if (!window.speechSynthesis || !S.opt.tts) return toast('Hãy bật phát âm trong Cài đặt');
  speechSynthesis.cancel();
  lines.forEach((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; u.rate = .85; u.onstart = () => onLine && onLine(i); u.onend = () => i === lines.length - 1 && onLine && onLine(-1); speechSynthesis.speak(u); });
}

VIEWS.lesson = (arg) => {
  const L = +(arg || S.sel[0] || 1), les = LESSON[L], X = LECT[L];
  const done = (S.done.lecture = S.done.lecture || {})[L] = S.done.lecture[L] || {};
  const chips = `<div class="book-lessons">${D.lessons.map(l => `<a href="#lesson/${l.lesson}" class="bl ${l.lesson === L ? 'on' : ''} ${LECT[l.lesson] ? '' : 'soon'}" title="${esc(l.title_zh)}${LECT[l.lesson] ? '' : ' (sắp có)'}">${l.lesson}</a>`).join('')}</div>`;
  if (!X) {
    $('#view').innerHTML = `<h1>Bài giảng 讲义</h1><p class="sub">Bài ${L}: <span class="zh">${esc(les.title_zh)}</span></p>${chips}
      <div class="card empty"><h2>Bài giảng bài ${L} đang được soạn</h2><p>Trong lúc chờ, bạn có thể đọc trang sách gốc hoặc ôn từ vựng của bài.</p>
      <div class="row" style="justify-content:center"><a class="btn primary" href="#book/${L}">Mở sách gốc bài ${L}</a><a class="btn" href="#flash" id="lfFlash">Flashcard bài ${L}</a></div></div>`;
    $('#lfFlash').onclick = e => { e.preventDefault(); S.sel = [L]; save(); location.hash = '#flash'; };
    return;
  }
  const words = D.vocab.filter(w => w.lessons.includes(L));
  const gram = D.grammar.filter(g => g.lesson === L);
  const segWords = D.vocab.filter(w => w.lessons.includes(L) || w.lessons.some(x => x < L));
  const nDone = SECTIONS.filter(s => done[s[0]]).length;
  const doneBox = id => `<label class="chk sec-done"><input type="checkbox" data-done="${id}" ${done[id] ? 'checked' : ''}> Đã học xong</label>`;
  const inText = w => X.texts.map((t, i) => t.lines.some(l => l.zh.includes(w.hanzi)) ? i + 1 : 0).filter(Boolean);

  $('#view').innerHTML = `<h1>Bài giảng 讲义</h1><p class="sub">Bài ${L}: <span class="zh">${esc(les.title_zh)}</span><br>${esc(tr(les, 'title'))}</p>
  ${chips}
  <div class="lect">
    <nav class="lect-toc card" aria-label="Mục lục bài giảng">
      <div class="muted" style="font-size:12px;margin-bottom:6px">Tiến độ ${nDone}/${SECTIONS.length}</div>
      <div class="bar" style="margin-bottom:10px"><i style="width:${Math.round(100 * nDone / SECTIONS.length)}%"></i></div>
      ${SECTIONS.map(([id, zh, vi]) => `<a href="#lesson/${L}" data-jump="${id}" class="${done[id] ? 'ok' : ''}"><span class="zh">${zh}</span> ${vi}</a>`).join('')}
      <a href="#book/${L}" class="toc-book">书 Sách gốc bài ${L}</a>
    </nav>
    <div class="lect-body">

    <section class="card lsec" id="muc-tieu"><div class="row"><h2 style="margin:0"><span class="zh">目标</span> · Mục tiêu</h2><span class="spacer"></span>${doneBox('muc-tieu')}</div>
      <ol class="obj">${X.objectives.map(o => `<li>${esc(tr(o, ''))}</li>`).join('')}</ol>
      <p class="muted" style="font-size:12px;margin:8px 0 0">${esc(les.topic_en || '')}</p></section>

    <section class="lsec" id="bai-khoa"><div class="row" style="margin-bottom:10px"><h2 style="margin:0"><span class="zh">课文</span> · Bài khoá</h2><span class="spacer"></span>
      <label class="chk"><input type="checkbox" id="lTr"> Hiện bản dịch</label><label class="chk"><input type="checkbox" id="lHl" checked> Gạch chân từ mới</label>${doneBox('bai-khoa')}</div>
      ${X.texts.map((t, ti) => `<article class="card ltext ${t.type}" data-ti="${ti}">
        <div class="row"><h3 style="margin:0"><span class="zh">${esc(t.title)}</span></h3><span class="muted" style="font-size:13px">${esc(t.title_en || '')}</span><span class="spacer"></span><button class="btn sm" data-play="${ti}">▶ Nghe cả bài</button></div>
        <div class="llines">${t.lines.map((l, li) => `<div class="lline" data-li="${li}">${l.sp ? `<span class="lsp zh">${esc(l.sp)}</span>` : ''}<div class="lz"><div class="reader lzh">${segment(l.zh, segWords)}</div><div class="ltr">${esc(tr(l, ''))}</div></div><button class="icon-btn lsay" aria-label="Nghe câu này">🔊</button></div>`).join('')}</div>
      </article>`).join('')}
      ${X.questions && X.questions.length ? `<div class="card"><h3>课文问答 · Hiểu bài khoá</h3><div id="lQs">${X.questions.map((q, k) => `<div class="lq" data-k="${k}"><div class="zh" style="font-weight:600;margin:10px 0 6px">${k + 1}. ${esc(q.q)} <span class="tag" style="font-weight:500">课文${q.text + 1}</span></div><div class="opts" style="margin-top:0">${q.options.map((o, j) => `<button class="opt zh" data-j="${j}">${'ABCD'[j]}. ${esc(o)}</button>`).join('')}</div><div class="fb"></div></div>`).join('')}</div></div>` : ''}
    </section>

    <section class="card lsec" id="tu-vung"><div class="row"><h2 style="margin:0"><span class="zh">生词</span> · Từ vựng (${words.length})</h2><span class="spacer"></span><button class="btn sm green" id="lFlash">Ôn flashcard bài này</button>${doneBox('tu-vung')}</div>
      <div class="vtable">${words.map(w => { const t = inText(w); return `<button class="vrow" data-h="${esc(w.hanzi)}"><b class="zh">${esc(w.hanzi)}</b><span class="py">${esc(w.pinyin)}</span><span class="mn">${esc(tr(w, 'meaning'))}</span><span class="where">${t.length ? t.map(n => `课文${n}`).join(' ') : ''}${w.beyond ? ' <span class="tag a">*</span>' : ''}</span></button>`; }).join('')}</div></section>

    <section class="lsec" id="ngu-phap"><div class="row" style="margin-bottom:10px"><h2 style="margin:0"><span class="zh">语法</span> · Ngữ pháp</h2><span class="spacer"></span>${doneBox('ngu-phap')}</div>
      <div class="grid g2">${gram.map(g => { const more = (X.grammar_more || {})[g.no] || []; const note = (X.grammar_notes || {})[g.no]; return `<div class="card gcard"><span class="tag">${g.no}</span>
        <div class="pat" style="margin:8px 0 4px">${esc(g.pattern)}</div><div style="font-size:14px;color:var(--ink-2)">${esc(tr(g, 'explain'))}</div>
        ${note ? `<div class="gnote">${esc(tr(note, ''))}</div>` : ''}
        <ul class="gex">${[g.example_zh, ...more].map(e => `<li class="zh" data-say="${esc(e)}">${esc(e)}</li>`).join('')}</ul></div>`; }).join('')}</div></section>

    <section class="lsec" id="bai-tap"><div class="row" style="margin-bottom:10px"><h2 style="margin:0"><span class="zh">练习</span> · Bài tập</h2><span class="spacer"></span>${doneBox('bai-tap')}</div>
      ${X.exercises.map((ex, ei) => `<div class="card lex" data-ei="${ei}"><h3>${ei + 1}. ${esc(ex.title)}</h3><div class="lex-body"></div></div>`).join('')}
    </section>

    <section class="lsec" id="mo-rong"><div class="row" style="margin-bottom:10px"><h2 style="margin:0"><span class="zh">拓展</span> · Mở rộng & ghi chú</h2><span class="spacer"></span>${doneBox('mo-rong')}</div>
      <div class="grid g2">${(X.notes || []).map(n => `<div class="card lnote"><h3 class="zh">${esc(n.title)}</h3><p style="margin:0">${esc(tr(n, ''))}</p></div>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin-top:12px">${esc(X.note || '')}</p>
    </section>
    </div>
  </div>`;

  /* mục lục & tiến độ */
  $$('[data-jump]').forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-done]').forEach(c => c.onchange = () => { done[c.dataset.done] = c.checked; save(); if (c.checked) fxStamp(c.closest('.row') || c, true); setTimeout(refreshKeepScroll, 500); });
  /* bài khoá */
  $('#lTr').onchange = e => $$('.ltext').forEach(x => x.classList.toggle('show-tr', e.target.checked));
  $('#lHl').onchange = e => $$('.lzh').forEach(x => x.classList.toggle('nohl', !e.target.checked));
  $$('.lsay').forEach(b => b.onclick = () => speak(b.closest('.lline').querySelector('.lzh').textContent));
  $$('.lline .ltr').forEach(t => t.closest('.lline').addEventListener('dblclick', () => t.closest('.lline').classList.toggle('open')));
  $$('[data-play]').forEach(b => b.onclick = () => {
    const art = b.closest('.ltext'), ls = $$('.lline', art);
    speakSeq(ls.map(l => l.querySelector('.lzh').textContent), i => ls.forEach((l, k) => l.classList.toggle('speaking', k === i)));
  });
  let pop;
  $$('.lzh').forEach(r => r.onclick = e => {
    const w = e.target.closest('.w'); if (pop) { pop.remove(); pop = null; } if (!w) return;
    const v = VOCAB_BY_ID[w.dataset.id];
    pop = document.createElement('div'); pop.className = 'pop'; pop.innerHTML = `<b>${esc(v.hanzi)}</b>${esc(v.pinyin)}<br>${esc(tr(v, 'meaning'))}<br><span style="opacity:.7">Bài ${v.lessons.join(', ')}</span>`;
    document.body.appendChild(pop); const bb = w.getBoundingClientRect(); pop.style.left = Math.min(innerWidth - 270, bb.left + scrollX) + 'px'; pop.style.top = (bb.bottom + scrollY + 6) + 'px'; speak(v.hanzi);
  });
  $$('#lQs .lq').forEach(box => {
    const q = X.questions[+box.dataset.k];
    $$('.opt', box).forEach(b => b.onclick = () => {
      if (box.dataset.done) return; box.dataset.done = 1;
      const ok = 'ABCD'[+b.dataset.j] === q.answer;
      $$('.opt', box).forEach((x, k) => { if ('ABCD'[k] === q.answer) x.classList.add('ok'); }); if (!ok) b.classList.add('bad');
      fxStamp(b, ok); if (!ok) addSentMistake(`lq:${L}:${box.dataset.k}`, { kind: 'Bài giảng – hiểu bài', zh: q.q, mean: q.explain, user: 'ABCD'[+b.dataset.j] });
      $('.fb', box).innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}">${esc(q.explain)}</div>`;
    });
  });
  /* từ vựng & ngữ pháp */
  $$('.vrow').forEach(b => b.onclick = () => speak(b.dataset.h));
  $('#lFlash').onclick = () => { S.sel = [L]; save(); location.hash = '#flash'; };
  $$('.gex li').forEach(li => li.onclick = () => speak(li.dataset.say));
  /* bài tập */
  $$('.lex').forEach(card => renderExercise(card, X.exercises[+card.dataset.ei], L));
};

function refreshKeepScroll() { const y = scrollY; refresh(); setTimeout(() => scrollTo(0, y), 30); }

function renderExercise(card, ex, L) {
  const body = $('.lex-body', card);
  if (ex.type === 'fill') {
    body.innerHTML = `<div class="wordbank" style="margin-bottom:10px">${ex.bank.map(w => `<span class="wb">${esc(w)}</span>`).join('')}</div>
      ${ex.items.map((it, i) => `<div class="fill-row"><span class="muted">${i + 1}.</span> <span class="zh">${esc(it.zh).replace('____', `<select data-i="${i}"><option value="">——</option>${ex.bank.map(w => `<option>${esc(w)}</option>`).join('')}</select>`)}</span> <span class="fmark"></span></div>`).join('')}
      <button class="btn primary" style="margin-top:10px">Kiểm tra</button>`;
    $('button', body).onclick = () => {
      let right = 0;
      $$('select', body).forEach(s => { const it = ex.items[+s.dataset.i], ok = s.value === it.ans; if (ok) right++; else addSentMistake(`lf:${L}:${s.dataset.i}`, { kind: 'Bài giảng – điền từ', zh: it.zh.replace('____', it.ans), mean: '', user: s.value }); s.classList.toggle('ok', ok); s.classList.toggle('bad', !ok); s.parentElement.nextElementSibling.textContent = ok ? '✓' : '→ ' + it.ans; });
      fxStamp($('button', body), right === ex.items.length); toast(`Đúng ${right}/${ex.items.length}`);
    };
  } else if (ex.type === 'mc') {
    body.innerHTML = ex.items.map((q, k) => `<div class="lq"><div class="zh" style="font-weight:600;margin:8px 0 6px">${k + 1}. ${esc(q.q)}</div><div class="seg-opts">${q.options.map((o, j) => `<button class="opt zh" data-j="${j}">${esc(o)}</button>`).join('')}</div><div class="fb"></div></div>`).join('');
    $$('.lq', body).forEach((box, k) => { const q = ex.items[k]; $$('.opt', box).forEach(b => b.onclick = () => {
      if (box.dataset.done) return; box.dataset.done = 1; const ok = 'ABCD'[+b.dataset.j] === q.answer;
      $$('.opt', box).forEach((x, j) => { if ('ABCD'[j] === q.answer) x.classList.add('ok'); }); if (!ok) b.classList.add('bad');
      fxStamp(b, ok); $('.fb', box).innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}">${esc(q.explain)}</div>`;
    }); });
  } else if (ex.type === 'order') {
    let i = 0;
    const draw = () => {
      const chunks = ex.items[i].split('/'); let bank = shuffle(chunks.map((c, k) => ({ c, k }))), ans = [];
      const r = () => {
        body.innerHTML = `<div class="muted" style="font-size:13px">Câu ${i + 1}/${ex.items.length}</div><div class="chips ans">${ans.map((a, k) => `<span class="chip" data-a="${k}">${esc(a.c)}</span>`).join('') || '<span class="muted" style="padding:8px">Bấm các cụm theo thứ tự…</span>'}</div>
          <div class="chips">${bank.map((b, k) => `<span class="chip" data-b="${k}">${esc(b.c)}</span>`).join('')}</div><div class="row"><button class="btn primary" ${bank.length ? 'disabled' : ''} id="oc">Kiểm tra</button><button class="btn" id="on">Câu tiếp</button></div><div class="fb"></div>`;
        $$('[data-b]', body).forEach(c => c.onclick = () => { ans.push(bank.splice(+c.dataset.b, 1)[0]); r(); });
        $$('[data-a]', body).forEach(c => c.onclick = () => { bank.push(ans.splice(+c.dataset.a, 1)[0]); r(); });
        $('#oc', body).onclick = () => { const ok = ans.map(a => a.c).join('') === chunks.join(''); fxStamp($('.chips.ans', body), ok); $('.fb', body).innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}">${ok ? '✓ ' : '✗ '}<span class="big-zh">${esc(chunks.join(''))}</span></div>`; };
        $('#on', body).onclick = () => { i = (i + 1) % ex.items.length; draw(); };
      };
      r();
    };
    draw();
  } else if (ex.type === 'translate') {
    body.innerHTML = ex.items.map((it, k) => `<div class="tr-item"><div style="font-weight:600">${k + 1}. ${esc(tr(it, ''))}</div><input type="text" class="zh" placeholder="Gõ câu tiếng Trung…" style="margin:6px 0;font-size:17px"><div class="row"><button class="btn sm">Xem đáp án</button></div><div class="fb"></div></div>`).join('');
    $$('.tr-item', body).forEach((box, k) => { $('button', box).onclick = () => { const it = ex.items[k]; $('.fb', box).innerHTML = `<div class="result" style="background:var(--blue-50)"><span class="big-zh">${esc(it.zh)}</span></div>`; speak(it.zh); }; });
  } else if (ex.type === 'write') {
    const key = `lect:${L}:write`;
    body.innerHTML = `<p class="zh" style="margin:0 0 4px;font-size:17px">${esc(ex.prompt_zh)}</p><p class="muted" style="margin:0 0 8px">${esc(ex.prompt_en)}</p>
      <div class="wordbank">${ex.words.map(w => `<span class="wb" data-w="${esc(w)}">${esc(w)}</span>`).join('')}</div>
      <textarea style="margin-top:10px">${esc(S.drafts[key] || '')}</textarea><div class="row" style="margin-top:6px"><span class="counter"></span><span class="spacer"></span><button class="btn primary">Nhờ Claude chấm</button></div>`;
    const ta = $('textarea', body), upd = () => { S.drafts[key] = ta.value; save(); const n = hanCount(ta.value); const c = $('.counter', body); c.textContent = `${n}/${ex.min_chars} chữ`; c.classList.toggle('ok', n >= ex.min_chars); $$('.wb', body).forEach(s => s.classList.toggle('used', ta.value.includes(s.dataset.w))); };
    ta.oninput = upd; upd();
    $('button', body).onclick = () => { if (!ta.value.trim()) return toast('Hãy viết bài trước'); promptModal('Nhờ Claude chấm bài viết', 'Dán prompt vào Claude.', promptGrade(`${ex.prompt_zh}（${ex.prompt_en}）`, ta.value.trim(), ex.words)); };
  }
}
/* =============================================================
 * views/grammar.js — Ngữ pháp 小语讲堂
 * ============================================================= */
VIEWS.grammar = () => {
  const g = D.grammar.filter(x => S.sel.includes(x.lesson));
  $('#view').innerHTML = `<h1>Ngữ pháp 小语讲堂</h1><p class="sub">${g.length} điểm ngữ pháp của ${selLabel()}. Bấm vào ví dụ để xem nghĩa.</p>
  <div class="grid g2">${g.map(x => { const k = x.lesson + '-' + x.no; const ok = S.done.grammar[k]; return `<div class="card gcard" style="${ok ? 'border-left-color:var(--green-500)' : ''}"><div class="row"><span class="tag">Bài ${x.lesson} · ${x.no}</span><span class="spacer"></span><label class="chk" style="font-size:12px"><input type="checkbox" data-g="${k}" ${ok ? 'checked' : ''}> Đã nắm</label></div>
    <div class="pat" style="margin:10px 0 4px">${esc(x.pattern)}</div><div style="font-size:14px;color:var(--ink-2)">${esc(tr(x, 'explain'))}</div>
    <div class="zh" style="margin-top:10px;font-size:17px;cursor:pointer" data-ex>例：${esc(x.example_zh)}<div class="muted" style="display:none;font-family:var(--ui);font-size:13px">${esc(tr(x, 'example'))}</div></div></div>`; }).join('')}</div>`;
  $$('[data-ex]').forEach(el => el.onclick = () => { const d = el.querySelector('div'); d.style.display = d.style.display === 'none' ? 'block' : 'none'; speak(el.firstChild.textContent.replace('例：', '')); });
  $$('[data-g]').forEach(c => c.onchange = () => { if (c.checked) S.done.grammar[c.dataset.g] = 1; else delete S.done.grammar[c.dataset.g]; save(); refresh(); });
};
/* =============================================================
 * views/mistakes.js — Sổ lỗi
 * ============================================================= */
VIEWS.mistakes = () => {
  const ws = Object.entries(S.mistakes.words).map(([id, m]) => ({ w: VOCAB_BY_ID[id], m })).filter(x => x.w).sort((a, b) => b.m.n - a.m.n);
  const ss = Object.entries(S.mistakes.sentences).sort((a, b) => b[1].t - a[1].t);
  $('#view').innerHTML = `<h1>Sổ lỗi 错题本</h1><p class="sub">Tự ghi lại khi bạn chọn "Quên", trả lời sai trắc nghiệm, sắp xếp câu sai, dịch sai hoặc đọc hiểu sai. Một mục được gỡ khi làm đúng <b>3 lần liên tiếp</b>.</p>
  <div class="card" style="margin-bottom:18px"><div class="row"><h2 style="margin:0">Từ vựng (${ws.length})</h2><span class="spacer"></span><button class="btn sm" id="mCopy">Sao chép gửi Claude</button><a class="btn green sm" href="#flash/mis" ${ws.length ? '' : 'style="pointer-events:none;opacity:.5"'}>Ôn các từ này</a></div>
  <div style="margin-top:12px">${ws.map(({ w, m }) => `<div class="row" style="padding:8px 0;border-bottom:1px dashed var(--line)"><b class="zh" style="font-size:18px;min-width:90px">${esc(w.hanzi)}</b><span style="min-width:110px;color:var(--blue-600)">${esc(w.pinyin)}</span><span style="flex:1">${esc(tr(w, 'meaning'))}</span><span class="tag r">sai ${m.n}</span><span class="tag g">đúng liền ${m.streak}/3</span></div>`).join('') || '<div class="empty">Chưa có từ nào. Tuyệt!</div>'}</div></div>
  <div class="card"><h2>Câu (${ss.length})</h2>${ss.map(([k, m]) => `<div style="padding:10px 0;border-bottom:1px dashed var(--line)"><div class="row"><span class="tag a">${esc(m.kind)}</span><span class="tag r">sai ${m.n}</span><span class="spacer"></span><button class="btn sm ghost" data-del="${esc(k)}">Gỡ</button></div><div class="big-zh" style="font-size:17px;margin-top:4px">${esc(m.zh)}</div><div class="muted" style="font-size:13px">${esc(m.mean || m.vi || '')}${m.user ? ` · <span style="color:var(--red)">Bạn: ${esc(m.user)}</span>` : ''}</div></div>`).join('') || '<div class="empty">Chưa có câu nào.</div>'}</div>`;
  $('#mCopy').onclick = () => copy('Sổ lỗi từ vựng của tôi (HSK4):\n' + ws.map(({ w, m }) => `${w.hanzi} (${w.pinyin}) – ${tr(w, 'meaning')} – sai ${m.n} lần`).join('\n') + '\n\nHãy ra cho tôi bài tập ôn riêng các từ này: 10 câu điền từ + 5 câu dịch Việt→Trung, chấm và giải thích sau khi tôi trả lời.');
  $$('[data-del]').forEach(b => b.onclick = () => { delete S.mistakes.sentences[b.dataset.del]; save(); refresh(); });
};
/* =============================================================
 * views/settings.js — Cài đặt, sao lưu tiến độ
 * ============================================================= */
VIEWS.settings = () => {
  $('#view').innerHTML = `<h1>Cài đặt & dữ liệu</h1><p class="sub">Tiến độ lưu trong trình duyệt. Dùng Xuất/Nhập để chuyển giữa máy tính và điện thoại.</p>
  <div class="grid g2"><div class="card"><h2>Ôn tập</h2>
    <label>Ngôn ngữ nghĩa & bản dịch</label>
    <select id="sLang" style="margin:6px 0 14px;max-width:260px"><option value="en" ${S.opt.lang === 'en' ? 'selected' : ''}>English (Trung – Anh)</option><option value="both" ${S.opt.lang === 'both' ? 'selected' : ''}>English + Tiếng Việt</option><option value="vi" ${S.opt.lang === 'vi' ? 'selected' : ''}>Tiếng Việt (Trung – Việt)</option></select>
    <label>Số từ mới mỗi ngày</label><input type="text" id="sNew" value="${S.opt.newPerDay}" style="margin:6px 0 14px;max-width:120px">
    <div><label class="chk"><input type="checkbox" id="sTts" ${S.opt.tts ? 'checked' : ''}> Bật phát âm (giọng đọc của trình duyệt)</label></div>
    <div style="margin-top:8px"><label class="chk"><input type="checkbox" id="sBeyond" ${S.opt.beyond ? 'checked' : ''}> Gồm từ vượt cấp (đánh dấu * trong sách)</label></div>
    <div style="margin-top:8px"><label class="chk"><input type="checkbox" id="sHv" ${S.opt.hanviet ? 'checked' : ''}> Hiện âm Hán Việt trên thẻ</label></div>
    <button class="btn primary" id="sSave" style="margin-top:16px">Lưu</button></div>
  <div class="card"><h2>Sao lưu tiến độ</h2><p class="muted" style="font-size:14px">Xuất ra tệp JSON, mở website trên thiết bị khác và nhập lại.</p>
    <div class="row"><button class="btn" id="sExp">Xuất tiến độ</button><label class="btn">Nhập tiến độ<input type="file" id="sImp" accept=".json" hidden></label></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="row"><button class="btn" id="sBooks">Xoá sách PDF đã lưu</button><button class="btn" id="sReset" style="color:var(--red)">Xoá toàn bộ tiến độ</button></div></div>
  <div class="card"><h2>Nội dung</h2><p style="font-size:14px">Dữ liệu cập nhật: <b>${esc(D.meta.built)}</b> · phiên bản ${esc(D.meta.version)}<br>${D.vocab.length} từ · ${D.grammar.length} điểm ngữ pháp · ${D.sentences.length} câu · ${D.readings.length} bài đọc · ${D.writing.length} đề viết · ${S.custom.readings.length} bài đọc tự thêm</p>${D.meta.repo ? `<p style="font-size:14px">Địa chỉ web: <a href="${esc(D.meta.repo)}">${esc(D.meta.repo)}</a></p>` : ''}<button class="btn sm" id="sCheck">Kiểm tra bản mới</button></div></div>`;
  $('#sCheck').onclick = () => { checkForUpdate(); setTimeout(() => { if (!$('#updateBar')) toast('Bạn đang dùng bản mới nhất'); }, 1200); };
  $('#sSave').onclick = () => { S.opt.newPerDay = Math.max(1, parseInt($('#sNew').value) || 20); S.opt.tts = $('#sTts').checked; S.opt.beyond = $('#sBeyond').checked; S.opt.hanviet = $('#sHv').checked; S.opt.lang = $('#sLang').value; save(); toast('Đã lưu'); renderNav(); };
  $('#sExp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'hsk4-tien-do-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
  $('#sImp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { S = Object.assign({}, DEFAULT, JSON.parse(t)); save(); toast('Đã nhập tiến độ'); refresh(); } catch (er) { toast('Tệp không hợp lệ'); } }); };
  $('#sBooks').onclick = () => { if (confirm('Xoá 2 tệp sách PDF đã lưu trong trình duyệt này?')) { indexedDB.deleteDatabase(BOOK_DB); BK.docs = {}; toast('Đã xoá sách khỏi trình duyệt'); } };
  $('#sReset').onclick = () => { if (confirm('Xoá toàn bộ tiến độ, sổ lỗi và bài đọc tự thêm?')) { localStorage.removeItem(KEY); location.reload(); } };
};
/* =============================================================
 * views/book.js — Sách gốc: đọc trang sách 新HSK教程4 ngay trên web
 *  • Mục lục: nhảy tới 目标/热身, 课文 1–4, 小语讲堂, 综合练习, 任务活动, 学习小结…
 *  • Lật trang liền mạch qua các bài (cả 2 quyển), chế độ 1 trang / 2 trang
 *  • Cột học bên cạnh: từ vựng, bài làm (nhờ Claude chấm), lối tắt luyện tập
 * Sách KHÔNG nằm trên website/GitHub: bạn chọn tệp PDF trên máy một lần,
 * tệp được lưu trong IndexedDB của trình duyệt này.
 * Trang mỗi bài: data/lessons.csv (pdf, page_from, page_to);
 * trang từng phần: data/book_sections.csv.
 * ============================================================= */
const BOOK_DB = 'hsk4-books', BOOK_STORE = 'pdf';
const BOOK_NAME = { A: 'Quyển 上 (bài 1–10)', B: 'Quyển 下 (bài 11–20)' };
const BK = { docs: {}, zoom: 1, cache: new Map(), spread: false };
const SEC_ICON = { open: '目', t1: '一', t2: '二', t3: '三', t4: '四', gram: '讲', ex: '练', task: '任', bonus: '彩', sum: '结' };

function bookDB() {
  return new Promise((ok, bad) => {
    const r = indexedDB.open(BOOK_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(BOOK_STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error);
  });
}
async function bookGet(key) {
  const db = await bookDB();
  return new Promise(ok => { const q = db.transaction(BOOK_STORE).objectStore(BOOK_STORE).get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); });
}
async function bookPut(key, blob) {
  const db = await bookDB();
  return new Promise((ok, bad) => { const t = db.transaction(BOOK_STORE, 'readwrite'); t.objectStore(BOOK_STORE).put(blob, key); t.oncomplete = ok; t.onerror = () => bad(t.error); });
}
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((ok, bad) => {
    const s = document.createElement('script'); s.src = 'assets/vendor/pdfjs/pdf.min.js';
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js'; ok(pdfjsLib); };
    s.onerror = () => bad(new Error('Không tải được trình đọc PDF')); document.head.appendChild(s);
  });
}
async function openBook(key, blob) {
  if (BK.docs[key]) return BK.docs[key];
  const lib = await loadPdfJs();
  const data = blob || await bookGet(key); if (!data) return null;
  const doc = await lib.getDocument({ data: new Uint8Array(await data.arrayBuffer()) }).promise;
  BK.docs[key] = doc; return doc;
}

/* ---- dòng trang liền mạch: mỗi phần tử {L, book, p} ---- */
const BOOK_SEQ = D.lessons.flatMap(l => { const a = []; for (let p = +l.page_from; p <= +l.page_to; p++) a.push({ L: l.lesson, book: l.pdf, p }); return a; });
const seqIndex = (book, p) => BOOK_SEQ.findIndex(x => x.book === book && x.p === p);
const sectionsOf = L => {
  const les = LESSON[L];
  const list = (D.bookSections || []).filter(s => s.lesson === L).map(s => ({ key: s.section, zh: s.label_zh, vi: s.label_vi, p: +s.page }));
  if (!list.some(s => s.key === 'open')) list.unshift({ key: 'open', zh: '目标·热身', vi: 'Mở bài', p: +les.page_from });
  return list.sort((a, b) => a.p - b.p);
};
const currentSection = (L, p) => { let cur = null; sectionsOf(L).forEach(s => { if (s.p <= p) cur = s; }); return cur; };

VIEWS.book = (arg) => {
  /* arg: "5" (bài 5) hoặc "5-62" (bài 5, trang 62) */
  const [la, pa] = String(arg || '').split('-');
  const L = +(la || BK.L || S.sel[0] || 1), les = LESSON[L];
  S.bookPos = S.bookPos || {};
  let p = +(pa || (BK.L === L && BK.p) || S.bookPos[L] || les.page_from);
  if (p < +les.page_from || p > +les.page_to) p = +les.page_from;
  BK.L = L; BK.p = p; BK.book = les.pdf;
  const words = D.vocab.filter(w => w.lessons.includes(L));
  const secs = sectionsOf(L);

  $('#view').innerHTML = `
  <h1>Sách gốc 课本</h1><p class="sub">Bài ${L}: <span class="zh">${esc(les.title_zh)}</span><br>${esc(tr(les, 'title'))} · ${esc(BOOK_NAME[les.pdf])}</p>
  <div class="row" style="margin:-6px 0 12px">
    <div class="book-lessons" style="margin:0;flex:1">${D.lessons.map(l => `<a href="#book/${l.lesson}" class="bl ${l.lesson === L ? 'on' : ''}" title="${esc(l.title_zh)}">${l.lesson}</a>`).join('')}</div>
    <button class="btn sm" id="bToc">☰ Mục lục toàn bộ</button>
    ${LECT && LECT[L] ? `<a class="btn sm" href="#lesson/${L}">讲 Bài giảng</a>` : ''}
  </div>
  <nav class="sec-bar" aria-label="Các phần của bài ${L}">${secs.map(s => `<button class="sec" data-p="${s.p}" data-k="${s.key}"><span class="si">${SEC_ICON[s.key] || '·'}</span><span class="zh">${esc(s.zh)}</span><small>${esc(s.vi)}</small></button>`).join('')}</nav>
  <div class="grid split book-wrap">
    <div class="card book-stage">
      <div class="row book-tools">
        <button class="icon-btn" id="bPrev" aria-label="Trang trước (←)">‹</button>
        <span id="bPos" class="muted"></span>
        <button class="icon-btn" id="bNext" aria-label="Trang sau (→)">›</button>
        <span class="spacer"></span>
        <div class="seg"><button id="bOne" class="${BK.spread ? '' : 'on'}">1 trang</button><button id="bTwo" class="${BK.spread ? 'on' : ''}">2 trang</button></div>
        <button class="btn sm" id="bZoomOut" aria-label="Thu nhỏ">−</button><button class="btn sm" id="bZoomIn" aria-label="Phóng to">+</button>
        <button class="btn sm" id="bShot" title="Lưu ảnh trang để gửi Claude">Lưu ảnh</button>
      </div>
      <div class="book-page" id="bPage"><div class="empty">Đang mở sách…</div></div>
      <div class="row book-foot"><button class="btn sm" id="bPrevSec">⟨ Phần trước</button><span class="spacer"></span><span class="muted" style="font-size:12px">← → lật trang · [ ] chuyển phần</span><span class="spacer"></span><button class="btn sm" id="bNextSec">Phần sau ⟩</button></div>
    </div>
    <div class="grid" style="align-content:start">
      <div class="card">
        <div class="tabs" style="margin-bottom:12px"><button class="on" data-t="words">Từ vựng (${words.length})</button><button data-t="notes">Bài làm</button><button data-t="study">Luyện</button></div>
        <div id="bSide"></div>
      </div>
    </div>
  </div>`;

  /* ---- cột bên ---- */
  const side = t => {
    $$('.tabs button', $('#bSide').parentElement).forEach(b => b.classList.toggle('on', b.dataset.t === t));
    BK.tab = t;
    if (t === 'words') {
      $('#bSide').innerHTML = `<div class="book-words">${words.map(w => `<button class="bw" data-h="${esc(w.hanzi)}"><b class="zh">${esc(w.hanzi)}</b><span class="py">${esc(w.pinyin)}</span><span class="mn">${esc(tr(w, 'meaning'))}</span></button>`).join('')}</div>`;
      $$('.bw').forEach(b => b.onclick = () => speak(b.dataset.h));
    } else if (t === 'notes') {
      const key = `book:${L}:${BK.p}`;
      $('#bSide').innerHTML = `<p class="muted" style="font-size:13px;margin:0 0 8px">Ghi đáp án / ghi chú cho <b>trang ${BK.p}</b>. Tự lưu trong trình duyệt.</p>
        <textarea id="bNote" style="min-height:220px" placeholder="Ví dụ: Bài 3 — (1) 由于 (2) 不过 …">${esc(S.drafts[key] || '')}</textarea>
        <div class="row" style="margin-top:8px"><button class="btn primary" id="bGrade">Nhờ Claude chấm</button><span class="muted" style="font-size:12px">Kèm ảnh trang (nút "Lưu ảnh").</span></div>
        ${(() => { const ks = Object.keys(S.drafts).filter(k => k.startsWith(`book:${L}:`) && S.drafts[k].trim()); return ks.length ? `<div class="muted" style="font-size:12px;margin-top:12px">Đã ghi ở trang: ${ks.map(k => { const pp = k.split(':')[2]; return `<a href="#book/${L}-${pp}">${pp}</a>`; }).join(', ')}</div>` : ''; })()}`;
      $('#bNote').oninput = e => { S.drafts[key] = e.target.value; save(); };
      $('#bGrade').onclick = () => {
        const tx = $('#bNote').value.trim(); if (!tx) return toast('Hãy ghi bài làm trước');
        promptModal('Nhờ Claude chấm bài tập', 'Dán prompt vào Claude và đính kèm ảnh trang sách bạn vừa lưu.',
          `Đây là bài tập trang ${BK.p}, bài ${L} 《${les.title_zh}》 giáo trình 新HSK教程4 (tôi đính kèm ảnh trang). Bài làm của tôi:\n"""\n${tx}\n"""\nHãy chấm từng câu: đúng/sai, đáp án đúng, giải thích ngắn bằng ${langName()} (mã lỗi [TV]/[NP]/[TT]/[ĐN]/[TN]/[BN]/[LT]), rồi liệt kê lỗi cần đưa vào sổ lỗi của tôi.`);
      };
    } else {
      $('#bSide').innerHTML = `<div class="grid" style="gap:10px">
        <a class="btn green" href="#flash" data-go="flash">Flashcard từ vựng bài ${L}</a>
        ${LECT && LECT[L] ? `<a class="btn" href="#lesson/${L}">Bài giảng bài ${L}</a>` : ''}
        <a class="btn" href="#grammar" data-go="grammar">Ngữ pháp bài ${L}</a>
        <a class="btn" href="#write/order" data-go="write/order">Sắp xếp câu bài ${L}</a>
        <a class="btn" href="#read" data-go="read">Bài đọc bài ${L}</a></div>`;
      $$('[data-go]', $('#bSide')).forEach(a => a.onclick = e => { e.preventDefault(); S.sel = [L]; save(); location.hash = '#' + a.dataset.go; });
    }
  };
  $$('.tabs button', $('#bSide').parentElement).forEach(b => b.onclick = () => side(b.dataset.t));
  side(BK.tab || 'words');

  /* ---- điều hướng ---- */
  const goSeq = i => {
    if (i < 0 || i >= BOOK_SEQ.length) return;
    const x = BOOK_SEQ[i];
    if (x.L !== L) { S.bookPos[x.L] = x.p; save(); location.hash = `#book/${x.L}-${x.p}`; return; }
    show(x.p);
  };
  const step = d => { const i = seqIndex(les.pdf, BK.p); goSeq(i + d * (BK.spread ? 2 : 1)); };
  const jumpSec = d => {
    const cur = currentSection(L, BK.p), i = cur ? secs.findIndex(x => x.key === cur.key && x.p === cur.p) : -1;
    if (d > 0) { if (i < secs.length - 1) show(secs[i + 1].p); else goSeq(seqIndex(les.pdf, +les.page_to) + 1); }
    else { if (cur && BK.p > cur.p) show(cur.p); else if (i > 0) show(secs[i - 1].p); else goSeq(seqIndex(les.pdf, +les.page_from) - 1); }
  };
  const show = pp => {
    BK.p = pp; S.bookPos[L] = pp; save();
    history.replaceState(null, '', `#book/${L}-${pp}`);
    const cur = currentSection(L, pp);
    $$('.sec').forEach(b => b.classList.toggle('on', cur && b.dataset.k === cur.key && +b.dataset.p === cur.p));
    if (BK.tab === 'notes') side('notes');
    renderBookPage(les.pdf, pp);
  };
  $('#bPrev').onclick = () => step(-1);
  $('#bNext').onclick = () => step(1);
  $('#bPrevSec').onclick = () => jumpSec(-1);
  $('#bNextSec').onclick = () => jumpSec(1);
  $$('.sec').forEach(b => b.onclick = () => show(+b.dataset.p));
  $('#bOne').onclick = () => { BK.spread = false; refresh(); };
  $('#bTwo').onclick = () => { BK.spread = true; refresh(); };
  $('#bZoomIn').onclick = () => { BK.zoom = Math.min(2.5, BK.zoom + .25); BK.cache.clear(); renderBookPage(les.pdf, BK.p); };
  $('#bZoomOut').onclick = () => { BK.zoom = Math.max(.5, BK.zoom - .25); BK.cache.clear(); renderBookPage(les.pdf, BK.p); };
  $('#bShot').onclick = () => { const c = $('#bPage canvas'); if (!c) return; const a = document.createElement('a'); a.href = c.toDataURL('image/jpeg', .9); a.download = `hsk4-bai${L}-trang${BK.p}.jpg`; a.click(); };
  $('#bToc').onclick = () => openBookToc(L);
  /* phím tắt + vuốt trên điện thoại */
  document.removeEventListener('keydown', window.__bookKeys || (() => {}));
  window.__bookKeys = e => {
    if (!location.hash.startsWith('#book') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === ']') jumpSec(1); else if (e.key === '[') jumpSec(-1);
  };
  document.addEventListener('keydown', window.__bookKeys);
  let x0 = null;
  $('#bPage').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('#bPage').addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); x0 = null; });
  show(p);
};

/* ---- vẽ trang (có bộ nhớ đệm + vẽ trước trang kế) ---- */
async function pageCanvas(doc, key, p, width) {
  const ck = `${key}${p}@${Math.round(width)}`;
  if (BK.cache.has(ck)) return BK.cache.get(ck);
  const job = (async () => {
    const page = await doc.getPage(p);
    const vp0 = page.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: width / vp0.width * dpr });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = (vp.width / dpr) + 'px';
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    return c;
  })();
  BK.cache.set(ck, job);
  if (BK.cache.size > 14) BK.cache.delete(BK.cache.keys().next().value);
  return job;
}
async function renderBookPage(key, p) {
  const box = $('#bPage'); if (!box) return;
  const i = seqIndex(key, p), L = BOOK_SEQ[i].L, les = LESSON[L];
  const sec = currentSection(L, p);
  $('#bPos').textContent = `Trang ${p}${BK.spread && BOOK_SEQ[i + 1] && BOOK_SEQ[i + 1].book === key ? '–' + (p + 1) : ''} · ${sec ? sec.zh : ''} · ${p - les.page_from + 1}/${les.page_to - les.page_from + 1}`;
  let doc;
  try { doc = await openBook(key); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!doc) return askForBook(key, box);
  const avail = (box.clientWidth || 800) - 24;
  const pagesToShow = BK.spread ? [p, p + 1].filter(x => x <= doc.numPages) : [p];
  const w = Math.min(BK.spread ? avail / 2 - 6 : avail, 980) * BK.zoom;
  const token = (BK.token = (BK.token || 0) + 1);
  const canvases = await Promise.all(pagesToShow.map(x => pageCanvas(doc, key, x, w)));
  if (token !== BK.token || !$('#bPage')) return;
  box.innerHTML = ''; box.classList.toggle('spread', BK.spread);
  canvases.forEach(c => box.appendChild(c));
  /* vẽ trước trang kế tiếp để lật nhanh */
  [p + pagesToShow.length, p + pagesToShow.length + 1].forEach(x => { if (x <= doc.numPages) pageCanvas(doc, key, x, w); });
}

/* ---- mục lục toàn bộ 2 quyển ---- */
function openBookToc(curL) {
  modal(`<div class="row"><h2 style="margin:0">Mục lục 目录</h2><span class="spacer"></span><button class="icon-btn" data-close>✕</button></div>
    <div class="toc-all">${['上', '下'].map(b => `<h3 style="margin:16px 0 8px">Quyển ${b}</h3>${D.lessons.filter(l => l.book === b).map(l => `
      <details ${l.lesson === curL ? 'open' : ''}><summary><b>Bài ${l.lesson}</b> <span class="zh">${esc(l.title_zh)}</span> <span class="muted">· tr. ${l.page_from}–${l.page_to}</span></summary>
      <div class="toc-secs">${sectionsOf(l.lesson).map(s => `<a href="#book/${l.lesson}-${s.p}" data-close><span class="zh">${esc(s.zh)}</span> <span class="muted">${esc(s.vi)} · tr. ${s.p}</span></a>`).join('')}</div></details>`).join('')}`).join('')}</div>`);
}

function askForBook(key, box) {
  box.innerHTML = `<div class="book-ask">
    <h2 style="margin:0 0 6px">Mở ${esc(BOOK_NAME[key])}</h2>
    <p class="muted" style="margin:0 0 14px">Chọn tệp PDF giáo trình 新HSK教程4${key === 'A' ? '上' : '下'} trên máy bạn. Tệp chỉ được lưu trong trình duyệt này (không tải lên mạng, không nằm trên GitHub). Mỗi thiết bị chỉ cần chọn một lần.</p>
    <label class="btn primary">Chọn tệp PDF<input type="file" accept="application/pdf" id="bFile" hidden></label>
    <div id="bMsg" class="muted" style="margin-top:10px;font-size:13px"></div></div>`;
  $('#bFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    $('#bMsg').textContent = 'Đang mở sách…';
    try {
      const doc = await openBook(key, f);
      if (doc.numPages < 120) { delete BK.docs[key]; $('#bMsg').textContent = `Tệp chỉ có ${doc.numPages} trang — có vẻ không phải giáo trình ${key === 'A' ? '上' : '下'}.`; return; }
      try { await bookPut(key, f); toast('Đã lưu sách vào trình duyệt'); } catch (er) { toast('Không lưu được (bộ nhớ trình duyệt đầy) — vẫn xem được trong phiên này'); }
      refresh();
    } catch (er) { $('#bMsg').textContent = 'Không mở được tệp: ' + er.message; }
  };
}
/* =============================================================
 * core/99-main.js — khởi động + tự phát hiện phiên bản mới
 * Khi bạn chạy run.R, R ghi assets/version.json. Trang đang mở sẽ
 * tự kiểm tra tệp này (mỗi 2 phút và khi quay lại tab) và hiện
 * thanh "Có nội dung mới" để tải lại.
 * ============================================================= */
function checkForUpdate() {
  fetch('assets/version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(v => {
      if (!v || !v.version || v.version === D.meta.version || $('#updateBar')) return;
      const bar = document.createElement('div');
      bar.id = 'updateBar'; bar.className = 'update-bar';
      bar.innerHTML = `Đã có nội dung mới (${esc(v.built)}). <button class="btn sm white" id="updNow">Tải lại</button>`;
      document.body.appendChild(bar);
      $('#updNow').onclick = () => location.reload();
    })
    .catch(() => { /* mở bằng file:// hoặc mất mạng: bỏ qua */ });
}
setInterval(checkForUpdate, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });

$('#sideFoot').innerHTML = `Dữ liệu cập nhật: ${esc(D.meta.built)}<br>${D.vocab.length} từ · ${D.lessons.length} bài`;
$('#footInfo').textContent = `新HSK教程4 · ${D.lessons.length} bài · ${D.vocab.length} từ · cập nhật ${D.meta.built}`;
route();
})();
