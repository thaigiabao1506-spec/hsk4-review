# =============================================================
#  R/config.R — đường dẫn dự án, cấu hình kho GitHub, token
#  • Cấu hình (tên GitHub, tên kho) lưu ở .hsk/config.json
#    (đã nằm trong .gitignore, không bị đẩy lên GitHub).
#  • Token lưu ở ~/.Renviron trên máy bạn (biến HSK_GITHUB_TOKEN),
#    KHÔNG BAO GIỜ nằm trong thư mục dự án: website là công khai,
#    token lọt lên GitHub sẽ bị người khác dùng và GitHub tự thu hồi.
# =============================================================

HSK_REPO_DEFAULT <- "hsk4-review"
TOKEN_VAR        <- "HSK_GITHUB_TOKEN"

#' Đường dẫn tương đối từ gốc dự án
p <- function(...) file.path(ROOT, ...)

#' Đọc / ghi cấu hình
config_path <- function() p(".hsk", "config.json")
read_config <- function() {
  f <- config_path()
  if (file.exists(f)) jsonlite::fromJSON(f) else list()
}
write_config <- function(cfg) {
  dir.create(dirname(config_path()), showWarnings = FALSE)
  jsonlite::write_json(cfg, config_path(), auto_unbox = TRUE, pretty = TRUE)
}

#' Token GitHub: đọc từ biến môi trường / ~/.Renviron
get_token <- function() {
  if (file.exists(path.expand("~/.Renviron"))) readRenviron("~/.Renviron")
  t <- Sys.getenv(TOKEN_VAR)
  if (nzchar(t)) t else NULL
}

#' Lưu token vào ~/.Renviron (ghi đè dòng cũ nếu có)
save_token <- function(token) {
  f <- path.expand("~/.Renviron")
  lines <- if (file.exists(f)) readLines(f, warn = FALSE) else character(0)
  lines <- c(lines[!startsWith(lines, paste0(TOKEN_VAR, "="))], paste0(TOKEN_VAR, "=", token))
  writeLines(lines, f)
  Sys.chmod(f, "600")
  do.call(Sys.setenv, setNames(list(token), TOKEN_VAR))
  ok("Đã lưu token vào ", f, " (chỉ máy bạn đọc được).")
}
