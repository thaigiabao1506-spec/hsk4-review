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
