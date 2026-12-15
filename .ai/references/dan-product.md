---
name: dan-product
description: Quản trị sản phẩm, cấu hình giá, và template thiết kế in ấn.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Product — Quản Lý Sản Phẩm & Template


Skill xử lý catalog sản phẩm và render file template phức tạp.

---

## Quyết Định Nhanh

```
Product & Template?
  ├─ Tạo / Sửa Sản Phẩm                  → Manager/Product
  ├─ Hiển thị danh mục DAN               → Onp/Product
  └─ Render & Tính giá Template          → TemplateManager
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers
  ├── Onp/Product/            → View khách hàng
  ├── Manager/Product/        → View Admin
/app/Libraries
  └── TemplateManager.php     → Lõi tính toán (~300KB)
```

---

## Conventions Chung

### Xử lý Hình Ảnh
- Sử dụng `intervention/image` để tạo thumbnail.
- **TUYỆT ĐỐI KHÔNG** load toàn bộ file `TemplateManager.php` vào LLM vì vượt quá giới hạn context. Chỉ xem signature và class methods.
