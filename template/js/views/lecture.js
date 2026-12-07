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
