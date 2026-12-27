# Sổ Tay Học Tập YHCT (Private Study Hub — UMP)

Hệ thống hóa trọn bộ 3 giáo trình: **Lý luận cơ bản YHCT (2023)**, **Bệnh học YHCT (2024)** và **Chẩn đoán YHCT (YDS/UMP)**, tích hợp mô hình tra cứu trực quan, Flashcard lật thẻ chủ động, 16 ca lâm sàng UMP và đồng bộ tiến độ riêng tư qua **Google Apps Script + Google Sheets**.

## Cấu trúc thư mục
- `index.html` — Giao diện chính (đã thêm `noindex, nofollow`, gỡ `<api-shim>`, tích hợp PIN khóa màn hình).
- `robots.txt` — Chặn công cụ tìm kiếm lập chỉ mục.
- `css/style.css` — Giao diện Canopy tối ưu cho máy tính và điện thoại.
- `js/config.js` — Cấu hình URL Apps Script, `API_SECRET`, và `PRIVATE_PIN`.
- `js/storage.js` — Lưu trữ cục bộ (`localStorage`) + Đồng bộ 2 chiều Google Sheets + Xuất file `.txt`/`.json`.
- `js/app.js` — Toàn bộ logic tương tác.
- `data/*.js` — 5 file dữ liệu tách rời (chạy được cả khi mở trực tiếp file `index.html` offline không cần server).
- `apps-script/Code.gs` — Mã nguồn dán vào Google Apps Script để đồng bộ Google Sheets.
- `assets/images/` — Thư mục chứa ảnh lưỡi, dược liệu, huyệt vị (xem README bên trong từng thư mục).

## Chạy nhanh offline
Chỉ cần giải nén và bấm đúp mở file `index.html` bằng Chrome/Edge/Safari.

## Đưa lên GitHub Private + Vercel + Google Apps Script
1. Tạo 1 repository **Private** trên GitHub, tải toàn bộ nội dung thư mục này lên nhánh `main`.
2. Đăng nhập Vercel bằng GitHub -> **Add New Project** -> Chọn repo Private -> bấm **Deploy** (không cần lệnh build).
3. Tạo 1 Google Sheet trống -> **Tiện ích mở rộng -> Apps Script** -> dán toàn bộ nội dung `apps-script/Code.gs` -> điền `SPREADSHEET_ID` -> chạy hàm `setupSheets()` 1 lần -> **Triển khai -> Ứng dụng web** -> dán URL vào `js/config.js` hoặc mục **Cài đặt & Đồng bộ** trên web.
