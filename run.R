# =============================================================
#  run.R — LỆNH DUY NHẤT CỦA DỰ ÁN
#
#  RStudio (đã mở hsk-review.Rproj):   source("run.R")
#  Terminal (trong thư mục dự án):     Rscript run.R
#  Kèm ghi chú cho lần cập nhật:       Rscript run.R "Thêm từ bài 12"
#
#  Lần đầu: mở GitHub lấy token → tạo kho → bật GitHub Pages.
#  Các lần sau: kiểm tra dữ liệu → build → đẩy lên → chờ Pages xong.
#  Sau khi thấy "XONG", chỉ cần F5 lại trang web.
#
#  Tuỳ chọn:  --build   chỉ build vào docs/ để xem thử, không đẩy lên
#             --token   nhập lại token GitHub (khi hết hạn / đổi tài khoản)
#             --repo=TEN  đặt tên kho khác (chỉ dùng ở lần đầu)
# =============================================================
local({
  args <- commandArgs(trailingOnly = TRUE)
  if (exists("RUN_ARGS", envir = globalenv())) {          # tuỳ chọn khi chạy trong RStudio
    args <- get("RUN_ARGS", envir = globalenv()); rm("RUN_ARGS", envir = globalenv())
  }
  file_arg <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE))
  root <- if (length(file_arg)) dirname(normalizePath(file_arg)) else getwd()
  if (!file.exists(file.path(root, "R", "build.R"))) stop("Hãy mở hsk-review.Rproj hoặc cd vào thư mục dự án trước.")

  env <- new.env()
  assign("ROOT", root, envir = env)
  for (f in c("utils.R", "config.R", "build.R", "github.R"))
    sys.source(file.path(root, "R", f), envir = env, keep.source = FALSE)

  with(env, {
    use_utf8()
    need_pkgs(c("jsonlite", "curl", "askpass"))
    flags   <- args[startsWith(args, "--")]
    message <- args[!startsWith(args, "--")][1]
    if (is.na(message)) message <- paste("Cập nhật nội dung", format(Sys.time(), "%d/%m/%Y %H:%M"))
    cfg <- read_config()

    if ("--build" %in% flags) {
      build_site(if (!is.null(cfg$owner)) site_url(cfg$owner, cfg$repo))
      ok("Mở docs/index.html để xem thử trên máy.")
    } else {
      # 1. Token
      token <- if ("--token" %in% flags) NULL else get_token()
      user  <- if (!is.null(token)) check_token(token)
      if (is.null(user)) { user <- obtain_token(); token <- get_token() }

      # 2. Kho + git
      repo_flag <- sub("^--repo=", "", flags[startsWith(flags, "--repo=")])
      repo <- if (length(repo_flag)) repo_flag else cfg$repo %||% HSK_REPO_DEFAULT
      first_time <- is.null(cfg$owner)
      ensure_repo(user$login, repo)
      ensure_git(user, repo)
      url <- site_url(user$login, repo)
      write_config(list(owner = user$login, repo = repo, site = url))

      # 3. Build + đẩy + Pages
      build_site(url)
      sha <- commit_and_push(message, token)
      ensure_pages(user$login, repo)
      done <- wait_for_pages(user$login, repo, sha)

      cat("\n════════════════════════════════════════\n")
      ok(if (done) "XONG! Website đã cập nhật." else "Đã đẩy lên, GitHub đang hoàn tất.")
      cat("  ", url, "\n", "  Nhấn F5 trên trang để thấy nội dung mới.\n", sep = "")
      cat("════════════════════════════════════════\n")
      if (first_time) utils::browseURL(url)
    }
  })
})
