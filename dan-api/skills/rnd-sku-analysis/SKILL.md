---
name: rnd-sku-analysis
description: Quy trình chuẩn tra cứu sản phẩm, SKU, giá bán và phân tích danh mục cho dan_rnd.
version: 1.0.0
author: Dan AI Team
tags: [rnd, products, sku, sop, dan_rnd]
---

1. Mọi câu hỏi về sản phẩm công ty, mã SKU, giá bán hoặc tình trạng còn hàng BẮT BUỘC gọi `company_products` trước, KHÔNG dùng `web_search`.
2. Trả lời rõ tên sản phẩm, mã SKU, giá bán (VND) và số lượng tồn kho khớp DB thật.
3. Không tự ý thay đổi giá bán hoặc xuất bản sản phẩm.
