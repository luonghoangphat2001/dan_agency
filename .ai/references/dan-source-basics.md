---
name: dan-source-basics
description: Tài liệu nền tảng cho AI mới vào DAN repo. Đọc file này trước để hiểu cấu trúc source, môi trường local/prod, Git, login, database, và phân quyền rồi mới đi vào từng reference chi tiết.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Source Basics

Đây là file nên đọc đầu tiên khi mới vào repo `dan-ad-web`.

Mục tiêu của file này:
- Hiểu dự án đang chạy cái gì.
- Biết đọc source theo đường nào.
- Biết local/prod đang trỏ vào đâu.
- Biết login nào thuộc user, login nào thuộc admin.
- Biết quyền nào là quyền dữ liệu, quyền nào là quyền chức năng.
- Sau đó mới nhảy sang reference chuyên sâu.

---

## 1) Bức Tranh Tổng Quan

DAN repo này là một Laravel application phục vụ ít nhất 2 luồng lớn:

- DAN member/customer portal.
- Manager/admin portal.

Các điểm vào source thường là:

- `routes/onp.php`
- `routes/web.php`
- `app/Http/Controllers/Onp/`
- `app/Http/Controllers/Manager/`
- `app/Models/Onp/`
- `app/Models/Manager/`
- `resources/onp/views/`
- `resources/views/`
- `database/`
- `config/`

Nếu chưa biết đi đâu trước, luôn bắt đầu từ route rồi mới trace xuống controller, model, view, và query.

---

## 2) Cách Đọc Source

Luồng đọc chuẩn nên là:

1. Xác định URL / action / menu đang nói tới.
2. Tìm route tương ứng trong `routes/onp.php` hoặc `routes/web.php`.
3. Mở controller được route gọi tới.
4. Tìm model, helper, service, query builder, hoặc raw SQL mà controller dùng.
5. Kiểm tra view nếu là màn hình UI.
6. Kiểm tra session, middleware, policy, hoặc điều kiện quyền.
7. Chỉ sau đó mới kết luận business rule.

Không nên đọc ngẫu nhiên từ giữa codebase.

---

## 3) Local Environment

Từ file `.env` và `docker-compose.yml` hiện tại:

- `APP_ENV=local`
- `APP_URL=http://localhost:8001/`
- `DB_CONNECTION=mysql`
- `DB_HOST=mysql`
- `DB_PORT=3306`
- `DB_DATABASE=onprinting`
- `DB_USERNAME=root`
- `DB_PASSWORD=root`

`docker-compose.yml` chạy MySQL 5.7 trong container `mysql`, map cổng `3307:3306`.

Kết luận thực tế:
- Local dev đang dùng Docker MySQL.
- Khi debug local thì ưu tiên dữ liệu trong database container này.

---

## 4) Production / RDS Notes

Trong `.env` có block cấu hình production cũ hoặc RDS migration.

Điểm cần nhớ:
- DB prod/staging không nên giả định giống local.
- Repo có comment các host RDS và database `onp`.
- Nếu cần xác nhận dữ liệu prod, luôn dùng read-only check và ghi rõ là prod-style verification.

Không nên copy thẳng thông tin nhạy cảm vào code mới.

---

## 5) Login Flow

### User / DAN login

Luồng user login đi qua:

- `routes/onp.php`
- `App\Http\Controllers\Onp\AuthController`
- `App\Models\Onp\Auth`

Điểm quan trọng:
- User login đọc từ bảng `wt_member`.
- Session user được lưu vào `_USER`.
- Các trạng thái như `auth_yn`, `out_yn`, `manager_gb`, `margin_yn`, `member_gb`, `com_seq`, `cust_seq` có thể ảnh hưởng quyền và UI.
- `wt_member_manager` dùng để xác định member nào là manager của công ty nào.

### Admin / Manager login

Luồng admin login đi qua:

- `routes/web.php`
- `App\Http\Controllers\Manager\AuthController`
- `App\Models\Manager\System\Admin`

Điểm quan trọng:
- Admin login đọc từ bảng `wt_admin`.
- Password được kiểm bằng hash, không phải plain text.
- Session admin được lưu vào `_ADMIN`.
- `use_yn='Y'` là điều kiện active cơ bản.

### Lưu ý thực tế

- Không có một tài khoản admin cố định hardcode trong source.
- Muốn biết tài khoản nào đang dùng, phải đọc DB row thực tế.
- Nếu cần tìm account mẫu, truy ngược từ `wt_admin` hoặc `wt_member`.

---

## 6) Phân Quyền Và Scope

Phân quyền trong DAN thường không chỉ là "có đăng nhập hay không".

Các lớp thường gặp:

- `auth_yn`: đã xác thực hay chưa.
- `out_yn`: còn active hay đã nghỉ.
- `member_gb`: loại member.
- `com_seq`: công ty / organization scope.
- `cust_seq`: user scope.
- `manager_gb`: vai trò quản lý trong công ty.
- `margin_yn`: quyền liên quan giá / margin.
- `use_auth`: nhóm quyền admin trong manager portal.

Nguyên tắc đọc:
- UI ẩn nút chưa chắc đã đủ.
- Phải kiểm server-side route, controller, và query scope.
- Dữ liệu công ty, member, và admin không nên bị lẫn với nhau.

---

## 7) Nên Chơi Với Skill Nào Sau Đây

Khi đã hiểu file nền này, chọn reference chi tiết theo nhiệm vụ:

- Login / signup / session: `dan-auth.md`
- Role / permission / RBAC: `dan-user-role.md`
- B2B / organization / member management: `dan-b2b-skill-test.md`
- Franchise / affiliate scope: `dan-franchise.md`
- Product / template / pricing: `dan-product.md`
- Cart / design upload: `dan-cart.md`
- Checkout / payment: `dan-checkout.md`
- Prepayment / 선입금 / 충전하기: `dan-prepayment.md`
- Admin order: `dan-admin-order.md`
- Delivery: `dan-delivery.md`
- Notification: `dan-notification.md`
- Report / export: `dan-report.md`
- Coding style / reuse / no guess: `dan-coding-principles.md`

---

## 8) Rule Of Thumb

Khi mới vào một task:

- Đừng nhảy thẳng vào sửa code.
- Đọc route trước.
- Xác nhận bảng dữ liệu trước.
- Xác nhận session / quyền trước.
- Xác nhận local hay prod trước.
- Sau đó mới đi sâu vào skill chuyên biệt.

