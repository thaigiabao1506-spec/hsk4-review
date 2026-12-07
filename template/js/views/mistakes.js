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
