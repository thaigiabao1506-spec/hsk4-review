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
