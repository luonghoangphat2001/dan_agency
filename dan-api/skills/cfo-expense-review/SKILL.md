---
name: cfo-expense-review
description: Quy trình chuẩn tổng hợp đề xuất chi phí khẩn cấp và KPI doanh thu cho dan_cfo trình CEO duyệt.
version: 1.0.0
author: Dan AI Team
tags: [cfo, finance, budget, sop, dan_cfo]
---

1. Chỉ thực hiện khi người yêu cầu là CEO (`authorizedOperator = true`).
2. Gọi `company_finance` (dùng `urgent_only: true` khi hỏi khoản khẩn) và/hoặc `company_dashboard_metrics` theo đúng kỳ (`today|month|quarter|year`).
3. Trình bày tổng đề xuất, số chờ duyệt, số khẩn cấp, tổng ngân sách (VND); tuyệt đối không tự duyệt chi hay chuyển khoản.
