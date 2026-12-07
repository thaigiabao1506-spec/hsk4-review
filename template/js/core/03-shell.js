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
