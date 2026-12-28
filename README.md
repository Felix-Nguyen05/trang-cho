# Trang chờ

Trang tĩnh luôn mở được, dùng để bật máy ảo khi máy đang nghỉ rồi chuyển sang trang điều khiển của máy đó.

- `index.html`, `trang.js`, `trang.css`: trang chờ. Trang không biết địa chỉ máy nếu thiếu phần sau dấu # của đường link.
- `khoa-nut.txt`: địa chỉ máy và khóa bấm nút, đã mã hóa bằng phần sau dấu # đó.
- `.github/workflows/bat-may-ao.yml`: gửi lệnh bật. Khóa API nằm trong Settings > Secrets and variables > Actions, tên `KHOA_CHINH` và `KHOA_DU_PHONG`.
