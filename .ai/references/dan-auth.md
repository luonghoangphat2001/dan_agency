---
name: dan-auth
description: Quản lý đăng ký, đăng nhập thành viên và Social Login (Kakao, Naver, Zoho) cho hệ thống DAN.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Auth — Authentication & Members


Skill điều hướng quản lý luồng người dùng đăng nhập và xác thực.

---

## Quyết Định Nhanh

```
Authentication?
  ├─ Đăng nhập Email/Password            → Xử lý tại AuthController
  ├─ Social Login (Kakao, Naver)         → Xử lý qua Laravel Socialite
  └─ Quản lý Phiên (Session)             → Phân chia rạch ròi DAN và Manager
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers
  ├── Onp/AuthController.php      → Khách hàng
  ├── Onp/Login/*                 → Khách hàng
  ├── Onp/Join/*                  → Khách hàng
  └── Manager/AuthController.php  → Admin
```

---

## Conventions Chung

### Laravel Socialite
- Sử dụng provider từ `config/services.php`.
- Callback logic phải map external user ID với `Member` model.
- Không mix session của Admin (Manager) với User (DAN).
