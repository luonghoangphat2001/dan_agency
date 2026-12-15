---
name: dan-delivery
description: Tích hợp vận chuyển và API Goodsflow.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Delivery — Vận Chuyển Goodsflow


Skill tương tác với đơn vị vận chuyển bên thứ 3 và theo dõi vận đơn.

---

## Quyết Định Nhanh

```
Logistics?
  ├─ Khởi tạo mã vận đơn (Tracking)      → Gửi API lên Goodsflow
  ├─ Chuẩn hóa Địa chỉ (Address)         → Định dạng theo chuẩn Korea Post
  └─ Cập nhật trạng thái tự động         → Cronjob / Webhook
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Manager/Delivery/
  └── DeliveryController      → Quản lý danh sách gửi hàng
/app/Libraries
  └── GoodsflowService.php    → API Wrapper
```

---

## Conventions Chung

- Phải chuẩn hóa `address` (Zipcode, Basic, Detail) trước khi submit payload.
- Sync trạng thái vận chuyển không được block UI của Manager (chạy qua Background Job hoặc Cron).
