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
