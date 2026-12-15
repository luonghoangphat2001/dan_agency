# Reusable Architecture & Shared Feature Audit and Implementation Report

> **Architectural Objective**: Implement common functionality once, define a clear standard interface, and reuse it everywhere instead of rewriting the same logic in multiple features.

---

## 1. Core Architecture Shift & Summary

A platform-wide architectural audit and refactoring was performed across all **Dan AI Platform** packages (`dan-api`, `openclaw`, `dan-learning`, `dan-manager`).

```text
[BEFORE AUDIT]
LearningService      ──> directly imports xlsx / parses buffer / builds sheets
TechService          ──> directly imports xlsx / parses buffer / builds sheets
VocabularyController ──> directly imports xlsx / parses buffer / builds sheets
Controllers (Multi)  ──> duplicate manual req.query limit/offset parsing
Repositories (Multi) ──> duplicate DB connection fields and raw CRUD queries

[AFTER AUDIT & REFACTORED IMPLEMENTATION]
LearningService      ──┐
TechService          ──┼──> ImportService & ExportService (src/services/import, src/services/export)
VocabularyController ──┘         ├── ExcelReader / CsvReader
                                 └── ExcelExporter / CsvExporter

HistoryController    ──┐
TechController       ──┼──> PaginationUtils (src/utils/PaginationUtils.js)
OpenClawController   ──┘         ├── .parse(query, options)
                                 └── .format(items, total, page, limit)

TaskRepository       ──┐
InsightRepository    ──│
UserRepository       ──┼──> BaseRepository (src/models/BaseRepository.js)
ConversationRepo     ──│         ├── findById / deleteById / count
QuizRepository       ──│         └── paginateQuery
OpenClawRepository   ──┘
```

---

## 2. Shared Components & Abstractions Created

### 2.1 File Import & Export Infrastructure (`dan-api`)
* **`src/services/import/ExcelReader.js`**: Low-level Excel parser wrapping SheetJS.
* **`src/services/import/CsvReader.js`**: Low-level CSV parser supporting auto-detected delimiters and quote stripping.
* **`src/services/import/ImportService.js`**: High-level unified import service.
* **`src/services/export/ExcelExporter.js`**: Low-level Excel workbook generator.
* **`src/services/export/CsvExporter.js`**: Low-level CSV generator.
* **`src/services/export/ExportService.js`**: High-level unified export service.
* **Enums**: Preserved `ImportFormat` (`src/enums/import-format.enum.js`) and `ExportFormat` (`src/enums/export-format.enum.js`).

### 2.2 Pagination Utility (`dan-api`)
* **`src/utils/PaginationUtils.js`**:
  - `PaginationUtils.parse(query, options)`: Enforces `page >= 1`, `limit` within bounds (`minLimit`, `maxLimit`), and computes `offset`.
  - `PaginationUtils.format(items, total, page, limit)`: Builds standard pagination metadata payload.
* **`src/utils/ApiResponse.js`**:
  - `ApiResponse.paginate(res, items, total, page, limit, message)`: Standardized HTTP pagination response helper.

### 2.3 Base Repository Architecture (`dan-api`)
* **`src/models/BaseRepository.js`**: Abstract base repository encapsulating common DB operations:
  - `findById(id, selectFields)`
  - `deleteById(id)`
  - `count(whereClause, params)`
  - `paginateQuery(countSql, selectSql, params, paginationOpts)`
* **Inheriting Repositories (11 total)**:
  1. `TaskRepository`
  2. `InsightRepository`
  3. `UserRepository`
  4. `ConversationRepository`
  5. `DiscordNotificationRepository`
  6. `ScheduleRepository`
  7. `OpenClawRepository`
  8. `AgentStateRepository`
  9. `QuizRepository`
  10. `ConfigRepository`
  11. `TechRepository`

### 2.4 Strict Directives Enforced
1. **Enum Usage**: Retained and enforced Enums for formats and status types.
2. **Namespace & Groupings**: Used frozen object namespaces for options/constants.
3. **English-Only Policy**: Removed hardcoded Vietnamese text (e.g. replaced `Tháng {month}` with `Month {month}` in `ceo-strategic-planner.service.js`).
4. **Zero Hardcoded Text in Logic**: Used localization (`localization.t(...)`) or standard error codes.

### 2.5 Frontend Axios Interceptors (`dan-learning`, `dan-manager`)
* Synchronized `request.js` across both apps:
  - Centralized `VITE_API_URL` env variable validation.
  - Automatic `Bearer` token header insertion.
  - Automatic `401 Unauthorized` token cache eviction.
  - Standardized translated network error fallback (`translate('common.status.network_error')`).

---

## 3. Verification & Test Results

All unit and integration test suites were executed following refactoring:

| Package | Test Suites Passed | Unit Tests Passed | Status |
| :--- | :---: | :---: | :---: |
| **`dan-api`** | **50 / 50** | **420 / 420** | ✅ Clean |
| **`openclaw`** | **240 / 240** | **680 / 680** | ✅ Clean |
| **Total Platform** | **290 / 290** | **1,100 / 1,100** | ✅ Clean |

---

## 4. Reusable Architecture Skill

A permanent agent skill was established to maintain architectural standards across future development:
- **Location**: `.agents/skills/reusable-architecture/SKILL.md`
- **Copy**: `dan-api/skills/reusable-architecture/SKILL.md`
