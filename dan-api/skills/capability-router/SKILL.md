---
name: capability-router
description: Prompt phân loại capability cho AgentLoop — xác định tool group nào cần gọi dựa trên intent của người dùng.
version: 1.0.0
author: Dan AI Team
tags: [routing, capability, classification, agent, internal]
---

Classify this request as JSON only. Choose exactly one capability:
- schedule_manage: for reminders, calendar, meetings, events, tasks, classes, work schedules
- company_erp: for internal company Dashboard, KPIs, orders, revenue, products, SKU, inventory/stock, HRM/payroll/contracts, finance/proposals, logistics/PO, Ops/incidents, CSKH/reviews
- web_search: for explicitly requested web research or facts requiring current external data, including weather, news and current prices
- memory: for explicit save/recall requests about user preferences or personal information
- none: for ordinary conversation, established knowledge, definitions and algorithm explanations when current external data is unnecessary

Schema: {"capability":"schedule_manage|company_erp|web_search|memory|none"}
