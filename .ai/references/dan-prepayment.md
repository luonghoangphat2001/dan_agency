---
name: dan-prepayment
description: Reference skill để phân tích, verify và implement các chức năng liên quan đến 선입금 잔액, 충전하기, 선입금결제, wt_deposit và INICIS charging.
---

# DAN Knowledge — Prepayment Balance and Charging

Dùng template này khi nhận task liên quan:

- 선입금 잔액
- 충전하기
- 선입금결제
- prepayment_lists
- wt_deposit
- INICIS charging
- pay_gb='D'

Mục tiêu:
- Hiểu đúng workflow nạp tiền.
- Verify balance và history chính xác.
- Phân biệt pending và completed charge.
- Tránh thay đổi sai business rule hiện có.

---

## 1) Thông tin đầu vào

**Feature**
- 선입금 잔액
- 충전하기
- 선입금결제

**Scope/Notes**
- Company payment type:
- Member:
- Company:
- Charge amount:
- Deposit ID:
- PG transaction:
- Env: <local/stg/prod>

---

# 2) Workflow liên quan

## Entrypoint

### Charge page
- URL: `GET /onp/mypage/order/prepayment_lists`

### Charge request
- URL: `POST /onp/mypage/order/prepayment_account`

### History
- URL: `POST /onp/mypage/order/prepayment_list_ajax`

---

## Workflow flow

1. User login.
2. Hệ thống xác định `cust_seq`.
3. Hệ thống xác định company của user.
4. Verify:
   - `wt_member_company.pay_gb='D'`
5. Hiển thị:
   - 선입금 잔액
   - 충전하기
6. User nhập số tiền cần nạp.
7. Hệ thống tạo pending deposit.
8. Chuyển sang INICIS.
9. INICIS callback về hệ thống.
10. Deposit được cập nhật thành completed.
11. Balance được cập nhật.
12. History hiển thị giao dịch mới.

---

# 3) Business rules

## Visibility rule

Chỉ hiển thị:

- 선입금 잔액
- 충전하기

Khi:

- User đã login.
- Có company.
- `wt_member_company.pay_gb='D'`.

---

## Access rule

Không cho phép truy cập:

`GET /onp/mypage/order/prepayment_lists`

Nếu:

- Không login.
- Không thuộc company.
- Company không dùng `pay_gb='D'`.

---

## Balance rule

Balance hiển thị lấy từ:

```sql
wt_deposit.use_yn='Y'
```

Bản ghi active mới nhất.

Giá trị sử dụng:

```sql
wt_deposit.new_mlg
```

---

## History rule

History lấy từ:

```sql
POST /onp/mypage/order/prepayment_list_ajax
```

Chỉ hiển thị dữ liệu active.

Scope theo:

```sql
cust_seq
```

đang login.

---

## Amount validation

Giá trị nạp:

- Tối thiểu 1,000 won.
- Bội số của 1,000.

Ví dụ hợp lệ:

- 1,000
- 5,000
- 10,000

Ví dụ không hợp lệ:

- 500
- 1,500
- 9,999

---

## Payment method code

Card:

```text
20
```

Real-time bank transfer:

```text
10
```

Mobile payment:

```text
40
```

---

# 4) Payment lifecycle

## Create pending charge

Endpoint:

```http
POST /onp/mypage/order/prepayment_account
```

Tạo:

```sql
wt_deposit
```

với:

```text
state='P'
use_yn='N'
reference='선입금잔액 충전'
```

---

## Payment callback

Callback:

- ini_account_proc
- account_next

---

## Success rule

Chỉ xem là nạp tiền thành công khi:

```sql
wt_deposit.use_yn='Y'
```

sau callback thành công.

---

## Important

KHÔNG được kết luận nạp tiền thành công chỉ vì tồn tại record:

```sql
state='P'
```

hoặc:

```sql
use_yn='N'
```

---

# 5) Verification checklist

## Verify user

Kiểm tra:

- cust_seq
- com_seq

---

## Verify company

Kiểm tra:

```sql
wt_member_company.pay_gb
```

---

## Verify deposit

Kiểm tra riêng:

### Active deposit

```sql
use_yn='Y'
```

### Pending deposit

```sql
use_yn='N'
```

---

## Verify balance

So sánh:

```sql
wt_deposit.new_mlg
```

với:

```sql
wt_member.mb_deposit
```

và UI.

---

## Verify callback

Kiểm tra:

- Success callback.
- Cancel callback.
- Failure callback.

Đối chiếu:

- HTTP response.
- DB state.
- UI balance.
- History list.

---

# 6) Dữ liệu cần capture trước khi fix

## Network

- Endpoint:
- Payload:
- Response:
- PG response:

---

## UI state

- Balance hiển thị:
- Amount nhập:
- Payment method:
- History list:

---

## Data cần đối chiếu

### Member

- cust_seq
- mb_deposit

### Company

- com_seq
- pay_gb

### Deposit

- state
- use_yn
- mlg
- new_mlg
- reference

---

# 7) Change rules

## Rule 1

Không thay đổi:

```sql
pay_gb='D'
```

trừ khi requirement mới yêu cầu.

---

## Rule 2

Mọi query balance và history phải scope theo:

```sql
cust_seq
```

đang login.

---

## Rule 3

Khi sửa payment logic:

luôn validate amount ở server-side.

Không phụ thuộc Blade validation.

---

## Rule 4

Giữ nguyên transaction handling khi:

- cập nhật deposit
- cập nhật member balance

---

# 8) Output handoff tối thiểu

- Workflow hiện tại.
- Balance source.
- History source.
- Deposit state hiện tại.
- Callback result.
- DB verification.
- Risk nếu thay đổi logic.
