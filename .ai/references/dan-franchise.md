---
name: dan-franchise
description: DAN franchise/affiliate company flow: linked signup, affiliate member scope, franchise order tab, and affiliated pricing.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# DAN Franchise — 가맹점 / Nhượng Quyền

Skill xử lý các luồng `가맹점`, `affiliated_id`, `g_com_seq`, và công ty con/đại lý liên kết.

---

## Quyết Định Nhanh

```
Franchise / Affiliate?
  ├─ Đăng ký công ty liên kết          → Onp/Join
  ├─ Quản lý thành viên/nhãn 가맹점      → Onp/Mypage/Organ
  ├─ Tab đơn hàng 가맹점                → Onp/Mypage/Order + OrderInfo
  ├─ Gán 협력업체 cho member            → Manager/Member
  └─ Giá nhượng quyền / affiliated sale → wt_my_sale_setup
```

---

## Tổng Quan Kiến Trúc

```
routes/onp.php                         → DAN customer routes
routes/web.php                         → Manager/admin routes
app/Http/Controllers/Onp/Join          → linked business signup
app/Http/Controllers/Onp/Mypage        → organ/member/order franchise UI
app/Models/Onp/Mypage/Organ.php        → franchise member scope + pricing helpers
app/Models/Onp/OrderInfo.php           → franchise order scope
app/Http/Controllers/Manager/Member    → admin member-company affiliate assignment
resources/onp/views/mypage/organ       → (가맹점) label
resources/onp/views/mypage/order       → 가맹점 order tab
```

---

## Core Fields / Tables

- `wt_member.affiliated_id`: công ty/member được gắn dưới công ty nhượng quyền.
- `wt_member_company.g_com_seq`: công ty con/liên kết dưới công ty cha.
- `wt_member_company.cooper_gb`: phân loại 협력업체 (`A` 인쇄기획사, `B` 발전기금업체).
- `wt_member_invit`: liên kết member vào tổ chức/công ty.
- `wt_my_sale_setup.affiliated_com_seq`: cấu hình giá áp cho affiliated company.

---

## Entry Points Đã Xác Minh

- Signup liên kết kiểm tra business riêng và set `g_com_seq`, `affiliated_id`: `app/Http/Controllers/Onp/Join/JoinController.php`.
- Danh sách thành viên tổ chức tạo `franchise_yn` khi member khác công ty nhưng có `affiliated_id` hoặc `g_com_seq`: `app/Models/Onp/Mypage/Organ.php`.
- UI thành viên hiển thị nhãn `(가맹점)`: `resources/onp/views/mypage/organ/organ_mag_list_ajax.blade.php`.
- Tab đơn hàng `가맹점` dùng `searchTab('franchise')`: `resources/onp/views/mypage/order/order_lists.blade.php`.
- Scope đơn hàng franchise dùng `sh_organ_seq === 'franchise'`: `app/Models/Onp/OrderInfo.php`.
- Manager member write có dropdown `affiliated_id` từ danh sách 협력업체: `resources/manager/views/member/member/member_write.blade.php`.

---

## Conventions Chung

- Không coi `franchise` là một route/module độc lập nếu chưa verify route. Thường đây là scope dữ liệu cắt ngang Join, Organ, Order, Member.
- Khi sửa order visibility, kiểm tra cả `apply_franchise_scope()` và `apply_company_scope()` vì company scope cũng bao gồm affiliate/member-company con.
- Khi sửa danh sách thành viên, kiểm tra cả `wt_member_invit`, `wt_member.affiliated_id`, và `wt_member_company.g_com_seq`.
- Khi sửa giá cho affiliated company, trace `wt_my_sale_setup.affiliated_com_seq` trước, sau đó mới xem logic copy/apply pricing.
