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
