---
name: dan-router
description: Router điều hướng đến đúng reference cho các chức năng của DAN & Manager. Dùng khi chưa biết cần đọc file reference nào, hoặc hỏi về tổng quan hệ thống.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Router - Reference Điều Hướng


Reference này chỉ dùng để chọn đúng file trong `.ai/references/`. Không coi các mục bên dưới là skill độc lập.

---

## Chọn Reference Theo Chức Năng

| Tôi muốn làm việc với... | Đọc reference |
|---|---|
| Đăng nhập, đăng ký, Social Login (Kakao/Naver) | `dan-auth.md` |
| Source basics, môi trường local/prod, Git, login/admin, database, phân quyền nền tảng | `dan-source-basics.md` |
| B2B Organization, member management, approval workflow, company discount/order visibility | `dan-b2b-skill-test.md` |
| Quản lý sản phẩm, pricing, template in ấn | `dan-product.md` |
| Giỏ hàng, tính giá động, upload file thiết kế | `dan-cart.md` |
| Thanh toán INIpay, điểm thưởng, Deposit | `dan-checkout.md` |
| 선입금 잔액, 충전하기, 선입금결제, prepayment charge/history | `dan-prepayment.md` |
| Quản lý đơn hàng Admin, đổi trạng thái | `dan-admin-order.md` |
| Giao hàng, tích hợp Goodsflow API | `dan-delivery.md` |
| Gửi SMS, Kakao Alimtalk, Hóa đơn điện tử Popbill | `dan-notification.md` |
| Thống kê doanh thu, Export Excel (Maatwebsite) | `dan-report.md` |
| Phân tích issue từ title/description/discussion, chưa implement | `dan-task-template-ai-analysis-only.md` |

---

## Quyết Định Nhanh

```
Customer Portal (DAN)?
  ├─ Authentication / Social Login       → dan-auth.md
  ├─ B2B Organization & Approval         → dan-b2b-skill-test.md
  ├─ Product Browsing & Template         → dan-product.md
  ├─ Cart Management                     → dan-cart.md
  ├─ Checkout & Payment (INIpay)         → dan-checkout.md
  └─ Prepayment Balance & Charging       → dan-prepayment.md

Admin Portal (Manager)?
  ├─ Order Management                    → dan-admin-order.md
  ├─ Product & Template Setup            → dan-product.md
  ├─ Delivery (Goodsflow)                → dan-delivery.md
  ├─ Notification (SMS/Kakao)            → dan-notification.md
  └─ Statistics & Excel Export           → dan-report.md
```

---

## Tổng Quan Kiến Trúc

```
routes/onp.php (Customer Frontend)
  ├── AuthController          → dan-auth
  ├── Mypage/OrganController  → dan-b2b-skill-test
  ├── ProductController       → dan-product
  ├── CartController          → dan-cart
  ├── OrderController         → dan-checkout
  └── OrderController         → dan-prepayment

routes/web.php (Admin Backend)
  ├── OrderController         → dan-admin-order
  ├── DeliveryController      → dan-delivery
  ├── SmsController           → dan-notification
  └── StatController          → dan-report
```

---

## Conventions Chung

### Backend (Laravel PHP)
- **Controller Naming:** `PascalCase` (e.g., `AuthController`)
- **Route Naming:** Thường được group theo domain (DAN hoặc Manager).
- **Service Integration:** Đặt trong `app/Libraries/` (ví dụ `Inipay/`, `TemplateManager.php`).
- **File Size Warning:** Tránh đọc toàn bộ file `TemplateManager.php` (~300KB) để tối ưu token.
- **Token Rule:** Sau khi chọn reference, quay lại code bằng `rg`; không đọc tiếp reference khác nếu chưa có dấu hiệu cross-module.

### Auto-load & Libraries
- Các Class helper / Library trong `app/Libraries/` thường được namespace và autoloading chuẩn PSR-4 qua `composer.json`.
