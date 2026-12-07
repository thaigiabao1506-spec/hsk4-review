/* =============================================================
 * core/99-main.js — khởi động + tự phát hiện phiên bản mới
 * Khi bạn chạy run.R, R ghi assets/version.json. Trang đang mở sẽ
 * tự kiểm tra tệp này (mỗi 2 phút và khi quay lại tab) và hiện
 * thanh "Có nội dung mới" để tải lại.
 * ============================================================= */
function checkForUpdate() {
  fetch('assets/version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(v => {
      if (!v || !v.version || v.version === D.meta.version || $('#updateBar')) return;
      const bar = document.createElement('div');
      bar.id = 'updateBar'; bar.className = 'update-bar';
      bar.innerHTML = `Đã có nội dung mới (${esc(v.built)}). <button class="btn sm white" id="updNow">Tải lại</button>`;
      document.body.appendChild(bar);
      $('#updNow').onclick = () => location.reload();
    })
    .catch(() => { /* mở bằng file:// hoặc mất mạng: bỏ qua */ });
}
setInterval(checkForUpdate, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });

$('#sideFoot').innerHTML = `Dữ liệu cập nhật: ${esc(D.meta.built)}<br>${D.vocab.length} từ · ${D.lessons.length} bài`;
$('#footInfo').textContent = `新HSK教程4 · ${D.lessons.length} bài · ${D.vocab.length} từ · cập nhật ${D.meta.built}`;
route();
