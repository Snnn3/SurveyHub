# Part B (continued): Requirements Traceability and Final Verification Matrix

**System:** SurveyHub — Review, Feedback, and Survey System (Theme 10)\
**Course:** CPE 334 Software Engineering, Semester 1/2026\
**Deliverable:** Final Delivery — Part C (baseline originally authored for Deliverable 1 — Part B)\
**Document status:** Final release v6 aligned with `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`, merged via PR #116 on 13 December 2026). Maps all 16 functional requirements, 11 business rules, and 7 non-functional requirements across Sprints 1–3 and Lab 7 to actual verification evidence on `v1.0.0-final`, including live Cloud Run deployment (`s7c512824-00023-77j`) and post-redeploy durability verification (`s7c512824-00024-vdw`, 100% traffic).\
**Related documents:** [SRS](srs.md), [feature inventory](features.md), [system design](system-sds.md), [Sprint 1 contracts](sprints/sprint-1/README.md), [F-05 contract](sprints/sprint-2/f-05.md), [F-06 contract](sprints/sprint-2/f-06.md), [F-07 eligibility contract](sprints/sprint-2/f-07-eligibility.md), [F-07 scheduled-close contract](sprints/sprint-2/f-07-scheduled-close.md), [F-08 contract](sprints/sprint-3/f-08.md), [Lab 7 contract review](labs/lab-07/issue-85-contract-review.md), [verification record](verification.md)

> Status note: every `PASS` cell below cites actual automated test execution on `v1.0.0-final`
> (`2fb799b605061ea2948ff6892d3fc4933280a94a`) in [CI run #49091334330](https://github.com/Snnn3/SurveyHub/actions/runs/49091334330)
> (`18/18` Jest suites / `144/144` tests; `11/15` Playwright E2E passed with `4` opt-in D2 screenshot specs skipped;
> deploy-safety checks passed) plus local `v1.0.0-final` runs recorded under [`docs/evidence/v1.0.0-final/`](evidence/v1.0.0-final/)
> (`20/20` client component tests, `4/4` 21-route security matrix tests, and `NFR-PERF-01` benchmark).
> Independent UAT by TH-044 (`12 PASS / 0 FAIL / 0 BLOCKED`, `ACCEPT WITH RECORDED LIMITATIONS`) was executed on
> staging candidate `d59bf963abea40a15b573be0d0fd675ce5e04a70` and is **not** claimed as final-release UAT or final-release durability evidence.

## 2. Final Requirement-to-Verification Matrix (`v1.0.0-final`)

Status values: **PASS** (actual automated/measured check passed on `v1.0.0-final` `2fb799b605061ea2948ff6892d3fc4933280a94a`),
**PARTIAL** (automated subset passed; one or more release/operational checks remain incomplete or partial),
**FAIL**, **SKIPPED**, **INCOMPLETE** (required final-release verification not yet completed).

### 2.1 Functional requirements

| Requirement | Summary | Feature | Sprint | Acceptance criteria | Planned verification | Actual test file / evidence on `v1.0.0-final` | Result | Final commit |
|---|---|---|---|---|---|---|---|---|
| **FR-01** | Login, logout and token revocation | F-01 | 1 | AC-F01-01..05 | STS-F01-01..05 | `server/tests/auth.test.ts`, `server/tests/security-matrix.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-02** | Current user and role, no password hash exposure | F-01 | 1 | AC-F01-03, AC-F01-06 | STS-F01-03, STS-F01-06 | `server/tests/auth.test.ts`, `server/tests/security-matrix.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-03** | Manage survey drafts | F-02 | 1 | AC-F02-01..03, AC-F02-05 | STS-F02-01..03, STS-F02-05 | `server/tests/survey-lifecycle.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-04** | Author draft questions and correct published metadata | F-02 | 1 / Lab 7 | AC-F02-04, AC-F02-10, LAB7-AC-01..04 | STS-F02-04, STS-F02-10, STS-LAB7-01..06 | `server/tests/survey-lifecycle.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (`STS-LAB7-06`, CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-05** | Publish survey | F-02 | 1 | AC-F02-06, AC-F02-07 | STS-F02-06, STS-F02-07 | `server/tests/survey-lifecycle.test.ts`, `server/tests/unit/rules.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-06** | Close survey | F-02 | 1 | AC-F02-08, AC-F02-11 | STS-F02-08, STS-F02-11 | `server/tests/survey-lifecycle.test.ts`, `e2e/f07-policy.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-07** | Browse published surveys and load a survey form | F-03 | 1 | AC-F03-01, AC-F03-02 | STS-F03-01, STS-F03-02 | `server/tests/response-submission.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-08** | Take and submit survey | F-03 | 1 | AC-F03-03..07, AC-F03-09 | STS-F03-03..07, STS-F03-09 | `server/tests/response-submission.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-09** | Persisted identified receipt and anonymous confirmation | F-03, F-05, [Issue #60](https://github.com/Snnn3/SurveyHub/issues/60), [Issue #107](https://github.com/Snnn3/SurveyHub/issues/107) | 1, 2 | AC-F03-03, AC-F03-10, AC-F05-06..07 | STS-F03-03, STS-F03-10, STS-F05-06, STS-F05-09 | `server/tests/response-submission.test.ts`, `server/tests/f05-anonymous-mode.test.ts`, `e2e/sprint1-survey-flow.spec.ts`, `e2e/f05-anonymous-mode.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-10** | Aggregate summary, F-06 formats, and F-08 chart presentation | F-04, F-06, F-08, [Issue #63](https://github.com/Snnn3/SurveyHub/issues/63) | 1, 2, 3 | AC-F04-01..04, AC-F06-09, AC-S3-08 | STS-F04-01..04, STS-F06-09..11, STS-S3-09 ([F-08 contract](sprints/sprint-3/f-08.md)) | `server/tests/survey-summary.test.ts`, `client` component tests (`20/20`, `docs/evidence/v1.0.0-final/client-components.txt`), `e2e/f08-analytics-export-browser.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-11** | Anonymous responses | F-05, [Issue #60](https://github.com/Snnn3/SurveyHub/issues/60), [Issue #107](https://github.com/Snnn3/SurveyHub/issues/107) | 2 | AC-F05-01..10 | STS-F05-01..10 | `server/tests/f05-anonymous-mode.test.ts`, `server/tests/unit/anonymous-response.policy.test.ts`, `e2e/f05-anonymous-mode.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-12** | Expanded question types and type-aware summary | F-06, [Issue #9](https://github.com/Snnn3/SurveyHub/issues/9) | 2 | AC-F06-01..12 | STS-F06-01..20 ([F-06 contract](sprints/sprint-2/f-06.md)) | `server/tests/unit/f06-validators.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts`, `server/tests/survey-summary.test.ts`, `e2e/f06-question-types.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-13** | CSV/JSON export | F-08, [Issue #63](https://github.com/Snnn3/SurveyHub/issues/63), [Issue #99](https://github.com/Snnn3/SurveyHub/issues/99) | 3 | AC-S3-01..05, AC-S3-09..11 | STS-S3-01..06, STS-S3-08, STS-S3-10..12 ([F-08 contract](sprints/sprint-3/f-08.md)) | `server/tests/survey-export.test.ts`, `server/tests/unit/csv-export.test.ts`, `e2e/f08-analytics-export-browser.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-14** | Eligibility allowlist | F-07, [Issue #61](https://github.com/Snnn3/SurveyHub/issues/61) | 2 | AC-S2-03-01..07 | STS-S2-03-01..07 ([F-07 eligibility contract](sprints/sprint-2/f-07-eligibility.md)) | `server/tests/f07-eligibility.test.ts`, `server/tests/f07-policy.test.ts`, `e2e/f07-policy.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-15** | Scheduled close | F-07, [Issue #61](https://github.com/Snnn3/SurveyHub/issues/61) | 2 | AC-S2-04-01..07 | STS-S2-04-01..06 ([F-07 scheduled-close contract](sprints/sprint-2/f-07-scheduled-close.md)) | `server/tests/f07-scheduled-close.test.ts`, `server/tests/f07-policy.test.ts`, `e2e/f07-policy.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **FR-16** | Browse individual responses | F-08, [Issue #63](https://github.com/Snnn3/SurveyHub/issues/63), [Issue #100](https://github.com/Snnn3/SurveyHub/issues/100) | 3 | AC-S3-06..07 | STS-S3-06..08, STS-S3-11 ([F-08 contract](sprints/sprint-3/f-08.md)) | `server/tests/survey-responses-browser.test.ts`, `e2e/f08-analytics-export-browser.spec.ts`, `e2e/f08-pagination-volume.spec.ts` (26-row UI paging is engineering check only, not independent UAT; CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |

### 2.2 Business rules

| Rule | Summary | Feature | Sprint | Acceptance criteria | Planned verification | Actual test file / evidence on `v1.0.0-final` | Result | Final commit |
|---|---|---|---|---|---|---|---|---|
| **BR-01** | One response per respondent per survey, including concurrency | F-03 | 1 | AC-F03-04 | STS-F03-04 (TDD) | `server/tests/response-submission.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-02** | Only PUBLISHED and before `closesAt` accepts responses | F-03, F-07, #72 | 1, 2 | AC-F03-05, AC-S2-04-04..07 | STS-F03-05, STS-S2-04-03..06 | `server/tests/response-submission.test.ts`, `server/tests/f07-scheduled-close.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-03** | Required/type/option/text validation | F-03, F-06 | 1, 2 | AC-F03-06, AC-F03-07, AC-F06-01..08 | STS-F03-06, STS-F03-07, STS-F06-01..16 | `server/tests/unit/rules.test.ts`, `server/tests/unit/f06-validators.test.ts`, `server/tests/response-submission.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-04** | Survey ownership boundary, including published metadata | F-02, F-04, F-08 | 1 / Lab 7 / 3 | AC-F02-09, AC-F04-03, LAB7-AC-01, LAB7-AC-04, AC-S3-01..07 | STS-F02-09, STS-F04-03, STS-LAB7-01, STS-LAB7-04, STS-LAB7-06, STS-SEC-02 | `server/tests/survey-lifecycle.test.ts`, `server/tests/survey-summary.test.ts`, `server/tests/security-matrix.test.ts` (`docs/evidence/v1.0.0-final/security-matrix-run.txt`, CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-05** | Cross-response privacy, including anonymous receipt rules | F-03, F-04, F-05 | 1, 2 | AC-F03-08, AC-F04-02, AC-F05-06..07 | STS-F03-08, STS-F04-02, STS-F05-06..07 | `server/tests/response-submission.test.ts`, `server/tests/f05-anonymous-mode.test.ts`, `server/tests/security-matrix.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-06** | Publish structure requirements | F-02, F-06 | 1, 2 | AC-F02-07, AC-F06-02..07 | STS-F02-07, STS-U-01, STS-U-02 | `server/tests/unit/rules.test.ts`, `server/tests/unit/f06-validators.test.ts`, `server/tests/survey-lifecycle.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-07** | Immutable published structure; metadata correction only while PUBLISHED | F-02 | 1 / Lab 7 | AC-F02-10, LAB7-AC-02..04 | STS-F02-10, STS-LAB7-01..05 | `server/tests/survey-lifecycle.test.ts` (includes close-vs-metadata lock serialization, CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-08** | Role and eligibility guard for submission | F-03, F-07, #72 | 1, 2 | AC-F03-09, AC-S2-03-03..07 | STS-F03-09, STS-S2-03-03..07 | `server/tests/f07-eligibility.test.ts`, `server/tests/security-matrix.test.ts`, `server/tests/response-submission-sprint2.integration.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-09** | CLOSED is terminal; invalid transitions rejected | F-02 | 1 | AC-F02-11 | STS-F02-11 | `server/tests/survey-lifecycle.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-10** | Anonymous identity/answer separation | F-05, [Issue #60](https://github.com/Snnn3/SurveyHub/issues/60) | 2 | AC-F05-04..10 | STS-F05-04..10 | `server/tests/f05-anonymous-mode.test.ts`, `server/tests/unit/anonymous-response.policy.test.ts`, migration `20261126160000_scrub_response_claim_timestamp` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **BR-11** | No identity in aggregates or anonymous exports; identified raw access is owner-only | F-04, F-08, [Issue #63](https://github.com/Snnn3/SurveyHub/issues/63) | 1, 3 | AC-F04-01, AC-S3-03, AC-S3-05..07 | STS-F04-01, STS-S3-03, STS-S3-05..08 ([F-08 contract](sprints/sprint-3/f-08.md)) | `server/tests/survey-summary.test.ts`, `server/tests/survey-export.test.ts`, `server/tests/survey-responses-browser.test.ts`, `e2e/f08-analytics-export-browser.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |

### 2.3 Non-functional requirements

| NFR | Target | Responsible feature | Sprint | Acceptance criterion | Verification | Actual measurement / test on `v1.0.0-final` | Result | Final commit |
|---|---|---|---|---|---|---|---|---|
| **NFR-SEC-01** | 100% of protected endpoints reject missing/malformed/expired/revoked tokens with 401 and no data | F-01, cross-cutting | 1–3 | AC-SEC-01 | STS-SEC-01 (parameterized route matrix) | `npm test --prefix server -- tests/security-matrix.test.ts` (all 21 protected Sprint 1–3 endpoints enumerated, 4/4 tests passed; `docs/evidence/v1.0.0-final/security-matrix-run.txt`, CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **NFR-SEC-02** | 100% of forbidden role/ownership operations return 403 and leave DB unchanged | F-01..F-08 | 1–3 / Lab 7 | AC-SEC-02, LAB7-AC-04 | STS-SEC-02 plus feature authorization suites | `server/tests/security-matrix.test.ts` (`4/4` passed, `docs/evidence/v1.0.0-final/security-matrix-run.txt`), `survey-lifecycle.test.ts`, `survey-export.test.ts`, `survey-responses-browser.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **NFR-SEC-03** | bcrypt cost 10, no plaintext password, no hash in responses | F-01 | 1 | AC-F01-06 | STS-F01-06 | `server/tests/auth.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **NFR-SEC-04** | Logout revokes existing tokens (`401 TOKEN_REVOKED`) | F-01 | 1 | AC-F01-05 | STS-F01-05 | `server/tests/auth.test.ts`, `e2e/sprint1-survey-flow.spec.ts` (`STS-E2E-02`, CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **NFR-PERF-01** | p95 of `GET /api/surveys/:id/form` < 300 ms over 50 requests on local dev environment | F-03 | 1–3 | AC-PERF-01 | `npm run bench:read --prefix server` | `p50 = 11.41 ms`, **`p95 = 20.327 ms`** (< 300 ms target), `p99 = 158.781 ms` over 50 sequential authenticated reads on Node `v24.14.1` / PostgreSQL `18.1` (`surveyhub_test`, `2026-12-13T09:16:25.129Z`; `docs/evidence/v1.0.0-final/nfr-perf-01.json`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **NFR-DATA-01** | Foreign keys & unique constraints exist; data survives API and DB/Cloud Run restart | F-02, F-03 | 1–3 | AC-DATA-01 | Migration inspection, API + DB-server restart check, Cloud Run redeploy durability check | Migrations (`20261106072026_init_baseline`, `20261126160000_scrub_response_claim_timestamp`) applied in CI `#49091334330` and Cloud Run (`s7c512824-migrate-kdt89`, `s7c512824-migrate-lmqvq`). **API / Cloud Run redeploy (`2fb799b`, PASS):** synthetic survey `367c0cd0-432b-4fdb-b308-4ebf8261f6c5` & receipt `6fb1e446-68bd-49b5-8e42-d845ed98fda7` created on `s7c512824-00023-77j` (`#49091334330`) retrieved HTTP `200` after redeploy to `s7c512824-00024-vdw` (`#49094719172`, `100%` traffic). **DB-server restart (PARTIAL on `2fb799b`):** local API + PostgreSQL 16 `docker restart` verified receipt `e6023619-3518-459f-bb3c-d9903c090914` SHA-256 unchanged (`docs/sprints/sprint-3/submission-source/appendices/evidence/nfr-data-01-local-restart.json`) on identical-code candidate `d59bf963abea40a15b573be0d0fd675ce5e04a70` (zero product-code changes to `2fb799b`), but DB-server restart was not re-executed on `2fb799b` / Cloud SQL. Distinct from the separate `PARTIAL` DB-outage recovery probe (`ENGINEERING-FAULT-DB-01`). | **PARTIAL** | `2fb799b605061ea2948ff6892d3fc4933280a94a` (DB restart: `d59bf963`) |
| **NFR-PRIV-01** | Anonymous responses have no identity link and no identity fields in output | F-05, F-08 | 2, 3 | AC-F05-04..10, AC-S3-05..06 | STS-F05-05..06, STS-F05-08..10, STS-S3-05..08 | `server/tests/f05-anonymous-mode.test.ts`, `server/tests/survey-export.test.ts`, `server/tests/survey-responses-browser.test.ts`, `e2e/f05-anonymous-mode.spec.ts`, `e2e/f08-analytics-export-browser.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |

### 2.4 Cross-cutting test suites

| Test ID | Scope | Linked acceptance criteria | Actual test / evidence on `v1.0.0-final` | Result | Final commit |
|---|---|---|---|---|---|
| **STS-U-01** | Reject a draft with no questions | AC-F02-07 | `server/tests/unit/rules.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-U-02** | Reject a single-choice question with one option | AC-F02-07 | `server/tests/unit/rules.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-U-03** | Report an omitted required answer | AC-F03-06 | `server/tests/unit/rules.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-U-04** | Reject blank required and over-limit short text | AC-F03-06, AC-F03-07 | `server/tests/unit/rules.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-U-05** | Calculate response percentages and rounding | AC-F04-01 | `server/tests/unit/rules.test.ts`, `server/tests/survey-summary.test.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-E2E-01** | Complete owner-to-respondent survey journey and inspect summary | AC-F02-02, AC-F02-06, AC-F03-03, AC-F04-01 | `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |
| **STS-E2E-02** | Reject duplicate submission and cross-response access; verify token revocation | AC-F01-05, AC-F03-04, AC-F03-08 | `e2e/sprint1-survey-flow.spec.ts` (CI `#49091334330`) | **PASS** | `2fb799b605061ea2948ff6892d3fc4933280a94a` |

### 2.5 Accepted Lab 7 contract traceability (Issue #85)

The approved contract defines the implementation paths and test coverage for Issue #86. Paths are
repo-root-relative. All four criteria were implemented and verified on the final `lab-7-staging`
tree merged by PR #91 (`0ed6ae82`); the corresponding RED/GREEN, regression, race and browser
results are recorded in `docs/labs/lab-07/issue-86-implementation-evidence.md`. PR #94 merged to
`main` at `48a38fd`; the `lab-7` tag, deployment, and post-deployment checks were completed under
Issue #87.

| Lab 7 criterion | Requirement / contract | Implemented code paths | Test setup | Expected outcomes | Verification evidence |
|---|---|---|---|---|---|
| LAB7-AC-01 — owner updates title/description in UI and API; values persist and respondents see them | FR-04, BR-04; SRS §§4–5; F-02 §§3.3, 3.5 | API: server/src/routes/survey.routes.ts, server/src/controllers/survey.controller.ts, server/src/services/survey.service.ts. UI: client/src/App.tsx, client/src/pages/OwnerSurveysPage.tsx, new client/src/pages/SurveyMetadataPage.tsx. Respondent display: client/src/pages/SurveyTakingPage.tsx. | Integration: reset DB and seed owner1, owner2, resp1; create owner1 PUBLISHED survey with two ordered questions/options and one response. E2E: create/publish in browser, submit once as resp1, then return as owner1. | API PATCH returns 200 and owner detail/respondent form show new values. In E2E owner chooses Edit details, saves with both fields disabled during the pending request, reloads/reopens metadata page, then respondent opens form and sees saved title/description; prior response remains readable. | STS-LAB7-01 (API, server/tests/survey-lifecycle.test.ts); STS-LAB7-06 (UI, e2e/sprint1-survey-flow.spec.ts) |
| LAB7-AC-02 — title trim/nonblank/<=120; description preserved/clearable/<=2,000 | FR-04; SRS §§4–5; F-02 §3.5 | server/src/validators/survey.validator.ts, server/src/controllers/survey.controller.ts, server/src/services/survey.service.ts | Reset a PUBLISHED owner1 fixture before each integration case; use owner1 token. Submit exact/over limits, blank title, padded title and description, null/empty description, title-only and description-only bodies. | Exact limits pass; 121/2,001 and blank title return 400 VALIDATION_ERROR; title is saved trimmed; padded description is preserved; null/empty clears description; one-field PATCH preserves the omitted field. | STS-LAB7-02, server/tests/survey-lifecycle.test.ts |
| LAB7-AC-03 — reject structural/lifecycle fields atomically and preserve history | BR-07; SRS §5; SDS §§4.4–4.5; F-02 §3.5 | server/src/routes/survey.routes.ts, server/src/controllers/survey.controller.ts, server/src/validators/survey.validator.ts, server/src/services/survey.service.ts | Record IDs/order, answer rows, response count, status and publishedAt/closesAt/closedAt on an owner1 PUBLISHED fixture. Send forbidden questions, options, mode, id, ownerId, status, createdAt, updatedAt, publishedAt, closesAt and closedAt fields individually and with valid metadata; compare snapshot around a successful metadata update too. | Invalid/mixed request returns 400 VALIDATION_ERROR and changes nothing; successful metadata update changes only title/description/updatedAt; all captured structure, answers, counts and lifecycle state remain the same. | STS-LAB7-01 and STS-LAB7-03, server/tests/survey-lifecycle.test.ts |
| LAB7-AC-04 — role, state, regression and close-race protections | BR-04, BR-07, NFR-SEC-02; SRS §§5–6; SDS §5; F-02 §3.5 | server/src/routes/survey.routes.ts, server/src/middleware/auth.middleware.ts, server/src/services/survey.service.ts; client/src/pages/OwnerSurveysPage.tsx, client/src/pages/SurveyEditorPage.tsx | Seed owner1, owner2 and resp1. Exercise owner2/respondent against owner1 PUBLISHED, then metadata PATCH on DRAFT/CLOSED. Run existing structural PUT/delete coverage as adjacent regressions in STS-F02-04/05/09/10. Deterministically interleave PATCH metadata and close in both lock orders. | Wrong role/owner gets 403; DRAFT/CLOSED metadata and PUBLISHED/CLOSED structural update/delete get 400 SURVEY_NOT_EDITABLE; draft editor/delete still work; row lock serializes close and metadata writes so a close-first order rejects metadata without changing its fields, while metadata-first completes before close. | STS-LAB7-04..05 plus adjacent STS-F02-04/05/09/10, server/tests/survey-lifecycle.test.ts |

---

## 3. Coverage and Gap Analysis

### 3.1 Coverage summary (`v1.0.0-final`)

| Requirement group | Total | Mapped | Verified (`PASS` on `v1.0.0-final`) | Partial (disclosed) |
|---|---:|---:|---:|---:|
| Functional requirements | 16 | 16 | 16 | 0 |
| Business rules | 11 | 11 | 11 | 0 |
| Non-functional requirements | 7 | 7 | 6 | 1 (`NFR-DATA-01`: Cloud Run redeploy `PASS` on `2fb799b`; DB-server restart verified locally on identical-code `d59bf963`) |
| **Total** | **34** | **34** | **33** | **1** |

- Zero requirements are silently deleted or unmapped.
- All 16 FRs, 11 BRs, and 6 of 7 NFRs have passing automated and measured verification directly on `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`).
- `NFR-DATA-01` is marked **PARTIAL** on `2fb799b`: migrations and final-release Cloud Run redeploy durability (`s7c512824-00023-77j` → `s7c512824-00024-vdw`) passed on `2fb799b`, while the database-server restart check (`nfr-data-01-local-restart.json`) was executed locally against PostgreSQL 16 on identical-code candidate `d59bf963` and not re-run on `2fb799b` / Cloud SQL. This is kept distinct from the separate `PARTIAL` DB-outage recovery probe (`ENGINEERING-FAULT-DB-01`).
- Candidate TH-044 UAT (`12 PASS / 0 FAIL / 0 BLOCKED`, `ACCEPT WITH RECORDED LIMITATIONS` on `d59bf963`), accepted Minor limitations (`TH044-F01`, `TH044-F02`), `PARTIAL` local DB-outage recovery (`ENGINEERING-FAULT-DB-01`), engineering-only 26-row UI paging, and unperformed non-mandatory screen-reader testing are explicitly disclosed in [verification.md](verification.md).

### 3.2 Approved baseline changes

| Change | Affected requirements/features | Reason | Recorded in |
|---|---|---|---|
| Added owner list/detail/update and draft-delete endpoints | FR-03, FR-04, BR-07, F-02 | The previous baseline promised editing but lacked supporting lifecycle endpoints, so the draft flow and BR-07 could not be fully tested | Part A §4; Part C API table; Part E F-02 |
| Clarified draft lifecycle coverage in FR-03 and Part B | FR-03, F-02 | F-02 already specified list, detail and draft deletion, but the requirements and traceability matrix did not identify those behaviors | Part A §4; Part B §2.1 |
| Added `AnswerOption` and `numberValue` | FR-12, F-06 | One selected option per answer cannot represent multi-select; ratings need a numeric field | Part C §2; Part A ADR-05 |
| Expanded F-06 to the nine-type question catalog and fixed type-specific answer rules | FR-12, BR-03, BR-06, F-06 | The previous baseline covered only multi-choice and rating; the expanded product needs explicit answer shapes, bounds and Sprint 2 allocation | Part A §§3–5; Part B §§1.2–1.3; Part C §§2, 8; Part D; GitHub Issues [#1](https://github.com/Snnn3/SurveyHub/issues/1) and [#9](https://github.com/Snnn3/SurveyHub/issues/9) |
| Added `SurveyEligibility` | FR-14, BR-08, F-07 | Eligibility was missing from the baseline despite the theme's Sprint 1 example | Part A §4; Part C §2 |
| Added `ResponseClaim` | BR-01, BR-10, F-05 | A nullable `respondentId` does not enforce one response per person in anonymous mode | Part C §2.4 |
| Added `User.tokenVersion` | FR-01, NFR-SEC-04, F-01 | Logout must invalidate the token, not only clear browser state | Part A ADR-02; Part E F-01 |
| Replaced the performance claim with a defined benchmark | NFR-PERF-01 | "24 tests in 2.65 s" was not a latency measurement | Part A §6; Part F §5 |
| Added `GET /api/health` | Deployment readiness | Container and cloud health checks need an unauthenticated probe | Part C API table |
| Added Docker Compose for the local application and PostgreSQL | Sprint 1 environment | Team decision: make clean-clone setup reproducible in the scaffold; keep CI/CD and GCP deployment in Lab 5 | Part C §6.3; Part D; GitHub Issue [#2](https://github.com/Snnn3/SurveyHub/issues/2) |
| Amended F-05 receipt and UI verification | FR-09, BR-05, BR-10, NFR-PRIV-01, F-05 | Link FR-09 to anonymous receipt AC/tests and separate UI rendering checks from #72 transaction integration | Part E F-05 v2; GitHub Issue [#60](https://github.com/Snnn3/SurveyHub/issues/60) |

### 3.3 Deliberate gaps and limitations

| Item | Status | Handling |
|---|---|---|
| Anonymous mode (F-05) | Sprint 2 foundations in #60 and atomic submission integrated in #72 | Anonymous publishing and submission use the integrated transaction; the respondent UI displays a privacy note and metadata-only receipt |
| Multi-choice, long text, yes/no, Likert, rating, integer and date (F-06) | Not in Sprint 1 | Sprint 2; Sprint 1 remains single-choice and short text |
| Eligibility allowlist (F-07) | Not in Sprint 1 | Empty eligibility list means all authenticated respondents; owner-managed allowlist and helper in #61; atomic submit check in #72 |
| Scheduled close (F-07) | Not in Sprint 1 | UTC deadline and derived acceptance state in #61; atomic submit-time boundary check in #72 |
| Export (F-08) | Not in Sprint 1 | Sprint 3 |
| Rate limiting, refresh tokens, password reset | Not planned | Recorded as technical debt in Part F; outside the course baseline |
| Production-scale performance | Not claimed | Only the measured read-latency target in NFR-PERF-01 |

---

## 4. Verification Evidence Format

Every VERIFIED row in Part F must contain all of the following. A row missing any field remains
PLANNED or IMPLEMENTED.

| Field | Example format |
|---|---|
| Test ID | `STS-F03-04` |
| Test file and test name | `server/tests/response-submission.test.ts` → "rejects a second submission" |
| Command | `npm test -- response-submission.test.ts` |
| Result | `PASS` / `FAIL` / `SKIPPED` |
| Counts | `10 passed, 0 failed, 0 skipped` |
| Commit | Full 40-character SHA of the assessed commit |
| Version | `v0.1.0-sprint1` |
| Evidence location | Terminal output page/screenshot in Part F |

NFR rows additionally record the measurement, target and observed value. For example:

| NFR | Target | Observed | Result |
|---|---|---|---|
| NFR-PERF-01 | p95 < 300 ms | `<measured>` ms over 50 requests | `<PASS/FAIL>` |

---

## 5. Cross-Document Consistency Checks

Before the D1 PDF is compiled, the team must confirm:

- [ ] Every FR in Part A appears in section 2.1.
- [ ] Every BR in Part A appears in section 2.2.
- [ ] Every NFR in Part A appears in section 2.3.
- [ ] Every Sprint 1 AC has a matching STS in Part E.
- [ ] Every STS in Part E appears in this matrix.
- [ ] Every endpoint in Part C has a contract in Part E.
- [ ] Every feature in this inventory appears in Part D.
- [ ] No status is VERIFIED without real evidence in Part F.
- [ ] GitHub Issues [#1–#7](https://github.com/Snnn3/SurveyHub/issues) match this feature allocation and actual acceptance criteria.
- [ ] Compose local environment work is represented in Issue [#2](https://github.com/Snnn3/SurveyHub/issues/2); cloud deployment and CI/CD remain Lab 5 scope.
