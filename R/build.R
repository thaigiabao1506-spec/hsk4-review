# =============================================================
#  R/build.R — đọc dữ liệu CSV, kiểm tra lỗi, sinh website vào docs/
# =============================================================

#' Thứ tự nối các tệp JS (core trước, views sau, main cuối cùng)
JS_ORDER <- c(
  "core/00-utils.js", "core/01-state.js", "core/02-srs.js", "core/03-shell.js", "core/04-prompts.js", "core/05-fx.js",
  "views/home.js", "views/flashcard.js", "views/quiz.js", "views/writing.js",
  "views/reading.js", "views/lecture.js", "views/grammar.js", "views/mistakes.js", "views/settings.js", "views/book.js",
  "core/99-main.js"
)

read_csv_utf8 <- function(name) {
  f <- p("data", name)
  if (!file.exists(f)) die("Không tìm thấy data/", name)
  df <- utils::read.csv(f, encoding = "UTF-8", fileEncoding = "UTF-8", stringsAsFactors = FALSE,
                        check.names = FALSE, na.strings = character(0))
  df[] <- lapply(df, function(x) if (is.character(x)) trimws(x) else x)
  df
}
# I(): giữ dạng mảng trong JSON kể cả khi chỉ có 1 phần tử (lessons = [3])
split_int <- function(x) lapply(strsplit(as.character(x), "[;,，]"), function(v) I(as.integer(trimws(v))))
split_chr <- function(x) lapply(strsplit(as.character(x), ";"), function(v) I(trimws(v[nzchar(trimws(v))])))

#' Đọc toàn bộ dữ liệu trong data/
read_data <- function() {
  list(
    lessons   = read_csv_utf8("lessons.csv"),
    vocab     = read_csv_utf8("vocab.csv"),
    grammar   = read_csv_utf8("grammar.csv"),
    sentences = read_csv_utf8("sentences.csv"),
    readings  = read_csv_utf8("readings.csv"),
    questions = read_csv_utf8("reading_questions.csv"),
    writing   = read_csv_utf8("writing_prompts.csv"),
    # tuỳ chọn: trang bắt đầu của từng phần trong sách gốc (mục Sách gốc)
    sections  = if (file.exists(p("data", "book_sections.csv"))) read_csv_utf8("book_sections.csv") else data.frame()
  )
}

#' Kiểm tra dữ liệu; dừng với danh sách lỗi tiếng Việt nếu có
validate_data <- function(d) {
  errs <- character(0)
  add  <- function(...) errs <<- c(errs, paste0(...))
  # cột bắt buộc (nghĩa tiếng Anh là chính); cột *_vi là tuỳ chọn
  schema <- list(
    lessons   = c("lesson","book","title_zh","title_en","topic_en"),
    vocab     = c("id","hanzi","pinyin","lessons","beyond","meaning_en"),
    grammar   = c("lesson","no","pattern","explain_en","example_zh","example_en"),
    sentences = c("id","lessons","zh_chunks","en"),
    readings  = c("id","lessons","title","text"),
    questions = c("reading_id","no","question","a","b","c","d","answer","explain"),
    writing   = c("id","lessons","type","prompt_zh","prompt_en","min_chars","words"))
  for (n in names(schema)) {
    miss <- setdiff(schema[[n]], names(d[[n]]))
    if (length(miss)) add(n, ": thiếu cột ", paste(miss, collapse = ", "))
  }
  if (length(errs)) die("Dữ liệu có lỗi:\n- ", paste(errs, collapse = "\n- "))

  valid <- d$lessons$lesson
  for (n in c("vocab","sentences","readings","writing")) {
    ls  <- split_int(d[[n]]$lessons)
    bad <- which(vapply(ls, function(v) anyNA(v) || !all(v %in% valid), logical(1)))
    if (length(bad)) add(n, ".csv: số bài không hợp lệ ở id ", paste(d[[n]]$id[bad], collapse = ", "))
    dup <- unique(d[[n]]$id[duplicated(d[[n]]$id)])
    if (length(dup)) add(n, ".csv: id bị trùng: ", paste(dup, collapse = ", "))
  }
  key <- paste(d$vocab$hanzi, d$vocab$pinyin, d$vocab$lessons)
  if (any(duplicated(key))) add("vocab.csv: từ nhập trùng: ", paste(d$vocab$hanzi[duplicated(key)], collapse = ", "))
  if (!all(toupper(d$questions$answer) %in% LETTERS[1:4])) add("reading_questions.csv: answer phải là A/B/C/D")
  orphan <- setdiff(d$questions$reading_id, d$readings$id)
  if (length(orphan)) add("reading_questions.csv: không có bài đọc ", paste(orphan, collapse = ", "))
  if (length(errs)) die("Dữ liệu có lỗi, hãy sửa rồi chạy lại:\n- ", paste(errs, collapse = "\n- "))
  invisible(TRUE)
}

#' Cột tuỳ chọn: thêm cột rỗng nếu thiếu để website không lỗi
OPTIONAL <- list(lessons = c("title_vi","topic_vi","pdf","page_from","page_to"), vocab = c("meaning_vi","hanviet"),
                 grammar = c("explain_vi","example_vi"), sentences = "vi",
                 readings = c("title_en","text_en"), writing = "prompt_vi")

#' Chuyển dữ liệu sang cấu trúc JSON cho website
shape_data <- function(d, meta) {
  for (n in names(OPTIONAL)) for (col in setdiff(OPTIONAL[[n]], names(d[[n]]))) d[[n]][[col]] <- ""
  d$vocab$lessons     <- split_int(d$vocab$lessons)
  d$vocab$beyond      <- as.integer(d$vocab$beyond) == 1L
  d$sentences$lessons <- split_int(d$sentences$lessons)
  d$readings$lessons  <- split_int(d$readings$lessons)
  d$writing$lessons   <- split_int(d$writing$lessons)
  d$writing$words     <- split_chr(d$writing$words)
  d$writing$min_chars <- as.integer(d$writing$min_chars)
  q <- d$questions
  d$readings$questions <- lapply(d$readings$id, function(id) {
    x <- q[q$reading_id == id, ]; x <- x[order(x$no), ]
    lapply(seq_len(nrow(x)), function(i) list(
      q = x$question[i], options = c(x$a[i], x$b[i], x$c[i], x$d[i]),
      answer = toupper(x$answer[i]), explain = x$explain[i]))
  })
  list(meta = meta, lessons = d$lessons, vocab = d$vocab, grammar = d$grammar,
       sentences = d$sentences, readings = d$readings, writing = d$writing, bookSections = d$sections)
}

write_utf8 <- function(text, file) { con <- file(file, "w", encoding = "UTF-8"); on.exit(close(con)); writeLines(text, con) }

#' Sinh website vào docs/
build_site <- function(repo_url = NULL) {
  d <- read_data()
  validate_data(d)
  version <- format(Sys.time(), "%Y%m%d%H%M%S")
  built   <- format(Sys.time(), "%d/%m/%Y %H:%M")
  meta    <- list(built = built, version = version, repo = repo_url %||% "")

  out <- p("docs", "assets"); dir.create(out, recursive = TRUE, showWarnings = FALSE)
  json <- jsonlite::toJSON(shape_data(d, meta), auto_unbox = TRUE, dataframe = "rows", na = "null")
  # bài giảng: mỗi bài một tệp data/lectures/lessonNN.json (giữ nguyên cấu trúc JSON)
  lect_files <- sort(list.files(p("data", "lectures"), "\\.json$", full.names = TRUE))
  lect_raw <- vapply(lect_files, function(f) {
    txt <- paste(readLines(f, encoding = "UTF-8", warn = FALSE), collapse = "\n")
    x <- tryCatch(jsonlite::fromJSON(txt, simplifyVector = FALSE), error = function(e) die("Lỗi JSON trong ", basename(f), ": ", conditionMessage(e)))
    if (is.null(x$lesson) || !(x$lesson %in% d$lessons$lesson)) die(basename(f), ": thiếu hoặc sai số bài (\"lesson\")")
    for (k in c("objectives", "texts", "exercises")) if (is.null(x[[k]])) die(basename(f), ": thiếu mục \"", k, "\"")
    txt
  }, character(1))
  write_utf8(c(paste0("window.HSK_DATA = ", json, ";"),
               paste0("window.HSK_DATA.lectures = [", paste(lect_raw, collapse = ",\n"), "];")),
             file.path(out, "data.js"))

  js_files <- p("template", "js", JS_ORDER)
  miss <- js_files[!file.exists(js_files)]
  if (length(miss)) die("Thiếu tệp JS: ", paste(miss, collapse = ", "))
  js <- unlist(lapply(js_files, readLines, encoding = "UTF-8", warn = FALSE))
  write_utf8(c("/* HSK4 Ôn luyện — tệp sinh tự động từ template/js bởi R/build.R. Đừng sửa trực tiếp. */",
               "(function () {", "'use strict';", js, "})();"), file.path(out, "app.js"))
  file.copy(p("template", "style.css"), file.path(out, "style.css"), overwrite = TRUE)
  # đồ hoạ SVG (núi, mây, nét bút) → docs/assets/img
  dir.create(file.path(out, "img"), showWarnings = FALSE)
  imgs <- list.files(p("template", "img"), full.names = TRUE)
  file.copy(imgs, file.path(out, "img"), overwrite = TRUE)
  # thư viện đọc PDF (pdf.js, giấy phép Apache-2.0) cho mục Giáo trình
  file.copy(p("template", "vendor"), out, recursive = TRUE, overwrite = TRUE)

  html <- readLines(p("template", "index.html"), encoding = "UTF-8", warn = FALSE)
  write_utf8(gsub("{{VERSION}}", version, html, fixed = TRUE), p("docs", "index.html"))
  jsonlite::write_json(list(version = version, built = built), file.path(out, "version.json"), auto_unbox = TRUE)
  file.create(p("docs", ".nojekyll"))

  per <- table(unlist(lapply(strsplit(d$vocab$lessons, "[;,]"), as.integer)))
  ok("Đã build website (phiên bản ", version, ")")
  say(sprintf("%d bài · %d từ · %d ngữ pháp · %d câu · %d bài đọc · %d đề viết · %d bài giảng",
              nrow(d$lessons), nrow(d$vocab), nrow(d$grammar), nrow(d$sentences), nrow(d$readings), nrow(d$writing), length(lect_files)))
  say("Số từ mỗi bài: ", paste(names(per), per, sep = ":", collapse = " "))
  invisible(version)
}

`%||%` <- function(a, b) if (is.null(a) || !length(a) || identical(a, "")) b else a
