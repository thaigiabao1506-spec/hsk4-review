# HSK4 Ôn luyện · 新HSK教程4 (3.0)

Website ôn tập cá nhân cho giáo trình **新HSK教程4 上/下**. Nội dung nằm trong các tệp CSV ở `data/`; **R** kiểm tra dữ liệu, sinh website vào `docs/` rồi đẩy lên **GitHub Pages**.

## Dùng hằng ngày: một lệnh duy nhất

Mở `hsk-review.Rproj` bằng RStudio rồi chạy:

```r
source("run.R")
```

Hoặc trong Terminal (trong thư mục dự án): `Rscript run.R "ghi chú thay đổi"`

Khi thấy **XONG**, nhấn **F5** trên trang web. Trang đang mở cũng tự hiện thanh *"Đã có nội dung mới"*.

| Tuỳ chọn | Tác dụng |
|---|---|
| `Rscript run.R --build` | Chỉ build vào `docs/` để xem thử trên máy, không đẩy lên |
| `Rscript run.R --token` | Nhập lại token GitHub (hết hạn, đổi tài khoản) |
| `Rscript run.R --repo=ten-kho` | Đặt tên kho khác (chỉ ở lần chạy đầu) |

Trong RStudio, dùng tuỳ chọn bằng: `RUN_ARGS <- "--build"; source("run.R")`

## Lần chạy đầu tiên (tự động)

1. Cần có **R** và **git** (Mac: Terminal → `xcode-select --install` nếu chưa có git).
2. Chạy `source("run.R")`. Trình duyệt mở trang **tạo token GitHub** đã điền sẵn tên và quyền `repo`. Đăng nhập GitHub nếu được hỏi → *Expiration*: chọn **No expiration** → **Generate token** → sao chép (`ghp_…`).
3. Dán token vào hộp thoại. R sẽ tự: lưu token, tạo kho `hsk4-review` (công khai), đẩy code, bật GitHub Pages, chờ trang chạy và mở website:
   `https://<tên-github>.github.io/hsk4-review/`

**Token được lưu ở đâu?** Trong tệp `~/.Renviron` trên máy bạn (biến `HSK_GITHUB_TOKEN`, chỉ tài khoản của bạn đọc được), **không** nằm trong thư mục dự án và **không** bị đẩy lên GitHub. Git cũng không lưu token: mỗi lần đẩy, R truyền token tạm thời. Tên kho lưu ở `.hsk/config.json` (cũng không đẩy lên).

## Cập nhật nội dung / chức năng

1. Nhắn Claude điều cần thêm ("thêm 10 câu dịch bài 12", "thêm chức năng X").
2. Claude gửi lại tệp hoặc dòng CSV để thay vào `data/` (hoặc tệp trong `template/`).
3. Chạy `source("run.R")` → F5.

R kiểm tra dữ liệu trước khi build (thiếu cột, số bài sai, id trùng, đáp án không phải A–D) và báo lỗi bằng tiếng Việt.

## Cấu trúc

```
hsk-review/
├── run.R                    ← LỆNH DUY NHẤT
├── R/
│   ├── utils.R              thông báo, cài gói, chạy git
│   ├── config.R             cấu hình kho + lưu token (~/.Renviron)
│   ├── build.R              đọc & kiểm tra CSV, sinh docs/
│   └── github.R             token, tạo kho, đẩy code, bật & chờ Pages
├── data/                    ← NỘI DUNG
│   ├── lessons.csv          20 bài: tên, chủ đề (title_en/topic_en, kèm _vi)
│   ├── vocab.csv            từ vựng: meaning_en (chính), meaning_vi, hanviet
│   │                        (lessons: 3;5 · beyond: 1 = từ vượt cấp *)
│   ├── grammar.csv          80 điểm ngữ pháp (explain_en, example_en, kèm _vi)
│   ├── sentences.csv        câu luyện: zh_chunks chia cụm bằng "/", en, vi
│   ├── readings.csv         bài đọc + bản dịch (title_en, text_en)
│   ├── reading_questions.csv câu hỏi (answer = A/B/C/D)
│   ├── writing_prompts.csv  đề viết: prompt_en, prompt_vi (words cách nhau bằng ;)
│   └── lectures/            bài giảng từng bài (lesson01.json …)
├── template/                ← GIAO DIỆN
│   ├── index.html           trình nạp: luôn lấy phiên bản mới nhất
│   ├── style.css            giao diện 千里江山图 + thuỷ mặc
│   ├── img/                 đồ hoạ SVG: núi nhiều lớp, sông, mây, nét bút
│   └── js/
│       ├── core/            00-utils · 01-state · 02-srs · 03-shell · 04-prompts · 05-fx · 99-main
│       └── views/           home · lecture · book · flashcard · quiz · writing · reading · grammar · mistakes · settings
└── docs/                    website đã sinh (đừng sửa tay)
```

`R/build.R` nối các tệp trong `template/js` theo thứ tự `JS_ORDER` thành `docs/assets/app.js`. Thêm màn hình mới = thêm tệp vào `views/`, đăng ký `VIEWS.<tên>`, thêm vào `ROUTES` (core/03-shell.js) và `JS_ORDER`.

## Bài giảng (học trọn một bài trên web)

Mục **Bài giảng** gom mỗi bài vào một trang: mục tiêu → 4 bài khoá (hội thoại/đoạn văn, nghe từng câu hoặc cả bài, bật bản dịch, chạm từ để xem nghĩa) → câu hỏi hiểu bài → từ vựng (ghi rõ xuất hiện ở bài khoá nào) → ngữ pháp (giải thích, lưu ý, ví dụ) → bài tập chấm tự động (điền từ, chọn đáp án, sắp xếp câu, dịch, viết ngắn) → mở rộng & ghi chú. Có mục lục bám theo và đánh dấu tiến độ từng phần.

- Nội dung nằm ở `data/lectures/lessonNN.json`, do Claude **tự soạn** theo chủ đề, từ vựng và ngữ pháp của giáo trình (không chép từ sách, nên đưa lên web công khai được).
- Thêm bài mới: nhờ Claude soạn tệp `lessonNN.json` theo cùng cấu trúc, chép vào `data/lectures/`, chạy `source("run.R")`.

## Giáo trình (xem sách theo từng bài)

Mục **Giáo trình** hiển thị đúng các trang sách 新HSK教程4 của từng bài, kèm từ vựng bài đó, ô ghi bài làm (nhờ Claude chấm) và lối tắt sang flashcard/ngữ pháp/bài đọc của bài.

- Sách **không** nằm trong dự án hay trên GitHub. Lần đầu mở mục này trên mỗi thiết bị, bạn chọn tệp PDF quyển 上 và 下; tệp được lưu trong trình duyệt của thiết bị đó (IndexedDB). Xoá trong **Cài đặt → Xoá sách PDF đã lưu**.
- Trang của mỗi bài khai báo ở `data/lessons.csv` (cột `pdf` = A/B, `page_from`, `page_to`, theo số trang của tệp PDF).
- Trình đọc PDF: pdf.js (Mozilla, giấy phép Apache-2.0) trong `template/vendor/pdfjs`.

## Ngôn ngữ

Mặc định học **Trung – Anh**. Nút **Nghĩa: EN** trên thanh trên cùng (hoặc Cài đặt) chuyển giữa English, English + Tiếng Việt và Tiếng Việt. Cột `_en` là bắt buộc, cột `_vi` là tuỳ chọn.

## Tiến độ học

Lưu trong trình duyệt của từng thiết bị. Dùng **Cài đặt → Xuất / Nhập tiến độ** để sao lưu hoặc chuyển giữa máy tính và điện thoại.
