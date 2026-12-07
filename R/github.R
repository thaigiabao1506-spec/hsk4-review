# =============================================================
#  R/github.R — kết nối GitHub: token, tạo kho, đẩy code, bật Pages
# =============================================================

API       <- "https://api.github.com"
TOKEN_URL <- paste0("https://github.com/settings/tokens/new",
                    "?scopes=repo&description=HSK4%20Review%20(R%20publish)")

#' Gọi GitHub REST API. Trả về list(status, data, headers)
gh <- function(method, path, body = NULL, token = get_token()) {
  h <- curl::new_handle()
  curl::handle_setopt(h, customrequest = method)
  curl::handle_setheaders(h,
    "Authorization" = paste("Bearer", token),
    "Accept" = "application/vnd.github+json",
    "X-GitHub-Api-Version" = "2022-11-28",
    "User-Agent" = "hsk4-review-R",
    "Content-Type" = "application/json")
  if (!is.null(body)) curl::handle_setopt(h, postfields = as.character(jsonlite::toJSON(body, auto_unbox = TRUE)))
  res <- tryCatch(curl::curl_fetch_memory(paste0(API, path), handle = h),
                  error = function(e) die("Không kết nối được GitHub: ", conditionMessage(e)))
  txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
  list(status = res$status_code,
       data = if (nzchar(txt)) tryCatch(jsonlite::fromJSON(txt, simplifyVector = FALSE), error = function(e) txt) else NULL,
       headers = curl::parse_headers_list(res$headers))
}

#' Kiểm tra token; trả về thông tin tài khoản hoặc NULL
check_token <- function(token) {
  r <- gh("GET", "/user", token = token)
  if (r$status != 200) return(NULL)
  scopes <- r$headers[["x-oauth-scopes"]]
  if (!is.null(scopes) && !grepl("\\brepo\\b", scopes)) {
    warn("Token thiếu quyền 'repo'. Hãy tạo token mới và tích ô repo.")
    return(NULL)
  }
  r$data
}

#' Mở trang tạo token (đã chọn sẵn quyền repo), nhận token người dùng dán vào
obtain_token <- function() {
  cat("\n──────── KẾT NỐI GITHUB (chỉ làm 1 lần) ────────\n",
      "1. Trình duyệt sẽ mở trang tạo token. Nếu chưa đăng nhập, hãy đăng nhập GitHub.\n",
      "2. Quyền 'repo' và tên token đã được điền sẵn.\n",
      "3. Mục Expiration: chọn 'No expiration' (hoặc 1 năm) để khỏi phải làm lại.\n",
      "4. Kéo xuống cuối bấm 'Generate token', rồi bấm biểu tượng sao chép (token bắt đầu bằng ghp_).\n",
      "5. Quay lại đây và dán token.\n",
      "────────────────────────────────────────────────\n", sep = "")
  utils::browseURL(TOKEN_URL)
  for (i in 1:3) {
    token <- trimws(ask_secret("Dán token GitHub rồi Enter: "))
    if (!nzchar(token)) next
    user <- check_token(token)
    if (!is.null(user)) { save_token(token); ok("Đã kết nối tài khoản GitHub: ", user$login); return(user) }
    warn("Token không hợp lệ hoặc thiếu quyền. Thử lại (", i, "/3).")
  }
  die("Không nhận được token hợp lệ. Chạy lại lệnh khi sẵn sàng.")
}

#' Tạo kho công khai nếu chưa có
ensure_repo <- function(owner, repo) {
  r <- gh("GET", sprintf("/repos/%s/%s", owner, repo))
  if (r$status == 200) { say("Kho đã có: github.com/", owner, "/", repo); return(invisible(r$data)) }
  say("Đang tạo kho github.com/", owner, "/", repo, " ...")
  r <- gh("POST", "/user/repos", list(name = repo, private = FALSE, auto_init = FALSE,
          description = "Website ôn luyện HSK4 (新HSK教程4) — build bằng R"))
  if (r$status != 201) die("Không tạo được kho (", r$status, "): ", r$data$message %||% "")
  ok("Đã tạo kho."); invisible(r$data)
}

#' Bật GitHub Pages (nhánh main, thư mục /docs)
ensure_pages <- function(owner, repo) {
  path <- sprintf("/repos/%s/%s/pages", owner, repo)
  src  <- list(source = list(branch = "main", path = "/docs"))
  r <- gh("GET", path)
  if (r$status == 200) return(invisible(r$data$html_url))
  r <- gh("POST", path, src)
  if (!r$status %in% c(201, 409)) die("Không bật được GitHub Pages (", r$status, "): ", r$data$message %||% "")
  ok("Đã bật GitHub Pages (main /docs).")
  url <- site_url(owner, repo)
  gh("PATCH", sprintf("/repos/%s/%s", owner, repo), list(homepage = url))
  invisible(url)
}

site_url <- function(owner, repo) sprintf("https://%s.github.io/%s/", tolower(owner), repo)

#' Chuẩn bị git cục bộ: init, nhánh main, remote, danh tính commit
ensure_git <- function(user, repo) {
  if (!nzchar(Sys.which("git")))
    die("Chưa có git. Trên Mac mở Terminal gõ:  xcode-select --install  rồi chạy lại.")
  if (!dir.exists(p(".git"))) { git(c("init", "-q")); ok("Đã khởi tạo git.") }
  git(c("checkout", "-q", "-B", "main"), quiet = TRUE)
  if (!length(git(c("config", "user.name"), quiet = TRUE)$out)) {
    git(c("config", "user.name", user$login), quiet = TRUE)
    git(c("config", "user.email", sprintf("%s+%s@users.noreply.github.com", user$id, user$login)), quiet = TRUE)
  }
  remote <- sprintf("https://github.com/%s/%s.git", user$login, repo)
  if (git(c("remote", "get-url", "origin"), quiet = TRUE)$status == 0) git(c("remote", "set-url", "origin", remote), quiet = TRUE)
  else git(c("remote", "add", "origin", remote), quiet = TRUE)
  invisible(remote)
}

#' Tham số git để xác thực bằng token mà không lưu token vào cấu hình git
auth_args <- function(token) {
  b64 <- gsub("[\r\n]", "", jsonlite::base64_enc(paste0("x-access-token:", token)))  # bỏ xuống dòng base64 chèn vào
  c("-c", "credential.helper=", "-c", paste0("http.https://github.com/.extraheader=AUTHORIZATION: basic ", b64))
}

#' Commit mọi thay đổi và đẩy lên GitHub. Trả về SHA của commit
commit_and_push <- function(message, token) {
  git(c("add", "-A"), quiet = TRUE)
  if (git(c("diff", "--cached", "--quiet"), quiet = TRUE)$status != 0) {
    git(c("commit", "-q", "-m", message), quiet = TRUE); ok("Đã commit: ", message)
  } else say("Không có thay đổi mới để commit.")
  a <- auth_args(token)
  r <- git(c("push", "-q", "-u", "origin", "main"), quiet = TRUE, extra = a)
  if (r$status != 0) {
    say("Đồng bộ với GitHub trước khi đẩy ...")
    git(c("pull", "-q", "--rebase", "-X", "theirs", "origin", "main"), quiet = TRUE, extra = a)
    r <- git(c("push", "-q", "-u", "origin", "main"), extra = a)
    if (r$status != 0) die("Không đẩy được lên GitHub. Xem thông báo phía trên.")
  }
  ok("Đã đẩy lên GitHub.")
  git(c("rev-parse", "HEAD"), quiet = TRUE)$out[1]
}

#' Đợi GitHub Pages build xong commit vừa đẩy (tối đa ~4 phút)
wait_for_pages <- function(owner, repo, sha, timeout = 240) {
  say("Đang chờ GitHub Pages cập nhật ")
  t0 <- Sys.time()
  repeat {
    r <- gh("GET", sprintf("/repos/%s/%s/pages/builds/latest", owner, repo))
    if (r$status == 200 && identical(r$data$commit, sha)) {
      if (identical(r$data$status, "built")) { cat("\n"); return(TRUE) }
      if (identical(r$data$status, "errored")) { cat("\n"); warn("GitHub Pages báo lỗi build: ", r$data$error$message %||% ""); return(FALSE) }
    }
    if (as.numeric(difftime(Sys.time(), t0, units = "secs")) > timeout) {
      cat("\n"); warn("GitHub còn đang xử lý. Đợi thêm 1–2 phút rồi F5."); return(FALSE)
    }
    cat("."); Sys.sleep(5)
  }
}
