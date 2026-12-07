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
