/* =============================================================
 * views/reading.js — Luyện đọc + bài đọc tự thêm từ Claude
 * ============================================================= */
function parseCustom(txt) {
  const get = (k) => { const m = txt.match(new RegExp('@' + k + ':[ \\t]*([\\s\\S]*?)(?=\\n@|$)')); return m ? m[1].trim() : ''; };
  const title = get('title'), text = get('text'); if (!title || !text) throw new Error('Thiếu @title hoặc @text');
  const lessons = (get('lessons') || S.sel.join(',')).split(/[,，\s]+/).map(Number).filter(Boolean);
  const qs = []; const re = /@q:\s*([\s\S]*?)\n\s*A[.、．]\s*(.*)\n\s*B[.、．]\s*(.*)\n\s*C[.、．]\s*(.*)\n\s*D[.、．]\s*(.*)\n\s*@answer:\s*([ABCD])[^\n]*(?:\n\s*@explain:\s*([^\n]*))?/g; let m;
  while ((m = re.exec(txt))) qs.push({ q: m[1].trim(), options: [m[2], m[3], m[4], m[5]].map(s => s.trim()), answer: m[6], explain: (m[7] || '').trim() });
  return { id: 'c' + Date.now(), lessons, title, title_en: get('title_en'), text, text_en: get('translation'), questions: qs, custom: true };
}
const allReadings = () => [...D.readings, ...S.custom.readings];
VIEWS.read = (id) => {
  if (id) return readOne(id);
  const list = allReadings().filter(r => inSel(r.lessons));
  $('#view').innerHTML = `<h1>Luyện đọc</h1><p class="sub">Bài đọc theo ${selLabel()}. Từ của các bài đã chọn được gạch chân — chạm để xem nghĩa.</p>
  <div class="card" style="margin-bottom:18px"><div class="row"><div><b>Cần bài đọc mới trộn các bài đã chọn?</b><div class="muted" style="font-size:13px">Lấy prompt → Claude soạn bài + câu hỏi → dán kết quả vào đây, bài sẽ được lưu vào thư viện.</div></div><span class="spacer"></span>
  <div class="seg" id="rLen"><button data-l="200" class="on">~200 chữ</button><button data-l="350">~350</button><button data-l="500">~500</button></div><button class="btn" id="rPrompt">Lấy prompt cho Claude</button><button class="btn primary" id="rPaste">Dán bài từ Claude</button></div></div>
  <div class="rlist">${list.map(r => `<div class="ritem" data-id="${r.id}"><div class="rnum">${r.custom ? '✦' : r.lessons[0]}</div><div style="flex:1"><b class="zh" style="font-size:17px">${esc(r.title)}</b>${r.title_en ? ` <span class="muted" style="font-size:14px">· ${esc(r.title_en)}</span>` : ''}<div class="muted" style="font-size:13px">Bài ${r.lessons.join(', ')} · ${hanCount(r.text)} chữ · ${r.questions.length} câu hỏi${r.custom ? ' · do Claude soạn' : ''}</div></div>${S.done.reading[r.id] != null ? `<span class="tag g">${S.done.reading[r.id]}/${r.questions.length}</span>` : '<span class="tag">Chưa đọc</span>'}</div>`).join('') || '<div class="card empty">Chưa có bài đọc cho các bài đã chọn.</div>'}</div>`;
  let len = 200;
  $('#rLen').onclick = e => { const b = e.target.closest('button'); if (!b) return; len = +b.dataset.l; $$('#rLen button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#rPrompt').onclick = () => promptModal('Prompt soạn bài đọc', `Bài đọc ~${len} chữ, dùng từ vựng & ngữ pháp của ${selLabel()}.`, promptReading(len));
  $('#rPaste').onclick = () => {
    modal(`<div class="row"><h2 style="margin:0">Dán bài đọc từ Claude</h2><span class="spacer"></span><button class="icon-btn" data-close>✕</button></div><p class="muted">Dán nguyên văn câu trả lời (định dạng @title / @text / @q…).</p><textarea id="pIn" style="min-height:300px;font-size:14px"></textarea><div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="pOk">Lưu bài đọc</button></div>`);
    $('#pOk').onclick = () => { try { const r = parseCustom($('#pIn').value); S.custom.readings.push(r); save(); closeModal(); toast(`Đã lưu "${r.title}" (${r.questions.length} câu hỏi)`); location.hash = '#read/' + r.id; } catch (e) { toast('Không đọc được: ' + e.message); } };
  };
  $$('.ritem').forEach(el => el.onclick = () => location.hash = '#read/' + el.dataset.id);
};
function segment(text, words) {
  const set = new Map(words.map(w => [w.hanzi, w])); const maxL = Math.max(1, ...words.map(w => w.hanzi.length));
  let out = '', i = 0;
  while (i < text.length) {
    let hit = null;
    for (let L = Math.min(maxL, text.length - i); L >= 1; L--) { const s = text.substr(i, L); if (set.has(s) && (L > 1 || /[\u4e00-\u9fff]/.test(s))) { hit = set.get(s); break; } }
    if (hit && hit.hanzi.length >= 2) { out += `<span class="w" data-id="${hit.id}">${esc(hit.hanzi)}</span>`; i += hit.hanzi.length; }
    else { out += esc(text[i]); i++; }
  }
  return out;
}
function readOne(id) {
  const r = allReadings().find(x => x.id === id); if (!r) { location.hash = '#read'; return; }
  const words = D.vocab.filter(w => inSel(w.lessons) || w.lessons.some(l => r.lessons.includes(l)));
  $('#view').innerHTML = `<a href="#read" class="btn ghost sm">← Danh sách bài đọc</a>
  <div class="grid split" style="margin-top:10px">
    <div class="card"><div class="row"><span class="tag">Bài ${r.lessons.join(', ')}</span><span class="tag g">${hanCount(r.text)} chữ</span><span class="spacer"></span><label class="chk"><input type="checkbox" id="hl" checked> Gạch chân từ vựng</label><button class="icon-btn" id="rSay" title="Đọc to">🔊</button>${r.custom ? '<button class="btn sm" id="rDel" style="color:var(--red)">Xoá</button>' : ''}</div>
      <h2 class="zh" style="margin:14px 0">${esc(r.title)}</h2><div class="reader" id="reader">${r.text.split(/\n+/).map(p => `<p>${segment(p, words)}</p>`).join('')}</div>
      ${r.text_en ? `<div style="margin-top:14px"><button class="btn sm" id="rTrans">Xem bản dịch English</button><div id="rTransBox" style="display:none;margin-top:12px;padding:14px 16px;background:var(--blue-50);border-radius:12px;line-height:1.7">${r.title_en ? `<b>${esc(r.title_en)}</b><br>` : ''}${esc(r.text_en)}</div></div>` : ''}</div>
    <div class="card"><h3>Câu hỏi đọc hiểu</h3><div id="rq">${r.questions.map((q, k) => `<div style="margin-bottom:16px" data-q="${k}"><div class="zh" style="font-weight:600;margin-bottom:6px">${k + 1}. ${esc(q.q)}</div>${q.options.map((o, j) => `<button class="opt zh" style="width:100%;margin-bottom:6px;font-size:15px;padding:8px 12px" data-j="${j}">${'ABCD'[j]}. ${esc(o)}</button>`).join('')}<div class="fb"></div></div>`).join('') || '<p class="muted">Bài này chưa có câu hỏi.</p>'}</div><div id="rScore"></div></div>
  </div>`;
  $('#hl').onchange = e => $('#reader').classList.toggle('nohl', !e.target.checked);
  $('#rSay').onclick = () => speak(r.text);
  if ($('#rTrans')) $('#rTrans').onclick = () => { const b = $('#rTransBox'), on = b.style.display === 'none'; b.style.display = on ? 'block' : 'none'; $('#rTrans').textContent = on ? 'Ẩn bản dịch' : 'Xem bản dịch English'; };
  if ($('#rDel')) $('#rDel').onclick = () => { if (confirm('Xoá bài đọc này?')) { S.custom.readings = S.custom.readings.filter(x => x.id !== r.id); save(); location.hash = '#read'; } };
  let pop;
  $('#reader').onclick = e => {
    const w = e.target.closest('.w'); if (pop) { pop.remove(); pop = null; } $$('.w.act').forEach(x => x.classList.remove('act')); if (!w) return;
    const v = VOCAB_BY_ID[w.dataset.id]; w.classList.add('act');
    pop = document.createElement('div'); pop.className = 'pop'; pop.innerHTML = `<b>${esc(v.hanzi)}</b>${esc(v.pinyin)}<br>${esc(tr(v, 'meaning'))}<br><span style="opacity:.7">Bài ${v.lessons.join(', ')}${hv(v) ? ' · ' + esc(hv(v)) : ''}</span>`;
    document.body.appendChild(pop); const b = w.getBoundingClientRect(); pop.style.left = Math.min(window.innerWidth - 270, b.left + window.scrollX) + 'px'; pop.style.top = (b.bottom + window.scrollY + 6) + 'px'; speak(v.hanzi);
  };
  let answered = 0, right = 0;
  $$('#rq [data-q]').forEach(box => {
    const q = r.questions[+box.dataset.q];
    $$('.opt', box).forEach(b => b.onclick = () => {
      if (box.dataset.done) return; box.dataset.done = 1; answered++;
      const j = +b.dataset.j, ok = 'ABCD'[j] === q.answer; if (ok) right++;
      $$('.opt', box).forEach((x, k) => { if ('ABCD'[k] === q.answer) x.classList.add('ok'); }); if (!ok) b.classList.add('bad');
      fxStamp(b, ok);
      if (!ok) addSentMistake('r:' + r.id + ':' + box.dataset.q, { kind: 'Đọc hiểu', zh: q.q + ' → ' + q.answer + '. ' + q.options['ABCD'.indexOf(q.answer)], vi: q.explain, user: 'ABCD'[j] });
      $('.fb', box).innerHTML = q.explain ? `<div class="result ${ok ? 'ok' : 'bad'}" style="margin-top:4px">${esc(q.explain)}</div>` : '';
      if (answered === r.questions.length) { S.done.reading[r.id] = right; save(); logToday('readings'); $('#rScore').innerHTML = `<div class="result ok"><b>Kết quả: ${right}/${answered}</b></div>`; }
    });
  });
}
