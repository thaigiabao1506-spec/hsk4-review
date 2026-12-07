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
  const tile = l => { const ws = D.vocab.filter(w => w.lessons.includes(l.lesson)); const p = Math.round(100 * ws.filter(w => srsOf(w.id)).length / ws.length); return `<div class="ltile" style="${S.sel.includes(l.lesson) ? 'border-color:var(--blue-500)' : ''}" title="${esc(l.title_zh)}"><b>${l.lesson}</b>${p}%<div class="bar"><i style="width:${p}%"></i></div></div>`; };
  $('#view').innerHTML = `
  <div class="card hero" style="margin-bottom:18px">
    <h1>你好，Terry！</h1>
    <p>${selLabel()} · ${v.length} từ — ${due} thẻ đến hạn, ${fresh} từ chưa học.</p>
    <div class="row"><a class="btn white" href="#flash">Ôn flashcard ngay</a><a class="btn" style="color:#fff" href="#write">Luyện viết</a><a class="btn" style="color:#fff" href="#read">Luyện đọc</a></div>
  </div>
  <div class="grid g4" style="margin-bottom:18px">
    <div class="card stat"><div class="n">${tl.cards || 0}</div><div class="t">thẻ đã ôn hôm nay</div></div>
    <div class="card stat"><div class="n">${streak}</div><div class="t">ngày học liên tiếp</div></div>
    <div class="card stat"><div class="n">${learned}<span class="muted" style="font-size:15px">/${D.vocab.length}</span></div><div class="t">từ đã học (${mastered} thuộc chắc)</div></div>
    <div class="card stat"><div class="n" style="color:var(--red)">${Object.keys(S.mistakes.words).length}</div><div class="t">từ trong sổ lỗi</div></div>
  </div>
  <div class="card" style="margin-bottom:18px"><div class="row" style="margin-bottom:12px"><h2 style="margin:0">Tiến độ 20 bài</h2><span class="spacer"></span><span class="muted" style="font-size:13px">% từ đã học trong mỗi bài</span></div><div class="lesson-tiles">${D.lessons.map(tile).join('')}</div></div>
  <div class="grid g3">
    ${S.sel.slice(0, 6).map(l => `<div class="card"><span class="tag">Bài ${l}</span><h3 class="zh" style="margin-top:8px">${esc(LESSON[l].title_zh)}</h3><p class="muted" style="margin:0 0 8px;font-size:13px">${esc(tr(LESSON[l], 'title'))} — ${esc(tr(LESSON[l], 'topic'))}</p><div style="font-size:13px">${D.grammar.filter(g => g.lesson === l).map(g => `<div class="zh">• ${esc(g.pattern)}</div>`).join('')}</div></div>`).join('')}
  </div>`;
};
