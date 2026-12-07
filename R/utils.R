# =============================================================
#  R/utils.R — hàm tiện ích: thông báo, gói, chạy lệnh hệ thống
# =============================================================

#' In thông báo có ký hiệu đầu dòng
say  <- function(...) cat("• ", ..., "\n", sep = "")
ok   <- function(...) cat("✔ ", ..., "\n", sep = "")
warn <- function(...) cat("⚠ ", ..., "\n", sep = "")
die  <- function(...) stop(paste0(...), call. = FALSE)

#' Cài gói còn thiếu (chỉ lần đầu)
need_pkgs <- function(pkgs) {
  miss <- pkgs[!vapply(pkgs, requireNamespace, logical(1), quietly = TRUE)]
  if (length(miss)) {
    say("Đang cài gói R: ", paste(miss, collapse = ", "))
    install.packages(miss, repos = "https://cloud.r-project.org", quiet = TRUE)
  }
  invisible(lapply(pkgs, function(x) suppressPackageStartupMessages(library(x, character.only = TRUE))))
}

#' Bật UTF-8 để đọc/ghi chữ Hán, tiếng Việt đúng
use_utf8 <- function() {
  if (isTRUE(l10n_info()[["UTF-8"]])) return(invisible(TRUE))
  for (loc in c("en_US.UTF-8", "C.UTF-8", "English_United States.utf8"))
    if (nzchar(suppressWarnings(Sys.setlocale("LC_CTYPE", loc)))) return(invisible(TRUE))
  warn("Không bật được UTF-8, chữ Hán có thể bị lỗi.")
}

#' Chạy lệnh git trong thư mục dự án; trả về list(status, out)
git <- function(args, quiet = FALSE, extra = character(0)) {
  out <- suppressWarnings(system2("git", shQuote(c(extra, args)), stdout = TRUE, stderr = TRUE))
  st  <- attr(out, "status"); st <- if (is.null(st)) 0L else st
  if (!quiet && length(out)) cat(paste0("  ", out, collapse = "\n"), "\n")
  list(status = st, out = out)
}

#' Hỏi người dùng (chạy được cả trong RStudio lẫn Terminal)
ask <- function(prompt) {
  if (interactive()) return(readline(prompt))
  cat(prompt); readLines("stdin", n = 1)
}

#' Hỏi bí mật (không hiện ký tự khi dán)
ask_secret <- function(prompt) {
  if (requireNamespace("askpass", quietly = TRUE)) {
    v <- askpass::askpass(prompt)
    if (!is.null(v)) return(v)
  }
  ask(prompt)
}
