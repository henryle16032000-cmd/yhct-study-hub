/**
 * CẤU HÌNH CÁ NHÂN — SỔ TAY HỌC TẬP YHCT (PRIVATE)
 * Bạn có thể chỉnh trực tiếp tại đây trước khi đẩy lên GitHub,
 * hoặc cấu hình ngay trên giao diện web (nút "Cài đặt & Đồng bộ").
 */
window.YHCT_CONFIG = {
  // Dán URL Web App của Google Apps Script vào đây (nếu dùng đồng bộ Google Sheets)
  // Ví dụ: 'https://script.google.com/macros/s/AKfycbx.../exec'
  APPS_SCRIPT_URL: '',

  // Mã bảo mật khớp với biến API_SECRET trong file apps-script/Code.gs
  API_SECRET: 'yhct-private-2026',

  // Đặt mã PIN khóa màn hình học cá nhân (để chuỗi rỗng '' nếu không muốn hỏi PIN khi mở web)
  // Ví dụ: '2026'
  PRIVATE_PIN: '',

  // Thời gian trễ (ms) trước khi tự động đồng bộ lên Google Sheets sau khi thao tác
  AUTO_SYNC_DEBOUNCE_MS: 2500
};
