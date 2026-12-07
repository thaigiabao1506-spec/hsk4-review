/* =============================================================
 * core/04-prompts.js — tạo prompt gửi Claude (soạn bài đọc, chấm bài viết)
 * ============================================================= */
const lessonCtx = () => S.sel.map(l => `第${l}课《${LESSON[l].title_zh}》（${tr(LESSON[l], 'topic')}）`).join('；');
const grammarCtx = () => D.grammar.filter(g => S.sel.includes(g.lesson)).map(g => `${g.pattern}`).join('；');
function promptReading(len) {
  const words = pick(selVocab(), 25).map(w => w.hanzi).join('、');
  return `Bạn là giáo viên tiếng Trung của tôi (trình độ giữa HSK3–HSK4, học giáo trình 新HSK教程4 bản 3.0).
Hãy soạn MỘT bài đọc mới dựa trên các bài: ${lessonCtx()}.
Yêu cầu:
- Độ dài khoảng ${len} chữ Hán, chủ đề kết hợp các bài trên, văn phong tự nhiên, trình độ HSK4.
- Dùng ít nhất 12 từ trong danh sách: ${words}
- Dùng ít nhất 2 cấu trúc ngữ pháp: ${grammarCtx()}
- Sau bài đọc, ra 4 câu hỏi trắc nghiệm 4 lựa chọn bằng tiếng Trung (hỏi ý chính, chi tiết, nghĩa của từ/câu trong ngữ cảnh), kèm đáp án và giải thích ngắn bằng ${langName()}.
- Kèm tiêu đề và bản dịch toàn bài sang ${langName()} (tôi học song song tiếng Trung và tiếng Anh).
- TRẢ LỜI ĐÚNG THEO ĐỊNH DẠNG SAU (để tôi dán vào website), không thêm gì khác:

@title: <tiêu đề tiếng Trung>
@title_en: <tiêu đề ${langName()}>
@lessons: ${S.sel.join(',')}
@text:
<bài đọc>
@translation:
<bản dịch ${langName()}>
@q: <câu hỏi 1>
A. <...>
B. <...>
C. <...>
D. <...>
@answer: <A/B/C/D>
@explain: <giải thích ${langName()}>
(lặp lại @q … @explain cho các câu còn lại)`;
}
function promptGrade(task, text, words) {
  return `Bạn là giám khảo HSK4 và là giáo viên tiếng Trung của tôi. Hãy chấm bài viết sau.
Đề: ${task}
${words && words.length ? 'Từ bắt buộc dùng: ' + words.join('、') + '\n' : ''}Phạm vi bài học: ${lessonCtx()}

Bài làm của tôi:
"""
${text}
"""

Yêu cầu chấm:
1. Cho điểm /100 theo tiêu chí HSK: nội dung & bám đề, ngữ pháp, từ vựng, mạch lạc, chữ viết/dấu câu.
2. Liệt kê TỪNG lỗi theo bảng: câu gốc → câu sửa → mã lỗi ([TV] từ vựng, [NP] ngữ pháp, [TT] trật tự từ, [ĐN]/[TN]/[BN] 的/地/得, [LT] lượng từ, [DC] dấu câu) → giải thích ngắn bằng ${langName()}.
3. Viết lại bản hoàn chỉnh tự nhiên ở trình độ HSK4–5 (giữ ý của tôi), kèm bản dịch ${langName()}.
4. Gợi ý 3 cấu trúc/ từ nâng cao có thể dùng thêm.
5. Cuối cùng, tóm tắt các lỗi cần đưa vào sổ lỗi của tôi.`;
}
