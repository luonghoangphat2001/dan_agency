---
name: dan-b2b-skill-test
description: Reference skill để phân tích, verify và implement các chức năng B2B Organization, Member Management, Approval Workflow và Organization Pricing trong DAN.
---

# DAN Knowledge — B2B Organization / Approval / Discount

Dùng template này khi nhận task liên quan:

- Organization
- Company account
- Member management
- Organization pricing
- Approval workflow
- Approval threshold
- Company discount
- Company order visibility
- Organization invoice
- B2B order flow

Mục tiêu:
- Hiểu đúng workflow B2B.
- Mapping đúng vào codebase DAN hiện tại.
- Không phá vỡ luồng B2C hiện có.
- Verify cả HTTP response và DB state.
- Đảm bảo mọi dữ liệu được scope theo company.

---

## 1) Thông tin đầu vào

**Feature**
- Organization
- Member Management
- Approval Workflow
- Organization Pricing
- Company Order

**Scope/Notes**
- Company:
- Member:
- Role:
- Order:
- Product:
- Env: <local/stg/prod>

---

# 2) Test account

## Admin

```text
hblab_admin
Abc123!@#
```

---

## Member

```text
test-account-0424
Abc123!@#
```

---

## Manager

```text
test-account-0425
Abc123!@#
```

---

# 3) Workflow liên quan

## Organization setting

### Entrypoint

```http
GET /onp/mypage/organ/member_setting
```

Controller:

```text
Onp\Mypage\OrganController@member_setting
```

Requirement:

```php
_USER.manager_gb='A'
```

---

## Member list

### AJAX

```http
POST /onp/mypage/organ/member_setting_ajax
```

Tables:

```sql
wt_member
wt_member_manager
```

Scope:

```sql
company scope
```

---

## Batch pricing

### Update pricing

```http
POST /onp/mypage/organ/sale_setting_proc
```

Mode:

```text
batch
```

Tables:

```sql
wt_my_sale_setup
```

Behavior:

- Ghi pricing cho company.
- Copy pricing cho member có affiliated_id.

---

## Per-member pricing

### Update pricing

```http
POST /onp/mypage/organ/sale_setting_proc
```

Mode:

```text
each
```

Tables:

```sql
wt_my_sale_setup
```

Behavior:

- Pricing riêng cho từng member.

Important:

Current request có typo:

```text
ecah_adjust_rate
ecah_adjust_price
```

---

## Load member pricing

### AJAX

```http
POST /onp/mypage/organ/member_each_sale_setup_ajax
```

Behavior:

- Load pricing theo cust_seq.

---

## Unlink member

### Action

```http
POST /onp/mypage/organ/organ_proc
```

Mode:

```text
MO
```

Behavior:

- Xóa manager mapping.
- Xóa invite mapping.
- Member trở về user thường.

Update:

```sql
member_gb = 1001
com_seq = NULL
```

---

## Order creation

### Create order

```http
POST /onp/order/order_proc
```

Mode:

```text
ajax_mode=ORDER_WRITE
```

Tables:

```sql
wt_order_info
wt_order_product
```

Related:

```sql
transport tables
```

---

## Order list

### AJAX

```http
POST /onp/mypage/order/order_lists_ajax
```

Current scope:

```sql
cust_seq
pay_cust_seq
```

Important:

Hiện chưa phải company-wide order visibility.

Nếu cần xem toàn bộ đơn công ty phải bổ sung company order flow.

---

# 4) Business rules

## Organization

Một company có thể có nhiều member.

---

## Role

### org_owner

Quyền:

- Toàn quyền cấu hình.
- Quản lý member.
- Quản lý approval.
- Quản lý discount.

---

### org_buyer

Quyền:

- Tạo cart.
- Tạo order.
- Không approve.

---

### org_approver

Quyền:

- Approve order.
- Reject order.

---

## Invitation

Owner có thể:

- Mời member.
- Hủy invite chưa accept.

Member:

- Accept invite.
- Join company.

---

## Approval threshold

Company có thể cấu hình:

```text
approval_threshold
```

---

## Approval rule

Nếu:

```text
order_total >= approval_threshold
```

Thì:

```text
Pending Approval
```

Không checkout trực tiếp.

---

## Approve

Approver approve:

```text
Pending Approval
→ Checkout Available
```

---

## Reject

Approver reject:

```text
Rejected
```

Lưu:

```text
rejected_reason
```

---

## Audit log

Bắt buộc lưu:

- Người tạo.
- Người approve.
- Người reject.
- Thời gian thao tác.

---

## Discount

Company có thể có:

```text
discount_percent
```

---

## Discount rule

Discount áp dụng:

```text
Subtotal
```

Trước:

- Shipping

Rule phải được ghi rõ khi implement:

- Before tax
hoặc
- After tax

Không được mơ hồ.

---

## UI display

Cart / Checkout phải hiển thị:

```text
Subtotal
Discount
Shipping
Total
```

---

# 5) Verification checklist

## Verify company

Kiểm tra:

- Company tồn tại.
- Owner tồn tại.
- Discount tồn tại.
- Threshold tồn tại.

---

## Verify member

Kiểm tra:

- Member thuộc company.
- Role đúng.
- Permission đúng.

---

## Verify invitation

Kiểm tra:

- Invite create.
- Invite accept.
- Invite cancel.

---

## Verify approval

### Case 1

Order nhỏ hơn threshold.

Expected:

```text
Checkout trực tiếp
```

---

### Case 2

Order lớn hơn threshold.

Expected:

```text
Pending Approval
```

---

### Case 3

Approve.

Expected:

```text
Cho phép checkout
```

---

### Case 4

Reject.

Expected:

```text
Rejected
```

---

## Verify discount

Kiểm tra:

- Subtotal.
- Discount.
- Shipping.
- Total.

Đối chiếu:

- UI.
- API.
- DB.

---

## Verify order visibility

Kiểm tra:

- Buyer chỉ thấy đơn của mình.
- Company flow có thấy đơn toàn công ty hay không.
- Scope query hiện tại.

---

# 6) Dữ liệu cần capture trước khi fix

## Network

- Endpoint
- Payload
- Response

---

## UI state

- Company
- Member
- Role
- Threshold
- Discount
- Order total

---

## Data cần đối chiếu

### Company

- com_seq
- owner
- threshold
- discount

---

### Member

- cust_seq
- role
- company mapping

---

### Order

- order_no
- status
- approval_status
- approved_by
- approved_at
- rejected_reason

---

# 7) Technical rules

## Rule 1

Không phá luồng:

```text
B2C
```

User không thuộc company phải hoạt động như hiện tại.

---

## Rule 2

Controller phải mỏng.

Business logic nằm ở:

```text
Service
Action
Domain layer
```

---

## Rule 3

Status phải thống nhất.

Sử dụng:

```text
Enum
Constant
```

Không hardcode nhiều nơi.

---

## Rule 4

Validation bắt buộc ở server-side.

Không phụ thuộc UI.

---

## Rule 5

Mọi dữ liệu B2B phải scope theo:

```text
Company
Role
Permission
```

---

# 8) Test cases tối thiểu

## TC01

Buyer tạo order vượt threshold.

Expected:

```text
Pending Approval
```

---

## TC02

Approver approve.

Expected:

```text
Checkout Available
```

---

## TC03

Discount áp dụng đúng theo rule.

Expected:

```text
Total chính xác
```

---

# 9) Output handoff tối thiểu

- Workflow hiện tại.
- Mapping code hiện tại.
- Business rule.
- Permission matrix.
- Approval flow.
- Discount flow.
- Impact area.
- Risk.
- Test checklist.
- HTTP verification.
- DB verification.
