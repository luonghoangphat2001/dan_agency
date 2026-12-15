---
name: dan-user-role
description: Quản lý phân quyền người dùng (RBAC), kiểm tra quyền truy cập route/action, và xử lý lỗi authorization trong DAN & Manager.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN User Role — Authorization & RBAC


Skill điều hướng cho các task liên quan phân quyền người dùng và kiểm soát truy cập.

---

## Quyết Định Nhanh

```
Role/Permission issue?
  ├─ User vào được trang không đúng quyền      → Kiểm tra route + middleware
  ├─ API vẫn chạy dù UI đã ẩn nút              → Bổ sung server-side authorization
  ├─ Sai hành vi deny (403/redirect)           → Chuẩn hóa response theo module
  └─ User xem/sửa dữ liệu user khác            → Kiểm tra ownership (cust_seq/com_seq)
```

---

## Luồng Xử Lý Chuẩn

1. Xác định yêu cầu quyền:
- Role nào được phép truy cập URL/action?
- Khi bị từ chối thì trả về gì (`403`, redirect, message)?

2. Tìm entry point:
- Route + middleware: `rg -n "Route::|middleware" routes`
- Từ route đi tới controller/service tương ứng.

3. Tìm kiểm tra quyền hiện tại:
- `rg -n "authorize|can\\(|Gate|policy|auth\\(|member_gb|auth_yn|out_yn" app`

4. Kiểm tra phạm vi dữ liệu:
- Bắt buộc check ownership/scope theo `cust_seq`, `com_seq`, `user_id`.
- Không cho phép truy cập chéo account hoặc chéo organization.

5. Chuẩn hóa enforcement:
- Chặn thô ở middleware (module-level).
- Chặn chi tiết ở policy/service (resource-level).
- Mặc định deny nếu trạng thái role không rõ.

6. Verify lại:
- Guest bị chặn ở route protected.
- Role hợp lệ đi qua.
- Role không hợp lệ bị từ chối đúng chuẩn.

---

## Tổng Quan Điểm Chạm DAN

```
routes/onp.php (Customer Frontend)
  ├── Auth / MyPage / Order controllers
  └── Kiểm tra session user + scope dữ liệu cá nhân

routes/web.php (Manager Backend)
  ├── Manager controllers
  └── Kiểm tra quyền quản trị + phạm vi tổ chức
```

---

## Conventions Chung

### Authorization
- Authenticate trước, authorize sau.
- Không tin UI check là đủ; luôn enforce ở backend.
- Tránh copy-paste điều kiện quyền rải rác ở nhiều controller.

### DAN Member State
- Các cờ như `auth_yn`, `out_yn`, `member_gb` có thể ảnh hưởng quyền thực tế.
- Flow B2B cần đồng thời kiểm tra role và company scope (`com_seq`).

### Deny Behavior
- Dùng một chuẩn deny trong cùng module (DAN hoặc Manager).
- Nếu module đã có pattern sẵn, bám pattern hiện tại để tránh regression.
