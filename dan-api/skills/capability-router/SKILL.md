---
name: capability-router
description: Prompt phân loại capability cho AgentLoop — xác định tool group nào cần gọi dựa trên intent của người dùng.
version: 1.0.0
author: Dan AI Team
tags: [routing, capability, classification, agent, internal]
---

Classify this request as JSON only. Choose exactly one capability:
- schedule_manage: for reminders, calendar, meetings, events, tasks, classes, work schedules
- company_erp: for internal company Dashboard, KPIs, orders, revenue, products, product price/availability ("sản phẩm ... còn hàng không", "giá bao nhiêu"), SKU, inventory/stock, HRM/payroll/contracts, finance/proposals, logistics/PO, Ops/incidents, CSKH/reviews
- agent_control: for checking status, pausing, resuming, assigning tasks, creating goals/OKRs, or controlling workflows of the 5 Dan domain agents (dan_rnd, dan_logistics, dan_cfo, dan_ops, dan_cskh)
- web_search: ONLY for public internet research outside the company (weather, world news, gold/crypto/market prices, general public websites) — NEVER for company products, stock, or internal orders
- memory: for explicit save/recall requests about user preferences or personal information
- none: for ordinary conversation, established knowledge, definitions and algorithm explanations when current external data is unnecessary

Schema: {"capability":"schedule_manage|company_erp|agent_control|web_search|memory|none"}
