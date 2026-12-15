---
name: dan-checkout
description: Quản lý quá trình thanh toán, đặt cọc (Deposit) và tích hợp cổng INIpay.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Checkout — Thanh Toán & Đặt Hàng


Skill xử lý giao dịch tài chính và tạo đơn hàng chính thức.

---

## Quyết Định Nhanh

```
Checkout Flow?
  ├─ Pre-payment validation              → Kiểm tra lại stock và price
  ├─ Payment Gateway Integration         → INIpay
  ├─ Deposit / Reserve                   → DepositManager
  └─ Post-payment                        → Trigger SMS & Hóa đơn
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Onp/Order
  ├── OrderController         → Logic tạo đơn
/app/Libraries
  ├── Inipay/                 → Tích hợp SDK INIpay
  ├── DepositManager.php      → Xử lý tiền cọc / ví
  └── SystemLogManager.php    → Log giao dịch
```

---

## Conventions Chung

### Database Transactions
- Mọi logic insert đơn hàng và trừ tiền phải được bọc trong `DB::transaction()`.
- Ghi nhận trạng thái thanh toán (Thành công/Thất bại) vào DB qua `SystemLogManager`.
