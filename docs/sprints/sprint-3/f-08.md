# Part H — F-08 Analytics, Response Browsing, and Export Contract

- **System:** SurveyHub — Review, Feedback, and Survey System
- **Feature:** F-08 — Rich analytics, response browsing, and export (Sprint 3)
- **Issue:** [#63 — Define contract and deliver tested CSV export progress](https://github.com/Snnn3/SurveyHub/issues/63)
- **Requirements:** FR-10, FR-13, FR-16, BR-11; privacy interaction with FR-11 and BR-10
- **Status:** Accepted and released in `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`, merged via PR #116 on 13 December 2026). Contract reviewed and merged in PR #83; owner CSV merged in PR #84 (`cdab697`); owner JSON merged in PR #110 (Issue #99); identified response browser merged in PR #111 (Issue #100); charts and export controls merged in PR #112 (Issue #101); Sprint 1–3 security matrix and F-08 E2E journeys merged in PR #113 (Issue #102); shared export aggregation refactor merged in PR #117; 26-response UI pagination engineering test merged in PR #122.
- **Baseline:** `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`); originally drafted against `sprint-2-staging` (`99ca1f60d1e0503fd93e6135794b3955a3934c2e`)
- **Related documents:** [feature inventory](../../features.md), [SRS](../../srs.md), [traceability](../../traceability.md), [system design](../../system-sds.md), [verification](../../verification.md), [F-05 contract](../sprint-2/f-05.md), [F-06 contract](../sprint-2/f-06.md), [Issue #9](https://github.com/Snnn3/SurveyHub/issues/9), [Issue #60](https://github.com/Snnn3/SurveyHub/issues/60), [Issue #67](https://github.com/Snnn3/SurveyHub/issues/67), [Issue #72](https://github.com/Snnn3/SurveyHub/issues/72), [Issue #99](https://github.com/Snnn3/SurveyHub/issues/99), [Issue #100](https://github.com/Snnn3/SurveyHub/issues/100), [Issue #101](https://github.com/Snnn3/SurveyHub/issues/101), [Issue #102](https://github.com/Snnn3/SurveyHub/issues/102)

> This contract is the source of truth for F-08. All Sprint 3 implementation slices (PRs #84, #110, #111, #112, #113, #117, #122) were reviewed by a teammate, merged into `sprint-3-staging`, and released to `main` in PR #116 (`v1.0.0-final`, `2fb799b605061ea2948ff6892d3fc4933280a94a`). Final requirement-to-verification status is tracked in [traceability.md](../../traceability.md).

## 1. Scope and ownership

F-08 gives a Survey Owner charts for their own survey, a paginated browser for identified responses, and CSV/JSON downloads. The authenticated owner can inspect raw responses and respondent identity only for an identified survey they own. Anonymous surveys use aggregate charts and aggregate-only exports through F-08: no raw response, raw text, respondent identity, response ID, claim, or answer-to-person link appears in anonymous exports or the response browser.

| Requirement | F-08 behavior |
|---|---|
| FR-10 | Presents the owner’s aggregate summary as type-appropriate charts; F-04 remains the source of aggregate counts and statistics. |
| FR-13 | Owner downloads CSV or JSON for their own survey. Identified mode exports raw responses; anonymous mode exports aggregates only. |
| FR-16 | Owner browses individual response content and respondent identity only for their own identified survey. |
| BR-11 | Aggregates and anonymous exports contain no respondent identity. Identified raw export/browsing is the sole exception and is restricted to the owning Survey Owner. |
| FR-11 / BR-10 | F-05 owns anonymous unlinkability and response-independent claims. F-08 must not add or infer a claim-to-response link. |
| FR-12 | Use all nine question types in the current F-06 catalog and its typed answer representation. |

F-08 does not add survey, question, answer, response, or claim persistence; change submission; modify claim retention; or expose response data to respondents through new routes. Exports are generated on demand and do not write application records or create retained export files. Existing submission and receipt behavior remains under F-05/F-06/#72.

### 1.1 Recorded source clarification

The SRS BR-11 sentence could be read to prohibit identity fields from every export, while SRS §5.1 explicitly permits identity in an identified raw export to its owner. This contract adopts the more specific §5.1 rule and narrows BR-11 wording: identity is allowed only in the owner’s identified raw export and identified response browser; it is never present in aggregates or anonymous output. Issue #63 further narrows the older SDS §7.2 anonymous-export wording: F-08 anonymous exports are aggregate-only and do not include the unlinked text that the F-05 summary may show. The SRS and SDS wording is amended in the same change as this contract, before behavior changes.

| Decision | Reason | Effect |
|---|---|---|
| Include respondent identity in an identified raw export only for its owner | Resolves the general BR-11 sentence against the explicit SRS §5.1 access table | Raw export is mode-specific; aggregate data never carries identity |
| Anonymous export is aggregate-only, without unlinked text | Follows Issue #63’s explicit acceptance criterion | F-05 summary behavior is unchanged; anonymous export is stricter |
| Keep CSV as the only runtime deliverable in this Issue #63 slice | Issue #63’s two-stage scope | JSON, charts, and response browsing remain planned and are not claimed done |

Aggregate-only output prevents explicit identity fields and response links; it does not prevent inference from sparse counts plus outside knowledge. This issue does not add a minimum-cell threshold or statistical noise because existing summary contracts expose exact counts. If the product must protect against inference, record and review that policy before implementing exports.

## 2. Roles, permissions, and API behavior

Every F-08 endpoint requires a valid authenticated JWT. Role and ownership checks happen before reading nested response/answer data. The owner must own the requested survey. Do not return survey, response, answer, claimant, or identity data in an authorization error.

| Surface | Caller | Result |
|---|---|---|
| `GET /api/surveys/:id/summary` | Owner of the survey | Existing aggregate summary DTO, extended only as required by §3.1; no respondent or response identifiers |
| `GET /api/surveys/:id/responses` | Owner of an identified survey | Paginated identified raw responses, including respondent details and typed answers |
| `GET /api/surveys/:id/export?format=csv` | Owner of own survey | CSV download using the mode-specific schema in §4 |
| `GET /api/surveys/:id/export?format=json` | Owner of own survey | JSON download using the mode-specific schema in §5 |
| Response browser/export, wrong role | Authenticated non-owner role | `403 FORBIDDEN_ROLE`; no private data |
| Response browser/export, another owner’s survey | Authenticated Survey Owner | `403 FORBIDDEN_OWNERSHIP`; no private data |
| Anonymous response browser | Owner of an anonymous survey | `403 ANONYMOUS_RAW_RESPONSES_DISABLED`; no response or answer data |
| Any F-08 surface | Missing, malformed, expired, or revoked token | `401` using the existing auth error code; no private data |
| Any F-08 surface | Unknown survey | `404 NOT_FOUND` |
| Export | Missing/unsupported `format`; malformed pagination input | `400 VALIDATION_ERROR`; no private data |

The existing summary endpoint remains the chart data source; no separate chart endpoint is added. It preserves F-06 question order and typed summary shapes. For integer questions, its summary DTO includes `integerCounts: [{ value, count }]`, sorted numerically ascending (empty when unanswered), alongside `numberStats`; this is the minimum additional aggregate needed to render observed-value bars. Every non-text distribution chart displays a bucket percentage to two decimal places, computed as `count / answeredCount * 100`; this is presentation-only for integer and date charts, whose anonymous CSV percentage cells remain empty under §4.2. A chart displays `answeredCount` and survey `totalResponses`. When `answeredCount` is zero, configured buckets remain visible, an empty-state message is shown, and no percentage division is performed. The response browser uses keyset pagination ordered by `submittedAt ASC, responseId ASC` and the existing success envelope:

```http
GET /api/surveys/:id/responses?limit=25
GET /api/surveys/:id/responses?limit=25&cursor=<nextCursor>
```

`limit` is optional, defaults to 25, and must be an integer from 1 through 100. `cursor` is omitted for the first page and otherwise is the exact `nextCursor` string returned by the previous page. The cursor is an opaque base64url encoding of the ordering tuple `{ "submittedAt": "<ISO-8601 UTC>", "responseId": "<UUID>" }`; clients must not construct or interpret it. The server applies a strict tuple-after comparison, fetches up to `limit + 1` rows, and returns at most `limit` items.

The successful response is `200` with `{ "success": true, "data": { "items": [...], "nextCursor": "<opaque cursor>" } }`. `data.items` contains the identified response items described below. `data.nextCursor` is the cursor for the last returned item only when an additional row exists; otherwise it is `null`, including on an empty result. A client shows **Next** only when `nextCursor` is non-null, sends it as the next request’s `cursor`, and retains the cursor used for each page to support **Previous**. Every page repeats authentication, role, ownership, and identified-mode checks. A malformed cursor or a limit outside 1–100 returns `400 VALIDATION_ERROR` before response data is read.

Identified response items contain `responseId`, `submittedAt`, `respondent` (`id`, `fullName`, `email`), and `answers`. Each answer contains `questionId`, `order`, `prompt`, `questionType`, and `value` in the typed representation defined in §3.2. Unanswered optional questions appear with `value: null`. The browser orders answers by `question.orderIndex ASC, question.id ASC` and presents pending, empty, page navigation, and safe error states. It does not display anonymous responses or claims.

Use the existing error envelope and stable codes. `401`, `403`, `404`, and `400` responses contain no private survey or response fields. A failed read does not mutate survey, response, answer, or claim data.

## 3. Data and analytics

### 3.1 Chart definitions

The charts are rendered from the owner summary DTO, never from respondent identity or claim data. Counts include all submitted responses applicable to the question. An unanswered optional question does not count as an answer. Each chart displays its question’s `answeredCount` and the survey’s `totalResponses` so the denominator is visible.

| Question type | Chart and deterministic order | Count and percentage |
|---|---|---|
| `SINGLE_CHOICE` | One bar per configured option, in option order; zero-count options remain visible | Count per selected option; percentage is `count / answeredCount * 100`, rounded to two decimals |
| `MULTI_CHOICE` | One bar per configured option, in option order; zero-count options remain visible | Count per selection; percentage uses `answeredCount` as denominator, so totals may exceed 100% |
| `YES_NO` | Two bars in `Yes`, `No` order | Count and percentage among answered questions |
| `LIKERT` | Five bars in the F-06 label order: Strongly disagree, Disagree, Neither agree nor disagree, Agree, Strongly agree | Count and percentage among answered questions |
| `RATING` | Five bars for integer values 1–5, including zero-count buckets | Count and percentage among answered questions; show F-06 count/average/min/max stats |
| `INTEGER` | One bar per observed integer, numeric ascending; no invented ranges or bins | Exact-value count and percentage of `answeredCount` to two decimals; show F-06 count/average/min/max stats |
| `DATE` | One bar per observed date, ascending `YYYY-MM-DD` | Count and percentage among answered questions to two decimals; no time-zone conversion |
| `SHORT_TEXT`, `LONG_TEXT` | No distribution chart | Show answered count and F-06’s unlinked text summary in both modes; anonymous mode never links text to a response or person |

If `answeredCount` is zero, show an empty-state message and no `NaN`/infinite percentages; bucketed questions keep their configured zero-count buckets. Multi-choice percentages can sum above 100% by definition. The chart must not infer identities from aggregate values or add cross-question joins.

### 3.2 Answer value shapes

Use the current F-06 question and answer types; do not add a migration for F-08. The browser and identified JSON use these values:

| Type | `value` |
|---|---|
| `SINGLE_CHOICE`, `YES_NO`, `LIKERT` | `{ optionId, label }` |
| `MULTI_CHOICE` | Array of `{ optionId, label }`, ordered by question option order |
| `SHORT_TEXT`, `LONG_TEXT` | String, preserving stored text |
| `RATING`, `INTEGER` | JSON number |
| `DATE` | Date-only `YYYY-MM-DD` string |
| Unanswered optional question | `null` |

The current supported catalog is `SINGLE_CHOICE`, `MULTI_CHOICE`, `SHORT_TEXT`, `LONG_TEXT`, `YES_NO`, `LIKERT`, `RATING`, `INTEGER`, and `DATE`. A future type requires an F-06/F-08 contract update before it can be exported; no type is silently omitted.

## 4. CSV schemas and serialization

CSV is UTF-8 without a byte-order mark, uses CRLF record terminators and RFC 4180 quoting, and has one header row even when there are no response rows. A field containing comma, double quote, CR, or LF is enclosed in double quotes; an internal double quote is doubled. Other Unicode is preserved as UTF-8. CSV column order and row order are fixed. Files are named `survey-<surveyId>-identified.csv` or `survey-<surveyId>-aggregate.csv`; no survey title or user input is used in the filename.

For a text cell whose first non-space/tab character is `=`, `+`, `-`, or `@`, or whose first character is a tab, CR, or LF, prefix an apostrophe before CSV quoting to prevent spreadsheet formula execution. Apply this only to text cells (including prompts, labels, names, emails, and text answers), not numeric or date cells. Persisted values are unchanged. Tests must verify this transform and all CSV escaping cases.

### 4.1 Identified raw CSV

The exact header is:

```text
survey_id,survey_title,response_id,submitted_at,respondent_id,respondent_full_name,respondent_email,question_id,question_order,question_prompt,question_type,text_value,number_value,date_value,selected_options_json
```

There is one row for every `(response, survey question)` pair, including an unanswered optional question. Rows sort by `submitted_at ASC, response_id ASC`, then `question_order ASC, question_id ASC`. Survey and respondent fields repeat per row. `submitted_at` is ISO 8601 UTC; `question_order` is the stored zero-based order index; `question_type` is the exact enum name. `text_value` is populated only for short/long text; `number_value` only for rating/integer; `date_value` only for date; all are empty for other types or unanswered questions. `selected_options_json` is a compact JSON array of `{ "optionId": "…", "label": "…" }` in option order for choice, yes/no and Likert answers; it is `[]` for unanswered option questions and empty for non-option question types. Empty typed values use empty cells, not the strings `null` or `undefined`.

A survey with no responses produces the header only. This schema includes the respondent identity because it is a raw export of an identified survey; it is unavailable for an anonymous survey.

### 4.2 Anonymous aggregate CSV

The exact header is:

```text
survey_id,survey_title,question_id,question_order,question_prompt,question_type,metric,bucket_value,count,answered_count,total_responses,percentage,average,minimum,maximum
```

This export has one row for each aggregate bucket defined in §3.1. Choice options and rating values include zero-count buckets; integer and date types contain one row per observed value, sorted numerically or by date. For a text question, use one row with `metric=answered_count`, empty `bucket_value`, and `count=answered_count`; never export text answers. When an integer or date question has no answers, emit one zero-count row with an empty bucket. When a text question has no answers, emit its zero-count row. `average`, `minimum`, and `maximum` follow F-06 statistics and are empty where not applicable or when no numeric answer exists. `total_responses` repeats the survey total. Percentage follows the rules below.

For choice and rating buckets, `percentage` is `count / answered_count * 100`, rounded to two decimals, as in §3.1. It is empty when `answered_count=0`. For integer and date bucket rows, and the text-question `answered_count` row, `percentage` is always empty; these types have no percentage distribution in the F-06 summary contract. Number statistics repeat on each applicable integer/rating bucket row and remain empty for other types.

The anonymous CSV may contain survey/question IDs, prompts, configured option labels, and aggregate values. It must not contain a respondent/user/claim ID, response ID, raw text answer, per-response timestamp, or any field that links an answer to a person or response. No respondent identity is included in aggregate rows for an identified survey either.

## 5. JSON schemas

JSON downloads use UTF-8, `application/json; charset=utf-8`, and `schemaVersion: 1`. Object property order is not significant; arrays use the same deterministic question, response, and option orders as CSV. Unknown properties are not added to the v1 contract without a contract revision.

### 5.1 Identified raw JSON

```json
{
  "schemaVersion": 1,
  "survey": { "id": "<surveyId>", "title": "<title>", "mode": "IDENTIFIED" },
  "responses": [
    {
      "responseId": "<responseId>",
      "submittedAt": "<ISO-8601 UTC>",
      "respondent": { "id": "<userId>", "fullName": "<name>", "email": "<email>" },
      "answers": [
        { "questionId": "<questionId>", "order": 0, "prompt": "<prompt>", "questionType": "<enum>", "value": "<typed value or null>" }
      ]
    }
  ]
}
```

`answers` contains one item per survey question, ordered by question order; optional unanswered values are `null`. Typed values use §3.2. `responses` sort by submitted timestamp ascending then response ID ascending. Identified JSON is specified for full F-08 but is not part of the CSV-only runtime slice in Issue #63.

### 5.2 Anonymous aggregate JSON

```json
{
  "schemaVersion": 1,
  "survey": { "id": "<surveyId>", "title": "<title>", "mode": "ANONYMOUS" },
  "totalResponses": 0,
  "questions": [
    {
      "questionId": "<questionId>", "order": 0,
      "prompt": "<prompt>", "questionType": "<enum>", "answeredCount": 0,
      "options": [], "ratingDistribution": [], "numberStats": null,
      "integerCounts": [], "dateCounts": []
    }
  ]
}
```

Only properties relevant to a type are present. Choice types use `options: [{label,count,percentage}]` in option order; rating uses all five `ratingDistribution: [{value,count}]` buckets and F-06 `numberStats`; integer uses ascending exact `integerCounts: [{value,count}]` and `numberStats`; date uses ascending `dateCounts: [{date,count}]`; text uses `answeredCount` only. Empty arrays are used for a type’s empty distribution and `numberStats` is `null` when no numeric answer exists. This schema never includes `textAnswers`, raw answers, respondent or response identifiers, claims, or response-to-person links. Anonymous JSON was not part of Issue #63’s CSV slice; its runtime is tracked separately by Issue #99.

With no responses, identified JSON returns `responses: []` and anonymous JSON returns `totalResponses: 0` and `questions: []`, including when the survey has configured questions, as required by Issue #99. For a survey that has responses, every configured question remains present; unanswered choice/rating questions retain their configured zero-count buckets, integer/date distributions are empty when there are no answers, and `numberStats` is `null` when there are no numeric answers. A survey with no questions also has `questions: []`. These are successful `200` exports, not errors.

## 6. User interface states

The owner’s results page shows the aggregate summary and type-appropriate charts. It offers **Browse responses** only for an identified survey, and CSV/JSON export controls for either mode. Anonymous download labels explicitly say **aggregate only** and **no raw text**. An anonymous summary may show F-06’s unlinked text answers, without a response or person link. The raw browser displays respondent identity and typed answer values only for an identified survey. Anonymous mode never renders an individual response row, identity, receipt, response ID, or claim information.

The page provides loading, no-responses/empty-chart, pagination, download-in-progress, and safe error states. A denied or failed request clears protected content from that view. Respondent-facing pages gain no F-08 browsing or export controls. Controls are not a security boundary; server authorization is required for every request.

## 7. Acceptance criteria and status tracking

Statuses mean: **PLANNED** — specified but no runtime behavior claimed; **IMPLEMENTED** — code exists; **TESTED** — required checks were actually run and passed for a recorded revision; **ACCEPTED** — teammate approval and merge are recorded. Advancing a status requires the evidence and revision to be recorded in the implementation PR. Each criterion below records its slice verification revision and is released in `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`, PR #116); full requirement-to-verification results are tracked in [traceability.md](../../traceability.md).

| ID | Observable outcome | Verification | Current status |
|---|---|---|---|
| **AC-S3-01** | Only an authenticated owner can export their own survey as CSV or JSON; output profile follows survey mode; invalid format is rejected safely. | STS-S3-01, STS-S3-06 | TESTED — JSON role, ownership, authentication, unknown survey and format checks at `dfc3242` |
| **AC-S3-02** | Identified CSV contains the exact header and a deterministically ordered row for every response/question pair, with typed values for all nine supported types. | STS-S3-01, STS-S3-02 | TESTED — identified CSV at `8d742b7` |
| **AC-S3-03** | Anonymous CSV is aggregate-only, contains no raw text, identity, user/response/claim IDs or answer-to-person linkage, and includes defined zero-count buckets. | STS-S3-03, STS-S3-04 | TESTED — anonymous CSV at `8d742b7` |
| **AC-S3-04** | CSV is valid UTF-8/RFC 4180, preserves Unicode, safely escapes commas/quotes/newlines/empty/long values, and neutralizes formula-starting text without changing persisted data. | STS-S3-02 | TESTED — CSV serialization at `8d742b7` |
| **AC-S3-05** | Identified and anonymous JSON follow the v1 schemas, use typed values and deterministic array ordering, and apply the same identity boundary as CSV. | STS-S3-05 | TESTED — both modes and all nine types at `dfc3242` |
| **AC-S3-06** | The owner can browse paginated raw responses only for their own identified survey; every page has stable ordering and complete typed answers. | STS-S3-07, STS-S3-08 | TESTED — identified response browser API & UI at `3e82815` (Issue #100) |
| **AC-S3-07** | Respondents, wrong-role users, non-owners, and owners of anonymous surveys cannot retrieve raw response data; errors disclose no private data and read failures do not mutate records. | STS-S3-06, STS-S3-08 | TESTED — response browser security matrix & anonymous block at `3e82815` (Issue #100) |
| **AC-S3-08** | F-08 presents the FR-10 owner aggregate summary as charts using the type-specific definitions in §3.1, deterministic ordering and safe empty states; text answers are never charted, and raw text is excluded from anonymous CSV/JSON exports. | STS-S3-09 | TESTED — charts, integer buckets and anonymous export privacy at `506e697` (Issue #101); component/API/full regression checks passed |
| **AC-S3-09** | Empty surveys and surveys with zero answers produce the defined empty/header-only output and zero-count aggregates without invalid percentages. | STS-S3-04, STS-S3-05, STS-S3-10 | TESTED — JSON empty/no-response at `dfc3242`, CSV at `8d742b7`, and chart empty states at `506e697` |
| **AC-S3-10** | Export and browsing create no persistent export files or new response/claim records and do not alter survey data. | STS-S3-11 | TESTED — CSV at `8d742b7`, JSON at `dfc3242`, response browsing at `3e82815` (Issue #100) |
| **AC-S3-11** | Issue #63’s runtime progress is reported as the tested owner CSV slice only; JSON, charts, and complete response browsing remain planned unless their criteria are implemented and verified separately. | PR/revision evidence against this status table | ACCEPTED — CSV-only #63 (#84), JSON #99 (#110), response browser #100 (#111), charts/controls #101 (#112), security/E2E #102 (#113), export refactor (#117), and 26-row paging (#122) were each reviewed/merged separately and released in `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`, PR #116) |

## 8. Software test specification

All automated API/database cases use the dedicated `surveyhub_test` database and reset it with the existing test setup. Seed owner A, owner B, respondent A, respondent B; identified and anonymous surveys; and one question/answer for each of the nine supported types. Include empty and zero-answer surveys. Use response fixtures with known ordering timestamps and IDs. Tests do not use the production or shared demo database.

| Test ID | Level | Setup and action | Expected result |
|---|---|---|---|
| **STS-S3-01** | Unit + API + DB | Owner A exports an identified survey as CSV with responses covering all question types; repeat with the same database state. | Exact header; each response/question pair appears once; typed columns are populated correctly; row order is stable; persisted rows are unchanged. |
| **STS-S3-02** | Unit | Serialize values containing comma, quote, CR/LF, Unicode, empty value, long text, and formula-starting text; parse the generated CSV. | RFC 4180 fields round-trip except the documented formula-neutralization prefix; Unicode/long text remain valid; no value creates an extra cell/row or executable formula; database content is unchanged. |
| **STS-S3-03** | API + DB | Owner A exports an anonymous survey as CSV with text, choices, rating/integer, date, and receipt/claim fixtures. | Aggregate schema only; no response/user/claim IDs, text answers, timestamps, or answer/person links; bucket ordering/counts match the fixtures; percentages exist only for choice/rating buckets and are blank for integer/date/text rows; DB unchanged. |
| **STS-S3-04** | Unit + API | Export identified and anonymous surveys with no responses, zero-answer questions, and empty survey data. | Identified CSV has only its header when no response rows exist; anonymous CSV has defined zero-count rows; no invalid percentages; no private fields. |
| **STS-S3-05** | API + DB | Export both modes as JSON with all nine types, an unanswered optional question, and an anonymous text answer. | Exact v1 mode-specific structure; identified typed values and deterministic arrays; anonymous JSON contains counts only and no raw text or identity/response/claim fields; DB unchanged. |
| **STS-S3-06** | API security matrix | Call exports and response browser with missing, malformed, expired, and revoked tokens; respondent role; owner B against owner A; and owner A against an anonymous survey. | `401` for invalid authentication, `403` for forbidden role/ownership and anonymous raw browse; error envelope contains no survey/answer/person data; reads leave DB unchanged. |
| **STS-S3-07** | API + DB + UI | Owner A requests the first page with `limit=2` from exactly three responses: R1 has `submittedAt=2030-01-01T10:00:00Z` and ID `00000000-0000-4000-8000-000000000001`; R2 and R3 both have `submittedAt=2030-01-01T10:01:00Z` and IDs `00000000-0000-4000-8000-000000000002` and `00000000-0000-4000-8000-000000000003`. Owner A requests the next page with the returned `nextCursor`. | Each `200` uses `{success:true,data:{items,nextCursor}}`; page one contains R1 then R2, so the cursor boundary falls inside the timestamp tie; page two contains R3. This proves the cursor compares both submittedAt and responseId. The next request passes the cursor unchanged, final `nextCursor` is `null`, the UI hides/disables Next, and all three responses appear exactly once. |
| **STS-S3-08** | API security | Use unknown survey IDs, invalid cursor/limit/format, respondent role, and owner B. | `404`, `400`, or `403` as specified; safe error envelope; no private body and no DB mutation. |
| **STS-S3-09** | API + UI | Render every type with configured, zero, and populated summary buckets; request the owner summary for populated, unanswered, and empty integer questions. | Bars/labels follow §3.1; choices, rating, integer and date buckets are deterministically ordered; percentages use answeredCount and two decimals; multi-choice may total over 100%; integer DTO counts are ascending; empty states have no `NaN`/infinity; text has no chart. |
| **STS-S3-10** | API + UI | Read charts, CSV, JSON, and browser for an empty survey with no questions, a survey with configured questions but no responses, and a response with every optional answer omitted. | Identified JSON has `responses: []` when no response exists; anonymous JSON has `totalResponses: 0` and `questions: []` for any survey with no responses, per Issue #99. When a response exists but all answers are omitted, configured questions and zero-count buckets remain present; CSV and chart empty states match their contracts; no identity leakage or invalid numeric values. |
| **STS-S3-11** | API + DB | Snapshot survey, response, answer, and claim counts/values, then request all allowed exports and pages. | All persisted state is byte-for-byte/logically unchanged; no export/cache rows or files are created. |
| **STS-S3-12** | Issue #63 CSV slice | Run the focused CSV tests and full required regression suite on the implementation revision. | Record commands, actual output, and revision in the PR; claim only AC-S3-01..04 and 09..11 that the implementation and evidence support. |

## 9. Definition of done and staged delivery

### Stage 1 — contract review (PR #83, merged)

- Link FR-13, FR-16, BR-11, FR-11/BR-10, F-05 and F-06; define all F-08 behavior and privacy boundaries in this document.
- Review the BR-11/SRS §5.1 and anonymous SDS §7.2 wording changes with a teammate before any CSV runtime change.
- Keep F-08 implementation status planned. This contract PR alone does not close Issue #63.

### Stage 2 — owner CSV progress (a follow-up PR after Stage 1 merges)

- Start from the updated active staging branch and use the exact reviewed CSV schema and privacy rules.
- Implement the authenticated owner CSV export only. Keep JSON, chart UI, and response browser planned.
- Add focused serializer/API/database tests for all supported question types, empty data, ordering, escaping, mode privacy, ownership, and no state changes.
- Run the issue-planned typecheck/build/regression tests, record actual commands, results, and commit SHA; make no pass claim for a check that did not run.
- PR #84 was reviewed and approved by a teammate before merging into `sprint-2-staging` at `cdab697d82dc60bc7884e3b915f2dbb42815d123`. [Issue #64](https://github.com/Snnn3/SurveyHub/issues/64) records the release-candidate revision and check results.
- Mark only evidenced ACs IMPLEMENTED/TESTED/ACCEPTED. Do not describe F-08 as complete while JSON, charts, or response browsing remain unimplemented/unverified.

### Stage 3 — owner JSON export (Issue #99; implementation recorded at `dfc3242`)

- Added `GET /api/surveys/:id/export?format=json` to the existing owner export route and service. CSV behavior is unchanged; JSON downloads are generated on demand without writing survey, response, answer, claim, or export records.
- JSON follows §5.1 and §5.2 for all nine typed values, deterministic response/question/option order, and anonymous aggregate-only output. Issue #99’s `questions: []` no-response result was recorded in contract revision 0.3 before runtime changes; configured zero-count buckets remain present when responses exist.
- Verification on `dfc3242`: `npm test -- tests/survey-export.test.ts` passed (1 suite, 8 tests); `npm run typecheck` and `npm run build` passed; `npm test` passed (17 suites, 141 tests). All tests use `surveyhub_test`.
- TDD evidence: the focused suite failed before implementation at test-only revision `bb7251f` (5 failed, 3 passed because JSON format was rejected); it passed on implementation revision `dfc3242` (8 passed). Include these revisions and the focused/full regression results in the PR body.

## 10. Revision history

| Revision | Date | Change | Status |
|---|---|---|---|
| 0.1 | 2026-11-28 | Initial F-08 contract for Issue #63; defines mode-aware privacy, API/UI, chart, CSV/JSON and response-browser behavior; records source clarifications and CSV-only delivery gate. | Reviewed and merged in PR #83 |
| 0.2 | 2026-11-28 | Recorded the tested owner CSV slice at `8d742b7`; JSON, charts, and response browsing remain planned. | CSV implementation merged by teammate-approved PR #84 |
| 0.3 | 2026-12-01 | Recorded the Issue #99 plan and clarified that anonymous JSON has `questions: []` when there are no responses before runtime changes. | Contract clarification before implementation |
| 0.4 | 2026-12-01 | Recorded the JSON implementation and verified AC-S3-01, AC-S3-05, and AC-S3-09 at `dfc3242`; response browsing remains planned under AC-S3-10. | Implemented and tested in the Issue #99 feature branch |
| 0.5 | 2026-12-01 | Review follow-up keeps the combined export-and-browsing AC-S3-10 planned until browsing is implemented; the verified export-only portion remains documented. | Full AC-S3-10 is still incomplete |
| 0.6 | 2026-12-04 | Recorded tested identified response browser API and UI (AC-S3-06, AC-S3-07, and full AC-S3-10) at `3e82815` for Issue #100. | Pending teammate review on `sprint-3-staging` |
| 0.7 | 2026-12-04 | Recorded Issue #101's pre-implementation plan: use the existing summary route, add ascending `integerCounts` to its DTO, and display two-decimal percentages on non-text distribution charts; verification plan is recorded on Issue #101. | Runtime behavior and AC-S3-08 remain planned until evidence is recorded |
| 0.8 | 2026-12-04 | Recorded Issue #101 charts/export-control UI and existing summary DTO integer buckets at `46f9182`; component suite (20 tests), focused summary API suite (8 tests), full server regression (144 tests), typecheck and build passed. | Pending teammate review on `sprint-3-staging` |
| 0.9 | 2026-12-05 | Addressed PR #112 review feedback: restored the F-06 date empty state, fixed the RATING fixture, keyed choice buckets by option ID, clarified anonymous labels and integer/date chart percentages, and made affected E2E count selectors exact. Verified component suite (20), E2E (8 passed, 4 skipped), full server regression (144), typecheck, and build at `506e697`. | Pending teammate review on `sprint-3-staging` |
| 1.0 | 2026-12-13 | All F-08 implementation and verification PRs (#84, #110, #111, #112, #113, #117, #122) reviewed, merged to `sprint-3-staging`, and released to `main` in PR #116 (`v1.0.0-final`, `2fb799b605061ea2948ff6892d3fc4933280a94a`). | Accepted and released in `v1.0.0-final` |
