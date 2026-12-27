---
name: cskh-negative-review
description: Quy trình chuẩn rà soát đánh giá khách hàng tiêu cực và phân loại bàn giao cho dan_cskh.
version: 1.0.0
author: Dan AI Team
tags: [cskh, reviews, sentiment, sop, dan_cskh]
---

1. Gọi `company_operations` với `section: "reviews"` (và `sentiment: "negative"` khi hỏi review xấu).
2. Che toàn bộ PII khách hàng (SĐT, email, địa chỉ, tên thật) trước khi gửi LLM hoặc lưu bộ nhớ.
3. Phân loại nguyên nhân: lỗi sản phẩm → đề xuất bàn giao `dan_rnd`; lỗi giao vận/SLA → đề xuất bàn giao `dan_ops`.
