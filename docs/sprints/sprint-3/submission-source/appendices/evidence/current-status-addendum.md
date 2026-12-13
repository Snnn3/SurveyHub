# Sprint 3 final-delivery evidence addendum

**Prepared:** 13 December 2026 (Asia/Bangkok; includes the TH-044 UAT-S3-02 retest)
**Repository snapshot:** `sprint-3-staging` at `d59bf963abea40a15b573be0d0fd675ce5e04a70`
**Purpose:** Reconcile the dated Issue #103/#104 source documents with CI, local and independent candidate verification on `d59bf963`, the TH-044 candidate acceptance, and timestamped live GCP checks. This addendum does not claim final-release acceptance or deployment.

## Latest staging CI

- Workflow run: https://github.com/Snnn3/SurveyHub/actions/runs/48542559255
- Job `test-and-docker`: **success** on exact source SHA `d59bf963abea40a15b573be0d0fd675ce5e04a70` (10 December 2026).
- `npm run typecheck`: passed for server and client.
- `npm test`: **18 suites / 144 tests passed**. The suite includes the Sprint 1-3 21-route security matrix and atomic response-submission assertions.
- `npm run test:e2e`: **10 passed, 4 skipped**. The skipped cases are opt-in screenshot-capture journeys under `e2e/d2-demo-evidence.spec.ts`; they are not enabled by the standard command. F-08 charts/export/identified-response journey and anonymous/non-owner rejection journey both passed.
- Production client/server build, deployment-helper safety checks, and Docker production-container build passed.
- The workflow ran in CI with an isolated `surveyhub_test` database; production/shared demo data was not used by CI.

## Local isolated verification on exact candidate SHA (`d59bf963`) - 11 December 2026

Executed in a detached clean checkout of `d59bf963abea40a15b573be0d0fd675ce5e04a70` against an isolated disposable PostgreSQL 16 Docker container (`postgres:16-alpine`):

- `npm run prisma:generate --prefix server && npm run typecheck`: **PASS** (server and client).
- `npm run test:components --prefix client`: **20 passed, 0 failed, 0 skipped** (`174.0 ms`), closing the prior `6fe1bbd` component-suite currency gap on `d59bf963`.
- `npm test`: **18 suites / 144 tests passed** (`71.897 s`, isolated `surveyhub_test`).
- `npm run test:e2e`: **10 passed, 4 skipped** (`28.0 s`), plus client/server production build.
- `bash -n deploy/*.sh && bash deploy/tests/test_deploy_safety.sh && python3 -m unittest discover -s deploy/tests -v`: **PASS** (`2/2` Python tests OK).
- `D2_EVIDENCE_DIR=... npx playwright test e2e/d2-demo-evidence.spec.ts`: **4 passed, 0 failed** (`11.0 s`), generating `d2-f06-authoring.png`, `d2-f06-persisted-summary.png`, `d2-f07-eligibility-saved.png`, `d2-f07-ineligible-respondent.png`, `d2-f07-forbidden-role.json`, `d2-f08-csv-summary.png`, `d2-f08-csv-output.png`, `d2-sprint1-receipt-reloaded.png`, and `d2-sprint1-owner-summary.png`.
- Sprint 3 F-08 program demonstrations and backend API access/rule checks (`appendices/evidence/d3-f08-access-and-rule-denials.json`):
  - `d3-f08-charts-and-export.png`: owner summary charts & CSV/JSON controls on identified survey.
  - `d3-f08-response-browser.png`: owner-only paginated `Individual Responses` view (`resp1@survey.local`, `resp2@survey.local`).
  - `d3-f08-anonymous-browser-disabled.png`: anonymous survey raw response browser blocked (`Individual responses disabled`).
  - API denial status captures: `401 TOKEN_REQUIRED` (unauthenticated `/responses`), `403 FORBIDDEN_ROLE` (respondent `/summary`), `403 FORBIDDEN_OWNERSHIP` (non-owner `/export?format=json` and `/responses`), `403 ANONYMOUS_RAW_RESPONSES_DISABLED` (owner anonymous `/responses`), `400 MISSING_REQUIRED_QUESTIONS` (empty required submission), and HTTP `200` anonymous JSON export confirming sentinel text and respondent email omitted.
- **NFR-PERF-01 (`npm run bench:read --prefix server`)**: **PASS** on `d59bf963` (`appendices/evidence/nfr-perf-01.json`) — 50 sequential authenticated reads of `GET /api/surveys/:id/form` (`MULTI_CHOICE`, `LONG_TEXT`, `YES_NO`, `LIKERT`, `RATING`, `INTEGER`, `DATE`): **p50 3.425 ms, p95 8.478 ms (target < 300 ms), p99 40.319 ms** (Node `v26.5.0`, PostgreSQL `16.15`, Apple M2 / darwin arm64).
- **NFR-DATA-01 local container restart durability (`appendices/evidence/nfr-data-01-local-restart.json`)**: **PASS locally** on `d59bf963` — synthetic receipt (`e6023619-3518-459f-bb3c-d9903c090914`) returned HTTP `200` with identical SHA-256 (`804a64bb81b08ac92586a26c509a757ca1308061f05280bab1c8db16ebea2cbe`) before restart, after API process restart, and after `docker restart` of PostgreSQL 16 + API process restart. (Does not substitute for final Cloud Run `v1.0.0-final` post-deployment restart verification.)

## Candidate deployment and live GCP outage check

- Source SHA: `d59bf963abea40a15b573be0d0fd675ce5e04a70`
- Cloud Run tag: `uat-sprint3-d59bf963` (a service tag, not a Git release tag)
- Serving revision used for UAT-01 through UAT-S3-01: `s7c512824-00023-hoj`.
- Image digest: `sha256:96251c1bd590dc1a4288159e3da07aa23de40f1680f801447e22f036d6f963c1`
- Candidate URL: https://uat-sprint3-d59bf963---s7c512824-4d7hbszvwq-as.a.run.app
- UAT-S3-02 retest URL: https://uat-s3-02-retest---s7c512824-4d7hbszvwq-as.a.run.app/login
- TH-044 reports that TH-019 redeployed the same source commit at 19:50:56 ICT on 12 December 2026, from revision `s7c512824-00023-hoj` to `s7c512824-uat-261212125051-14878`. Revision identity and time are attributed to the TH-019 operator record because the app does not show a build ID. This is a candidate-tagged revision; it is not a Git release tag.
- Migration job execution `s7c512824-migrate-c6vlc` succeeded on 10 December 2026; read-only `curl` smoke checks passed on 10 December 2026.
- **11 December 2026 live availability re-check (~17:01–17:02 UTC+7) — BLOCKER:**
  - Browser checks on `https://uat-sprint3-d59bf963---s7c512824-4d7hbszvwq-as.a.run.app` (`/api/health`, `/api/surveys`, `/api/auth/me`, `/login`) returned **HTTP `500` / `503` Server Error**; `curl` to default URL `https://s7c512824-4d7hbszvwq-as.a.run.app/api/health` (`s7c512824-00020-m8d`) also returned **HTTP `500` Server Error**.
  - Read-only GCP inspection confirmed `gcloud billing projects describe cpe-se-course-2026` -> `billingEnabled: false` (`billingAccounts/01E876-B8176A-45B927`), Cloud Run error log at `2026-12-11T10:01:50Z` -> `The request failed because billing is disabled for this project.`, and Cloud SQL instance `s7c512824-pg` in state `STOPPED` (`activationPolicy: NEVER`).
- **11 December 2026 later read-only availability re-check (20:47 UTC+7):** `GET /api/health` on the candidate returned HTTP 200 with `success: true`, `status: ok`, and `database: up`; the Student Cloud home page returned HTTP 200. This was only a liveness check and was superseded for current candidate availability by the UAT-S3-02 run below.
- **12 December 2026 UAT-S3-02 retest:** TH-044 reports health HTTP 200 and that the same saved survey/receipt state remained unchanged between the 18:33:15 +07:00 before-state and 19:54:59 +07:00 after-state, across the redeployment at 19:50:56 +07:00. The old/new revision identities are attributed to TH-019's operator message, not independently observed in the UI. Detailed report and evidence are preserved under `docs/sprint3/appendices/evidence/th044-uat-s3-2026-12-12/`.

## Release/UAT state

- Issue #103 was closed on 13 December 2026 for the completed 12-case candidate UAT and defect/debt register. TH-044 supplied results for run `TH044-SH-20261211-0300`. Menelaus122 (TH-044) requested the run and supplied credentials privately; the report states a Claude Code agent executed the browser/API steps with Playwright and that the tester made the acceptance decision. Source SHA: `d59bf963abea40a15b573be0d0fd675ce5e04a70`; image digest: `sha256:96251c1bd590dc1a4288159e3da07aa23de40f1680f801447e22f036d6f963c1`. Run window: 11 Dec 2026 02:39:30 to 12 Dec 2026 19:55:00 UTC+7. Outcomes: **12 PASS, 0 FAIL, 0 BLOCKED, 0 SKIPPED**. Tester decision: **ACCEPT WITH RECORDED LIMITATIONS**.
- UAT-S3-02 passed: before-state at 18:33:15 +07:00; operator-reported redeploy at 19:50:56 +07:00; after-state at 19:54:59 +07:00; health 200 and saved data unchanged. Revisions were old `s7c512824-00023-hoj` and new `s7c512824-uat-261212125051-14878`. The exact tested source commit remained `d59bf963abea40a15b573be0d0fd675ce5e04a70`.
- Historical findings TH044-EX-01, EX-02, and EX-03 were retested PASS on this candidate. On 13 December 2026, TH-019 accepted TH044-F01 (both save buttons show “Saving…” together, with no reported data loss) and TH044-F02 (generic validation message, while malformed email/past deadline remain correctly rejected) as documented Minor limitations for this course submission. Both remain unfixed. This is the project-owner disposition; it is separate from TH-044's independent tester decision.
- UAT coverage: TH-044 did not run the response browser with more than 25 respondents or use a screen reader. Separate engineering evidence covers the 26-response UI paging check (`F08-UI-PAGING-26`), the earlier one-page-transition/terminal-Next check with three synthetic responses (STS-S3-07, `limit=2`), concurrent-submission/database assertions in candidate CI, local API/PostgreSQL restart durability (`nfr-data-01-local-restart.json`), and controlled local fault injection (`ENGINEERING-FAULT-DB-01`, partial; recovery beyond five short health probes was not tested). Screen-reader use remains untested. A direct DB-row snapshot of TH-044's Cloud Run test records after redeployment is unavailable because the tester reports those records were closed/deleted; UAT-S3-02 compared the records through the app.
- The latest received result sheet and its 76 evidence files are preserved under `docs/sprint3/appendices/evidence/th044-uat-s3-2026-12-12/`. The report states it contains no password or token and that synthetic test data were closed or deleted after testing.
- **Supplemental engineering verification on 13 December 2026 (not independent UAT):** `F08-UI-PAGING-26` used 26 synthetic responses in an isolated PostgreSQL 16 test database on the production-built `d59bf963` app. The UI showed 25 rows on page 1 and 1 row on page 2; Next, Previous, order, terminal Next state, and return-to-page-1 were verified with no missing or duplicate row. Screenshots, JSON result, and the Playwright test source are included in the evidence package.
- **Controlled local database-failure check (`ENGINEERING-FAULT-DB-01`):** stopping the disposable PostgreSQL container just before submission returned HTTP 500, retained the answer in the form, and created no response row. After PostgreSQL was restored, the same API process returned HTTP 503 on five health probes. Restarting the API process restored health (HTTP 200); retry returned HTTP 201 and one persisted response row with the original answer. This is local engineering evidence only; it does not establish Cloud Run recovery behavior. The evidence JSON and reproduction script are included in the evidence package.
- **Screen reader and partner-record limits:** no screen-reader run is recorded; the Final Delivery handout does not name a screen-reader run as a required artifact. TH-044's old Cloud Run rows cannot be queried now because its report says the synthetic data were closed/deleted. The new direct-row assertion is for a separate local synthetic record. The final-release Cloud Run durability gate remains open under #104.
- (Separate product) TH-019's completed UAT for TH-044_P5 Approval Flow is for the partner team's product, not SurveyHub.
- Issue #104 is open. Pull request #116 (`release/104-final-delivery` to `main`) is still an open draft. PR #121, which added the safe candidate redeploy workflow for UAT-S3-02, was merged on 12 December 2026; it does not release the candidate to `main`.
- No `v1.0.0-final` tag, final main deployment, or Cloud Run post-final-release restart/redeployment durability record is present.
- The seven-point timestamp index and YouTube link are recorded in Part E: https://youtu.be/X7dhwYUT4pc (title: *SE Final Presentation*). The watch page opens from the supplied link and is marked non-public; runtime is 3:58. Both students appear together. The recording displays the UAT-S3-02 candidate URL/revision; the project owner confirms it uses the same code set as the intended release and no product-code changes followed recording. The video is retained as provided; record final deployment metadata separately after release.

## Remaining evidence required before submission

1. **Complete final release and deployment (`Issue #104`)**: update `PR #116` from `sprint-3-staging`, rerun final CI on the exact release commit, obtain teammate approval, merge to `main`, create immutable tag `v1.0.0-final`, deploy via `Deploy SurveyHub`, and verify final-release smoke plus Cloud Run post-deploy durability (`NFR-DATA-01`). Candidate UAT-S3-02 does not substitute for this final-release check.
2. **Record the final deployment details in Part E (`Issue #106`)**: the existing 3:58 two-student video, candidate URL, and timestamp index are documented. Per the project owner's disposition, retain the video unchanged because the code set is the same and no product-code changes followed recording. After #104 releases, add the final tag, deployed URL and revision separately; the recorded URL/revision difference remains disclosed.
3. **Complete the second student's AI-use declaration (`Part B §2.5`)**: Worawut's statement is now included. Chanon Lhumsa-ard must confirm and add their own AI-use statement before team submission; TH-044's Claude Code disclosure remains separate.

TH-044's independent run remains 12/12 with its reported scope limits: it did not cover screen-reader use or the response browser with more than 25 responses. TH-019 separately ran the 26-response UI paging check and controlled local database-failure check described above; these are engineering verification, not independent UAT. After the local database returned, the API returned HTTP 503 during five probes at 500 ms intervals; the API was then restarted, so longer same-process recovery was not tested. No direct DB-row snapshot of TH-044's Cloud Run records after redeployment exists because those records were later closed/deleted. The earlier billing/Cloud SQL outage remains an operational observation separate from this controlled local fault injection. Final Cloud Run post-release durability still needs to be checked after #104's release.
