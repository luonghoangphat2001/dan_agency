---
name: dan-cart
description: Quản lý giỏ hàng, xác thực template và upload thiết kế.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Cart — Quản Lý Giỏ Hàng


Skill xử lý thêm/sửa/xóa sản phẩm và tính toán giá động trong giỏ.

---

## Quyết Định Nhanh

```
Cart Flow?
  ├─ Add to Cart                         → Xác thực giá và options
  ├─ Upload Design File                  → Lưu qua NAS/S3 (FileService)
  └─ Update Quantity                     → Re-calculate price
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Onp/Cart
  ├── CartController         → Logic chính
/app/Models
  ├── Cart.php               → Model Database
/app/Libraries
  └── FileService.php        → Xử lý upload thiết kế
```

---

## Conventions Chung

### Pricing & Validation
- **Luôn** tính toán lại giá trị ở Backend trước khi insert DB, không tin tưởng giá từ Frontend.
- Tránh việc dump raw file `TemplateManager.php` khi xử lý option.
