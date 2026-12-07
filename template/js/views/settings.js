/* =============================================================
 * views/settings.js — Cài đặt, sao lưu tiến độ
 * ============================================================= */
VIEWS.settings = () => {
  $('#view').innerHTML = `<h1>Cài đặt & dữ liệu</h1><p class="sub">Tiến độ lưu trong trình duyệt. Dùng Xuất/Nhập để chuyển giữa máy tính và điện thoại.</p>
  <div class="grid g2"><div class="card"><h2>Ôn tập</h2>
    <label>Ngôn ngữ nghĩa & bản dịch</label>
    <select id="sLang" style="margin:6px 0 14px;max-width:260px"><option value="en" ${S.opt.lang === 'en' ? 'selected' : ''}>English (Trung – Anh)</option><option value="both" ${S.opt.lang === 'both' ? 'selected' : ''}>English + Tiếng Việt</option><option value="vi" ${S.opt.lang === 'vi' ? 'selected' : ''}>Tiếng Việt (Trung – Việt)</option></select>
    <label>Số từ mới mỗi ngày</label><input type="text" id="sNew" value="${S.opt.newPerDay}" style="margin:6px 0 14px;max-width:120px">
    <div><label class="chk"><input type="checkbox" id="sTts" ${S.opt.tts ? 'checked' : ''}> Bật phát âm (giọng đọc của trình duyệt)</label></div>
    <div style="margin-top:8px"><label class="chk"><input type="checkbox" id="sBeyond" ${S.opt.beyond ? 'checked' : ''}> Gồm từ vượt cấp (đánh dấu * trong sách)</label></div>
    <div style="margin-top:8px"><label class="chk"><input type="checkbox" id="sHv" ${S.opt.hanviet ? 'checked' : ''}> Hiện âm Hán Việt trên thẻ</label></div>
    <button class="btn primary" id="sSave" style="margin-top:16px">Lưu</button></div>
  <div class="card"><h2>Sao lưu tiến độ</h2><p class="muted" style="font-size:14px">Xuất ra tệp JSON, mở website trên thiết bị khác và nhập lại.</p>
    <div class="row"><button class="btn" id="sExp">Xuất tiến độ</button><label class="btn">Nhập tiến độ<input type="file" id="sImp" accept=".json" hidden></label></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="row"><button class="btn" id="sBooks">Xoá sách PDF đã lưu</button><button class="btn" id="sReset" style="color:var(--red)">Xoá toàn bộ tiến độ</button></div></div>
  <div class="card"><h2>Nội dung</h2><p style="font-size:14px">Dữ liệu cập nhật: <b>${esc(D.meta.built)}</b> · phiên bản ${esc(D.meta.version)}<br>${D.vocab.length} từ · ${D.grammar.length} điểm ngữ pháp · ${D.sentences.length} câu · ${D.readings.length} bài đọc · ${D.writing.length} đề viết · ${S.custom.readings.length} bài đọc tự thêm</p>${D.meta.repo ? `<p style="font-size:14px">Địa chỉ web: <a href="${esc(D.meta.repo)}">${esc(D.meta.repo)}</a></p>` : ''}<button class="btn sm" id="sCheck">Kiểm tra bản mới</button></div></div>`;
  $('#sCheck').onclick = () => { checkForUpdate(); setTimeout(() => { if (!$('#updateBar')) toast('Bạn đang dùng bản mới nhất'); }, 1200); };
  $('#sSave').onclick = () => { S.opt.newPerDay = Math.max(1, parseInt($('#sNew').value) || 20); S.opt.tts = $('#sTts').checked; S.opt.beyond = $('#sBeyond').checked; S.opt.hanviet = $('#sHv').checked; S.opt.lang = $('#sLang').value; save(); toast('Đã lưu'); renderNav(); };
  $('#sExp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'hsk4-tien-do-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
  $('#sImp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { S = Object.assign({}, DEFAULT, JSON.parse(t)); save(); toast('Đã nhập tiến độ'); refresh(); } catch (er) { toast('Tệp không hợp lệ'); } }); };
  $('#sBooks').onclick = () => { if (confirm('Xoá 2 tệp sách PDF đã lưu trong trình duyệt này?')) { indexedDB.deleteDatabase(BOOK_DB); BK.docs = {}; toast('Đã xoá sách khỏi trình duyệt'); } };
  $('#sReset').onclick = () => { if (confirm('Xoá toàn bộ tiến độ, sổ lỗi và bài đọc tự thêm?')) { localStorage.removeItem(KEY); location.reload(); } };
};
