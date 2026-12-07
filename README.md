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
│   ├── lessons.csv          20 bài: tên, chủ đề
│   ├── vocab.csv            từ vựng (lessons: 3;5 · beyond: 1 = từ vượt cấp *)
│   ├── grammar.csv          80 điểm ngữ pháp
│   ├── sentences.csv        câu luyện (zh_chunks chia cụm bằng "/")
│   ├── readings.csv         bài đọc
│   ├── reading_questions.csv câu hỏi (answer = A/B/C/D)
│   └── writing_prompts.csv  đề viết (words cách nhau bằng ;)
├── template/                ← GIAO DIỆN
│   ├── index.html           trình nạp: luôn lấy phiên bản mới nhất
│   ├── style.css
│   └── js/
│       ├── core/            00-utils · 01-state · 02-srs · 03-shell · 04-prompts · 99-main
│       └── views/           home · flashcard · quiz · writing · reading · grammar · mistakes · settings
└── docs/                    website đã sinh (đừng sửa tay)
```

`R/build.R` nối các tệp trong `template/js` theo thứ tự `JS_ORDER` thành `docs/assets/app.js`. Thêm màn hình mới = thêm tệp vào `views/`, đăng ký `VIEWS.<tên>`, thêm vào `ROUTES` (core/03-shell.js) và `JS_ORDER`.

## Tiến độ học

Lưu trong trình duyệt của từng thiết bị. Dùng **Cài đặt → Xuất / Nhập tiến độ** để sao lưu hoặc chuyển giữa máy tính và điện thoại.
