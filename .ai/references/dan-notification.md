---
name: dan-notification
description: Gửi tin nhắn SMS, Kakao Alimtalk, và xuất hóa đơn điện tử (Popbill/Barobill).
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Notification — Messaging & Billing


Skill kích hoạt thông báo qua tin nhắn và kết nối hóa đơn đỏ tử.

---

## Quyết Định Nhanh

```
Messaging & Invoice?
  ├─ SMS / Kakao Alimtalk                → PushService / Kakao_manager
  └─ Hóa đơn điện tử (Tax Invoice)       → BarobillManager
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Manager/Sms/
  └── SmsController           → Giao diện quản lý SMS
/app/Libraries
  ├── Kakao_manager.php       → Wrapper Kakao
  ├── BarobillManager.php     → Wrapper Hóa Đơn
  └── PushService.php         → Dispatcher
```

---

## Conventions Chung

- **Cost Safety:** Chỉ gọi API Popbill/Kakao **SAU KHI** DB Transaction đã commit thành công.
- Tránh spam API, quản lý Rate Limit nếu gửi số lượng lớn.
