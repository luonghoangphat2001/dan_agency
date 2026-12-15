---
name: dan-admin-order
description: Quản trị đơn hàng và sản xuất dành cho Manager.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Admin Order — Quản Trị Đơn Hàng


Skill cung cấp flow xử lý đơn hàng từ lúc nhận đơn đến lúc chuyển sản xuất.

---

## Quyết Định Nhanh

```
Admin Order?
  ├─ Lọc & Tìm kiếm đơn hàng             → Manager/Order
  ├─ Đổi trạng thái đơn hàng             → Pending -> Making -> Shipping
  └─ Hoàn tiền (Refund)                  → Manager/Transaction
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Manager
  ├── Order/                  → Danh sách và chi tiết đơn
  ├── Making/                 → Quản lý trạng thái sản xuất
  └── Transaction/            → Lịch sử tài chính & Refund
```

---

## Conventions Chung

- Phân quyền nghiêm ngặt theo Admin Session.
- Mọi thay đổi trạng thái phải trigger webhook hoặc cập nhật logs nội bộ.
