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
