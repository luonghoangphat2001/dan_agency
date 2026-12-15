---
name: dan-report
description: Xuất báo cáo Excel và thống kê tài chính.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Report — Báo Cáo & Thống Kê


Skill xử lý query thống kê phức tạp và export Excel.

---

## Quyết Định Nhanh

```
Report & Export?
  ├─ Thống kê doanh thu                  → Manager/Stat
  ├─ Lịch sử giao dịch                   → Manager/Transaction
  └─ Export Excel                        → Maatwebsite Excel (Chunked)
```

---

## Tổng Quan Kiến Trúc

```
/app/Http/Controllers/Manager
  ├── Stat/                   → Controller Thống kê
  └── Transaction/            → Controller Giao dịch
```

---

## Conventions Chung

- **Memory Limit:** Luôn sử dụng chunking hoặc `FromQuery` của thư viện `maatwebsite/excel` khi export >5000 records.
- Sử dụng Eager Loading (`with()`) trong Eloquent để tránh N+1 Queries khi thống kê.
