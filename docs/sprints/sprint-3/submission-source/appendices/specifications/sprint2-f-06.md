# Part E - F-06 Expanded Question Types

**System:** SurveyHub - Review, Feedback, and Survey System\
**Feature:** F-06 - Expanded question types (Sprint 2)\
**Issue:** [#9 - Shared contract, cross-layer integration and acceptance](https://github.com/Snnn3/SurveyHub/issues/9)\
**Status:** Contract approved and merged in PR #74; the seven expanded question types were implemented in PR #80. Atomic submission integration followed in PR #82; Sprint 2 release verification remains under Issue #64.\
**Baseline:** sprint-2-staging at ac2ae8ff5780cb1e1f1da1c199a7aaf89e686519\
**Related documents:** [SRS](../../srs.md), [feature inventory](../../features.md), [traceability](../../traceability.md), [system design](../../system-sds.md), Sprint 1 contracts [F-02](../sprint-1/f-02.md), [F-03](../sprint-1/f-03.md), and [F-04](../sprint-1/f-04.md)

> This contract specifies behavior and test expectations. It does not claim the Sprint 2 types are implemented or verified. Sprint 1 currently supports single-choice and short text; preserve those request, response, persistence, and summary shapes.

## 1. Scope and traceability

F-06 adds seven question types across authoring, respondent forms, submission, persistence, receipts, and owner summaries. The existing nine-type catalog includes the Sprint 1 single-choice and short-text types.

| Requirement | F-06 application |
|---|---|
| FR-10 | Extend the owner aggregate summary for F-06 values; keep the Sprint 1 summary fields stable. |
| FR-12 | Owners author and respondents answer all seven Sprint 2 types; persisted answers retain their type and appear in the owner summary. |
| BR-03 | Validate required answers, exact value shape, question-owned options, text length, numeric bounds, and date-only values. |
| BR-04 | Authoring and summary reads remain owner-only. |
| BR-06 | Reject an invalid question structure before publishing. |
| BR-11 | Summary output contains no respondent identity or response-to-person link. |
| NFR-SEC-02 | Forbidden role and ownership requests return 403 without survey or summary data. |
| NFR-PERF-01 | The existing target applies to the F-06 form: p95 below 300 ms over 50 sequential reads on Node.js 20+ and PostgreSQL 16+ on the same machine. After the F-06 form DTO is implemented, update server/scripts/benchmark-read.ts so its synthetic published survey has one question of each seven F-06 types. Run npm run bench:read --prefix server and record p50/p95/p99, versions, environment, and the generated JSON result. |
| NFR-DATA-01 | Persist answers using relational constraints and typed answer columns; preserve submitted values across application/database restarts. |
| NFR-PRIV-01 | Where F-06 runs on an anonymous survey, F-06 output adds no identity link; F-05 and #72 own anonymous claim and transaction enforcement. |

In-scope implementation work is tracked in #67 for all seven F-06 types and #72 for response transaction integration. F-05 foundations remain in #60, and #61 owns both F-07 eligibility and scheduled-close policies. The former #68-#70 F-06 lanes were consolidated into #67, and #62 was consolidated into #61; those closed issues are duplicates and have no separate implementation ownership. File upload, matrix/grid questions, skip logic, and new survey lifecycle states are out of scope.

## 2. Shared question catalog and configuration

Question configuration uses the existing authoring names: prompt, questionType, isRequired, orderIndex, and options. Type-specific fields are minSelections/maxSelections for multi-choice and numberMin/numberMax for integer. Unused type-specific fields are omitted from requests and stored as null where the existing schema requires a value.

Option labels are trimmed, non-empty, at most 200 characters, and unique case-insensitively within a question. User-configured choice questions retain the existing maximum of 20 options. Persisted and returned options include id, label, and orderIndex.

| Type | Author configuration | Respondent value | Persistence |
|---|---|---|---|
| SINGLE_CHOICE (Sprint 1) | At least 2 configured options; retain current limits and behavior. | Exactly one selectedOptionIds entry. | One AnswerOption relation. |
| SHORT_TEXT (Sprint 1) | No options or F-06 configuration. | textValue; trim before validation and persistence; maximum 2,000 characters. | Answer.textValue. |
| MULTI_CHOICE | 2-20 configured options; minSelections and maxSelections are required integers; 1 <= minSelections <= maxSelections <= option count. | A distinct list of question-owned selectedOptionIds. When present, its length is within the configured inclusive bounds. | One Answer row and one AnswerOption relation per selected option. |
| LONG_TEXT | No options or numeric configuration. | textValue, trimmed; maximum 10,000 characters. | Answer.textValue. |
| YES_NO | No owner-editable options. The server supplies exactly Yes then No. | Exactly one selectedOptionIds entry for one of the two question-owned fixed options. | One AnswerOption relation. |
| LIKERT | No owner-editable options. The server supplies the ordered labels Strongly disagree, Disagree, Neither agree nor disagree, Agree, Strongly agree. | Exactly one selectedOptionIds entry for one of the five question-owned fixed options. | One AnswerOption relation. |
| RATING | Fixed scale 1 through 5; no options or configurable bounds. | numberValue is an integer from 1 through 5. | Answer.numberValue. |
| INTEGER | Optional numberMin and numberMax are inclusive integer bounds. Each may be absent; if both are present, numberMin <= numberMax. | numberValue is a whole number and respects every configured bound. | Answer.numberValue. |
| DATE | No options or numeric configuration. | dateValue is a real calendar date in YYYY-MM-DD form, with no time or zone. | Answer.dateValue in the existing PostgreSQL DATE column. |

A required question must have a valid value. An optional unanswered question is omitted from the answers array. If an optional text value is blank after trimming, it is treated as unanswered. If an answer is submitted, it must satisfy the same type-specific value and configured bounds as a required answer. A configured multi-choice minimum applies whenever an answer is supplied.

When creating or updating a draft, validate F-06 type-specific configuration before writing: reject fields that do not apply to the selected type, malformed or missing multi-choice bounds, contradictory integer bounds, invalid option labels, and any non-canonical fixed-scale configuration with 400 VALIDATION_ERROR. Publishing revalidates the complete survey, including non-empty prompts, question/option counts, type configuration, and existing prompt/option limits; an invalid structure returns 400 INVALID_QUESTION_STRUCTURE.

## 3. DTOs and API shapes

All endpoints use the existing JSON envelope from the SRS. Request objects remain strict: unknown properties are rejected. IDs are UUID strings. Questions and options are ordered by orderIndex, then id as the stable tie-breaker already used by the API.

### 3.1 Authoring request

POST /api/surveys and PUT /api/surveys/:id retain their existing full-survey request. Each question adds only the configuration fields that apply to its type.

    {
      "title": "Course feedback",
      "description": null,
      "questions": [
        {
          "prompt": "Which topics were useful?",
          "questionType": "MULTI_CHOICE",
          "isRequired": true,
          "options": [{"label": "Testing"}, {"label": "Design"}, {"label": "Teamwork"}],
          "minSelections": 1,
          "maxSelections": 2
        },
        {
          "prompt": "What should change?",
          "questionType": "LONG_TEXT",
          "isRequired": false,
          "options": []
        },
        {
          "prompt": "Would you recommend the course?",
          "questionType": "YES_NO",
          "isRequired": true
        },
        {
          "prompt": "Rate the course",
          "questionType": "RATING",
          "isRequired": true
        },
        {
          "prompt": "How many labs did you attend?",
          "questionType": "INTEGER",
          "isRequired": false,
          "numberMin": 0,
          "numberMax": 12
        },
        {
          "prompt": "What date did you attend?",
          "questionType": "DATE",
          "isRequired": false
        }
      ]
    }

This example is illustrative and omits a LIKERT question. For YES_NO and LIKERT, clients send the question type and no editable options; the server creates the canonical options. Existing SINGLE_CHOICE requests and SHORT_TEXT requests remain valid without any F-06 fields.

The owner-only `GET /api/surveys/:id` detail and the successful `PUT /api/surveys/:id` response use the existing F-02 full-survey shape. Their questions and options are ordered by `orderIndex`, then `id`. F-06 detail includes `minSelections`/`maxSelections` for MULTI_CHOICE, `numberMin`/`numberMax` for INTEGER, and the canonical ordered options for YES_NO and LIKERT. Reloading the editor returns the last successfully saved values and order; other types add no configuration fields.

### 3.2 Respondent form

GET /api/surveys/:id/form remains respondent-only and returns the existing survey metadata plus ordered questions. Each question retains id, prompt, questionType, isRequired, orderIndex, and options. It additionally returns minSelections/maxSelections for MULTI_CHOICE or numberMin/numberMax for INTEGER when configured. Fixed YES_NO and LIKERT options appear as ordinary ordered options with server IDs. The form endpoint does not return answers, respondents, or summary data.

The form question DTO uses UUID strings for id and option ids, strings for prompt/labels, the QuestionType enum for questionType, booleans for isRequired, integers for orderIndex and configured bounds, and an ordered options array of {id, label, orderIndex}. Unused type-specific bounds are omitted. The response renders these fields without adding persisted answers.

### 3.3 User interface controls

| Type | Owner editor | Respondent form |
|---|---|---|
| MULTI_CHOICE | Editable ordered option list plus required integer min/max fields and relationship validation. | Labeled checkbox group; show selection feedback and enforce min/max before submit. |
| LONG_TEXT | Distinct type choice from SHORT_TEXT; no options or bounds. | Labeled textarea with a 10,000-character limit and required/trimmed validation feedback. |
| YES_NO | Fixed Yes/No options displayed read-only in that order. | Labeled radio group with Yes then No. |
| LIKERT | Fixed five labels displayed read-only in the contracted order. | Labeled radio group in the same order. |
| RATING | Fixed scale with no author-configurable range. | Labeled single-select scale containing only integers 1 through 5. |
| INTEGER | Optional integer minimum and maximum fields. | Labeled numeric input with step 1 and configured min/max when present. |
| DATE | No additional question configuration. | Labeled calendar-date input; send its unchanged YYYY-MM-DD value. |

All controls use visible labels and keyboard navigation, consistent with Shared UI states and Accessibility and usability conventions in the [system design](../../system-sds.md). The server remains authoritative. The owner summary presentation renders the type-specific aggregates in Section 3.5 and does not attach answer rows to respondent identities. It shows a loading skeleton while fetching, a safe error banner on API failure, a 403 access-denied view without summary data, an empty state when there are no responses, and question rows for partially answered surveys without dividing by zero.

The owner editor shows a pending state while loading `GET /api/surveys/:id` and while saving with `PUT /api/surveys/:id`; it prevents another save while that request is pending. A successful save replaces the saved baseline with the returned detail. A `400 VALIDATION_ERROR` shows safe field/question feedback and keeps the edited values in the editor; the last valid persisted draft remains unchanged. A server error or network failure shows safe feedback and keeps the edited values. The editor offers a reload of the saved draft; it fetches the current detail and replaces local edits only after the owner confirms discarding them, so an unknown save outcome can be reconciled without silent input loss.

### 3.4 Submission request and receipt

POST /api/surveys/:id/responses keeps the existing answers array and uses exactly one value field for each submitted answer:

    {
      "answers": [
        {"questionId": "<uuid>", "selectedOptionIds": ["<option-uuid>", "<option-uuid>"]},
        {"questionId": "<uuid>", "textValue": "A detailed comment"},
        {"questionId": "<uuid>", "numberValue": 4},
        {"questionId": "<uuid>", "dateValue": "2026-11-20"}
      ]
    }

selectedOptionIds is the existing Sprint 1 field and remains an array: SINGLE_CHOICE, YES_NO, and LIKERT require exactly one distinct ID; MULTI_CHOICE requires the configured number of distinct IDs. LONG_TEXT uses textValue, RATING and INTEGER use numberValue, and DATE uses dateValue. Do not accept mixed value fields, duplicate question IDs, duplicate option IDs, options from another question, fractional numeric values, or timestamp/date-time strings.

Successful submission remains HTTP 201 with responseId, surveyId, submittedAt as an ISO 8601 UTC timestamp, and the existing success message. GET /api/surveys/:id/responses/:responseId remains the respondent's own receipt. For Sprint 1 types, its answer entries retain the existing questionId, prompt, questionType, textValue, selectedOptionIds, and selectedOptions fields and their current values. F-06 adds numberValue for RATING and INTEGER, and dateValue for DATE; choice types continue to use selectedOptionIds and selectedOptions. Date receipt values are serialized as YYYY-MM-DD, never as an instant. No receipt change may expose another respondent's data.

While the submission request is pending, the respondent form shows progress and prevents a second submit. For `400 INVALID_ANSWER` or `400 MISSING_REQUIRED_QUESTIONS`, it shows safe question-level feedback and preserves every entered answer so the respondent can correct it. For `409 DUPLICATE_SUBMISSION` and `400 SURVEY_NOT_ACCEPTING_RESPONSES`, keep the existing F-03 safe messages and retain entered values. A server error or network failure shows a safe retry message and keeps all entered values visible. Only a confirmed `201` transitions to the receipt; do not clear answers before that response.

### 3.5 Owner summary DTO

GET /api/surveys/:id/summary remains owner-only. The existing top-level surveyId, title, description, status, mode, totalResponses, createdAt, and questions fields stay stable. Every question keeps questionId, prompt, questionType, and answeredCount. The type-specific fields are:

| Type group | Summary fields |
|---|---|
| SINGLE_CHOICE, MULTI_CHOICE, YES_NO, LIKERT | options: optionId, label, count, percentage. Percentage is count divided by this question's answeredCount, rounded to two decimals; when answeredCount is zero, percentage is 0. Multi-choice percentages may sum above 100%. |
| SHORT_TEXT, LONG_TEXT | textAnswers: trimmed non-empty strings with no respondent or response identifiers. |
| RATING | numberStats: count, average, min, max; ratingDistribution: buckets for each integer from 1 through 5, including zero-count buckets. |
| INTEGER | numberStats: count, average, min, max. |
| DATE | dateCounts: date and count entries sorted by date ascending. |

For numberStats, count equals answeredCount; average is rounded to two decimal places and min/max are the observed submitted values. When count is zero, average, min, and max are null. dateCounts is empty when no answer exists. Choice options still appear with zero counts. optionId is a UUID string, label is a string, count is an integer, and percentage is a JSON number. numberStats has integer count, numeric-or-null average, and integer-or-null min/max. ratingDistribution is an ordered array of integer value/count pairs; dateCounts is an array of YYYY-MM-DD date/count pairs. textAnswers is an array of strings. The summary never includes respondent name, email, user id, response id, or a response-to-person link. These rules apply to both identified and anonymous surveys; anonymous mode's additional claim/receipt restrictions are governed by F-05.

## 4. Validation, errors, and persistence boundaries

The API continues to return the standard error envelope: success=false and error with stable code, safe message, and optional details. Never include SQL, stack traces, submitted secrets, or another respondent's data.

| Condition | HTTP and code | Observable details |
|---|---|---|
| Malformed authoring field or unknown request property | 400 VALIDATION_ERROR | Existing field-level validation details; no write. |
| Invalid F-06 draft configuration submitted by the owner | 400 VALIDATION_ERROR | Safe field/question details; the last valid draft remains unchanged. |
| Invalid question configuration at publish | 400 INVALID_QUESTION_STRUCTURE | Safe field/question details; publish does not occur. |
| Wrong answer field, wrong value type, unknown question, duplicate question/option, foreign option, invalid bound, invalid date, or over-limit text | 400 INVALID_ANSWER | Safe field-level details; no response, claim, or answer is written. |
| Required answer missing after considering submitted answers | 400 MISSING_REQUIRED_QUESTIONS | questionIds contains every missing required question; no response, claim, or answer is written. |
| Respondent has already submitted a response | 409 DUPLICATE_SUBMISSION | Existing F-03 safe message; no second response is written. |
| Respondent calls owner authoring or summary endpoint | 403 FORBIDDEN_ROLE | Keep the code in the API error envelope for clients. In the F-06 owner UI, show the generic message `Access denied`; do not display the raw code or identify the required role. No survey or summary data is rendered. |
| Non-owner reads or mutates another owner's survey/summary | 403 FORBIDDEN_OWNERSHIP | Error only; no survey/summary data. |
| Unknown survey identifier | 404 NOT_FOUND | No private record data. Unknown question and option identifiers in a submitted answer return 400 INVALID_ANSWER as specified above. |
| Survey is not accepting responses | 400 SURVEY_NOT_ACCEPTING_RESPONSES | Existing F-03 behavior. |

Required text values are checked after trimming. SHORT_TEXT retains the 2,000-character limit; LONG_TEXT is limited to 10,000 characters. Numeric inputs must be JSON numbers that are finite integers; bounds are inclusive. A date must match YYYY-MM-DD and represent a valid Gregorian calendar date (including leap-year rules). It is stored and returned as a date-only value without local-time conversion.

The current schema at baseline ac2ae8f already contains the nine QuestionType enum values, minSelections, maxSelections, numberMin, numberMax, Answer.textValue, Answer.numberValue, Answer.dateValue mapped to PostgreSQL DATE, and AnswerOption for selected choices. The contract therefore expects no schema migration. Before implementation, if analysis finds these fields differ on the current staging head or cannot represent the contract, pause that behavior change, update the SDS and issue #9 with the proposed schema/migration plan, and get review first. Do not add respondent identity to F-06 summary DTOs.

## 5. Authorization and cross-lane ownership

| Surface | Caller | Boundary |
|---|---|---|
| Create, edit, publish a draft | Authenticated SURVEY_OWNER | The owner can change only their own DRAFT survey. Existing published-survey immutability and lifecycle errors remain in force. |
| Respondent form, submit, own receipt | Authenticated RESPONDENT | Role and survey lifecycle/eligibility/deadline policies are enforced server-side. |
| Summary | Authenticated SURVEY_OWNER | Owner must own the survey; authorize before querying nested answer data. No private summary fields are returned on denial. |

Each implementation lane owns only the files and behavior assigned by its issue. These are the shared seams:

| Issue | Contracted seam and ownership |
|---|---|
| #60 | F-05 anonymous configuration and response-independent claim/privacy policy. F-06 passes typed validated answers; it does not add identity to answers or summary output. |
| #61 | Owns both F-07 eligibility and scheduled-close configuration/policies plus isolated decision helpers; it has no response/claim/answer write responsibility. The former #62 deadline-helper lane was consolidated into this issue. |
| #67 | Owns the complete seven-type F-06 implementation: question-structure and answer validation, type-aware summary API, owner editor, respondent form, and owner summary UI. Validation accepts question definitions and submitted answer DTOs, returns normalized typed answers or the contract error, and performs no database writes. Summary serialization follows Section 3.5 and authorizes the owner before reading aggregate answer data. The former #68-#70 lanes were consolidated into this issue. |
| #72 | Sole owner of response.service.ts and submission transaction. It loads current question definitions, calls #67 validation, composes the #60/#61 policy decisions inside the transaction, and persists the normalized typed values only after every gate accepts. Rejection leaves no response, claim, or answer. |

The #60 and #61 helper contracts remain in their own F-05/F-07 contract documents. This F-06 contract defines only their integration boundary with #72; it does not redefine their policy inputs, outputs, or user settings.

## 6. Acceptance criteria

| AC | Observable outcome | Verification |
|---|---|---|
| AC-F06-01 | Each of the seven Sprint 2 types can be authored in a draft, returned by the form API, answered, submitted, and persisted using the contracted representation. | STS-F06-01, STS-F06-02 |
| AC-F06-02 | Multi-choice accepts only distinct options owned by the question and enforces configured inclusive minimum/maximum selections. | STS-F06-03 |
| AC-F06-03 | Long text accepts at most 10,000 characters; a required value cannot be blank after trimming. | STS-F06-04 |
| AC-F06-04 | Yes/no accepts exactly one of the fixed Yes and No options. | STS-F06-05 |
| AC-F06-05 | Likert accepts exactly one of the five ordered labels defined in Section 2. | STS-F06-05 |
| AC-F06-06 | Rating accepts only integer values from 1 through 5. | STS-F06-06 |
| AC-F06-07 | Integer answers respect configured inclusive minimum and maximum bounds when present. | STS-F06-07 |
| AC-F06-08 | Date answers accept valid YYYY-MM-DD calendar dates and persist without a time or time-zone shift. | STS-F06-08 |
| AC-F06-09 | Owner summary reports choice counts/percentages, unlinked short/long text, rating/integer count/average/min/max, rating distribution, and date counts, with no respondent identity. | STS-F06-09, STS-F06-10, STS-F06-11, STS-F06-16 |
| AC-F06-10 | Owner detail/save round-trips all ordered F-06 configuration. Load/save pending states are shown; invalid saves provide safe feedback, preserve the editor draft, and leave the last valid persisted draft unchanged. Server/network failures preserve the editor draft until the owner confirms reloading the saved detail. | STS-F06-17 |
| AC-F06-11 | Respondent submission shows pending, validation, server/network, duplicate-submission, and closed-survey states; every failed submission retains entered answers and shows the existing F-03 message where defined; only confirmed success transitions to the receipt. | STS-F06-18, STS-F06-20 |
| AC-F06-12 | When an F-06 owner UI receives `403 FORBIDDEN_ROLE`, it shows the generic `Access denied` message and no protected survey or summary data. It never displays the raw error code or identifies the required role; the API continues returning `FORBIDDEN_ROLE` to clients. | STS-F06-16, STS-F06-19 |

## 7. Software test specification

All database tests use the dedicated test database from the repository workflow, never the seeded development database. These are planned checks; no result is claimed by this contract. Unit tests verify pure validation/formatting. Integration tests exercise authenticated HTTP routes and inspect database state. E2E tests exercise the owner-to-respondent-to-summary flow in a browser.

| Test ID | AC | Level | Setup and input | Action | Expected outcome |
|---|---|---|---|---|---|
| STS-F06-01 | AC-F06-01 | E2E | Owner account; empty draft; one question of each of the seven types with valid configuration. | Create/edit and publish the survey; respondent opens the form, submits one valid answer per type, reloads the receipt; owner opens summary. | Every control and DTO matches Sections 2-3; HTTP submission succeeds; receipt preserves each value; summary reports each answer; exactly one response and its typed answers persist. |
| STS-F06-02 | AC-F06-01 | Integration + DB | Published survey with all seven types and valid values at representative boundaries. | POST responses, then query the dedicated test DB and GET the own receipt. | Choice IDs persist through AnswerOption, text through textValue, numeric values through numberValue, and date through DATE; receipt values match input without shifting the date. |
| STS-F06-03 | AC-F06-02 | Unit + Integration | Multi-choice with 3 options and bounds 1..2; try 1, 2, and 0, 3, duplicate, and foreign option IDs; also try min 0, min greater than max, and max greater than option count in a draft save. Prepare an invalid complete draft for publish. | Save each invalid draft configuration; submit each answer case; attempt to publish the invalid complete draft. | Valid boundaries pass; invalid answers return 400 INVALID_ANSWER; invalid draft configuration returns 400 VALIDATION_ERROR and leaves the saved draft unchanged; invalid publish returns 400 INVALID_QUESTION_STRUCTURE and leaves status DRAFT. |
| STS-F06-04 | AC-F06-03 | Unit + Integration | Required and optional LONG_TEXT questions; try blank/whitespace, 10,000, and 10,001 characters; run Sprint 1 SHORT_TEXT at 2,000 and 2,001. | Submit the values and inspect the receipt/database. | Required blank is rejected; 10,000 and 2,000 pass; 10,001 and 2,001 fail with INVALID_ANSWER; stored text is trimmed; optional blank is unanswered. |
| STS-F06-05 | AC-F06-04, AC-F06-05 | Unit + Integration | YES_NO canonical options Yes/No; LIKERT canonical ordered five labels; try every valid value plus unknown, duplicate, and altered/reordered author options. | Attempt publish and submit valid/invalid choices. | Only canonical configuration publishes; each valid choice passes; unknown/duplicate values and altered fixed options are rejected with the applicable 400 code; fixed option order is preserved. |
| STS-F06-06 | AC-F06-06 | Unit + Integration | RATING question; values 1, 5, 0, 6, 1.5, and string "5". | Submit each value and inspect persisted numberValue. | 1 and 5 pass as integers; all other values return 400 INVALID_ANSWER; no invalid value is persisted. |
| STS-F06-07 | AC-F06-07 | Unit + Integration | INTEGER questions with no bounds, min only, max only, and both bounds; test each bound, just outside, a fraction, and contradictory min/max authoring. | Validate configuration and submit values. | Unbounded whole numbers pass; inclusive bounds pass; out-of-bound, non-integer, and contradictory config fail with 400; rejected values create no writes. |
| STS-F06-08 | AC-F06-08 | Unit + Integration | DATE values 2024-02-29, 2025-02-29, 2026-02-30, month 13, and timestamp 2026-11-20T00:00:00Z; run persistence under a non-UTC process timezone. | Submit values, read the stored PostgreSQL DATE, and retrieve receipt. | Only real YYYY-MM-DD dates pass; stored and returned valid date remains the same calendar date under the non-UTC process timezone; invalid values return 400 INVALID_ANSWER and are not stored. |
| STS-F06-09 | AC-F06-09 | Integration + DB | Responses with mixed/partial answers across all types, including multi-choice, short/long text, ratings, integers, and repeated dates. | GET summary as survey owner. | answeredCount and option counts match DB; percentages use answeredCount and two-decimal rounding; rating distribution includes 1-5; numeric count/average/min/max and date counts match; text is unlinked; no identity or response IDs appear. |
| STS-F06-10 | AC-F06-09 | Integration | One survey with zero responses and one with partial optional answers. | GET each summary as owner. | HTTP 200; zero counts, empty text/date lists and zero-count choice options are present; numeric average/min/max are null at count zero; no division by zero or missing question rows. |
| STS-F06-11 | AC-F06-09 | Integration (role, ownership, privacy) | Existing survey with private typed answers; call as respondent and as a different owner. | GET form/summary and attempt another owner's authoring route. | Wrong role or owner receives 403 with no survey/summary/private answer data; database state is unchanged. Anonymous-mode output also satisfies F-05/NFR-PRIV-01. |
| STS-F06-12 | AC-F06-01 through AC-F06-08 | Integration (transaction) | One valid respondent and one published survey; submit malformed type-specific values, missing required answers, and invalid policy inputs. | Submit through the #72 transaction. | Each rejection returns its contract status/code and leaves no response, claim, or answer; one fully valid submission commits all typed answers atomically. |
| STS-F06-13 | AC-F06-01, AC-F06-09 | Regression | Existing Sprint 1 single-choice and short-text fixtures and flows. | Run the existing F-02, F-03, F-04 API/database tests and Sprint 1 E2E journey. | Existing authoring payloads, 2,000-character limit, response/receipt fields, choice/text summaries, authorization, and duplicate rules remain unchanged. |
| STS-F06-14 | AC-F06-01, NFR-DATA-01 | Manual integration / durability | A valid response containing all seven F-06 answer types is stored in the dedicated test database and its receipt is retrievable. | Restart the API and PostgreSQL without deleting the test database volume; query typed answer rows and GET the same respondent receipt. | The response, typed values, and receipt survive both restarts unchanged; the test touches only the dedicated test database. |
| STS-F06-15 | AC-F06-01, NFR-PERF-01 | Performance | After GET /api/surveys/:id/form returns the F-06 DTO, update the synthetic fixture in server/scripts/benchmark-read.ts to create one published survey with one question of each seven F-06 types, valid options, and bounds; use the dedicated surveyhub_test database. | Run npm run bench:read --prefix server; update the script's JSON workload metadata to describe the seven-type fixture instead of its current single-choice label. The existing script performs 50 sequential authenticated form reads and writes docs/evidence/nfr-perf-01.json. | All 50 requests return 200 and measured p95 is below 300 ms; record p50/p95/p99, Node/PostgreSQL versions, environment, workload, command, and JSON output. Confirm the JSON workload label matches the measured seven-type survey. This is planned; do not claim a result before running it. |
| STS-F06-16 | AC-F06-09, AC-F06-12 | Component + integration (summary UI) | Owner summary page with requests returning loading, API failure, 403 FORBIDDEN_ROLE (including a required-role value in the mock error details), zero-response, and partially answered payloads. | Render each state; inspect accessible UI and DOM for private data, error codes, and required-role details. | Loading skeleton; safe error banner; the 403 view shows `Access denied` without summary data, `FORBIDDEN_ROLE`, or the required role; empty state for zero responses; partial questions render with zero answeredCount and no division by zero. |
| STS-F06-17 | AC-F06-10 | Component + integration | Owner has a draft with one question of each F-06 type, ordered options, multi-choice bounds, integer bounds, and canonical fixed options. | Observe detail loading; save valid configuration; GET the detail again as after reload; submit an invalid draft; then simulate a server/network failure while the editor contains unsaved changes and choose the saved-draft reload action. | Loading/save pending states are visible and prevent duplicate saves; saved question/type/option order and all applicable bounds round-trip exactly; invalid save returns 400 VALIDATION_ERROR with safe feedback, keeps editor values, and leaves persisted draft unchanged; server/network failure shows safe feedback and keeps editor values; the editor asks before discarding them, then GETs current persisted detail and replaces local values only after confirmation. |
| STS-F06-18 | AC-F06-11 | Component + API mock | Respondent has entered valid answers for all seven F-06 types. | Hold a submit request pending. In separate component scenarios, return 400 INVALID_ANSWER, 400 MISSING_REQUIRED_QUESTIONS, a server error, a network error, 409 DUPLICATE_SUBMISSION, and 400 SURVEY_NOT_ACCEPTING_RESPONSES. In a separate recoverable server/network failure scenario, retry with the retained answers and return 201. | Pending state prevents duplicate submits; every failure preserves all seven entered answers; 409 DUPLICATE_SUBMISSION displays "You have already submitted a response to this survey." and 400 SURVEY_NOT_ACCEPTING_RESPONSES displays "This survey is no longer accepting responses."; validation and server/network errors show safe feedback; the recoverable retry submits the retained answers and only its 201 transitions to the receipt. |
| STS-F06-19 | AC-F06-12 | Component + API mock (owner editor) | F-06 owner editor receives a 403 error envelope with code FORBIDDEN_ROLE and required role SURVEY_OWNER in error details. | Render the denied state; inspect accessible UI and DOM for survey data, the raw code, and the required role. | The UI shows `Access denied`; it does not render the API code, required role, or survey data. The API response remains available to API clients unchanged. |
| STS-F06-20 | AC-F06-11 | Integration + DB (#72 transaction) | Use the dedicated test DB. For duplicate, seed a respondent's existing response/claim/answers for the survey and record the relevant response, claim, and answer rows. For closed survey, use a survey that is not accepting responses and record the same table state before submission. | POST each case through the real #72 submission route: repeat the existing respondent submission, then submit to the closed survey. Query the DB after each request. | Duplicate returns 409 `DUPLICATE_SUBMISSION`; closed survey returns 400 `SURVEY_NOT_ACCEPTING_RESPONSES`. In each case, compare before/after state and prove no new response, claim, or answer was written. |

## 8. Contract milestone plan and definition of done

This Issue #9 PR delivers the contract gate only.

| Planned work | Verification before behavior implementation |
|---|---|
| Record scope and traceability for F-06, including its intersection with F-05/F-07 and privacy boundaries. | Cross-check IDs and values against FR-10/FR-12, BR-03/04/06/11, applicable NFRs, and Issues #9, #60, #61, #67, and #72; confirm the former #62 and #68-#70 lanes are consolidated duplicates. |
| Confirm the Sprint 1 baseline and implementation dependencies. | Check the shared setup in #1 and the completed authoring, submission, and summary flows in #4-#6; sequence #60/#61/#67 before #72 integration and preserve its sole ownership of the submission service. |
| Define the authoring, form, submission, receipt, summary, validation, persistence, and authorization DTOs. | Compare every field to the Sprint 1 API contract and schema at the stated staging baseline; keep the Sprint 1 request shape intact. |
| Publish the acceptance and test matrix before implementation. | Ensure AC-F06-01..12 map to STS-F06-01..20 with setup/input, test level, action, and expected outcome. STS-F06-18 covers UI messages and input retention; STS-F06-20 covers duplicate and closed-survey rejection through the #72 transaction and verifies no database writes. Tests remain planned until executed by implementation lanes. |
| Prepare the F-06 performance fixture after the form DTO is implemented. | Extend only the synthetic benchmark fixture; use surveyhub_test, retain the existing 50 sequential requests and JSON evidence output, and update the JSON workload label to match the seven-type fixture. |
| Route feature and release work through the reviewed sprint staging branch. | Open feature PRs into sprint-2-staging, never merge a feature branch directly to main, respect the Kanban WIP limits, and move requested changes to Fixing before returning the card to review; merge this contract only after teammate approval and required checks pass. |

Definition of done for this contract milestone:
- The teammate-reviewed contract is merged into sprint-2-staging before F-06 behavior changes begin.
- #67 owns all seven F-06 types and #72 owns response transaction integration; both can implement their scopes using the shared DTOs and boundaries without editing another issue's owned files.
- #72 integrates STS-F06-20 with its transaction/API database tests for duplicate and closed-survey rejections, including before/after proof that no response, claim, or answer is added.
- Any schema or behavioral conflict discovered during implementation is recorded in Issue #9 and this contract before that behavior changes.
- AC-F06-01..12 remain open until the integrated E2E, negative/boundary, privacy, durability, performance, UI-state, and Sprint 1 regression checks have actual passing results recorded by #9/#64.

## 9. Revision history

| Version | Date | Change | Status |
|---|---|---|---|
| v1 | 26 Nov 2026 | Initial Sprint 2 F-06 contract; reconciled existing requirements, Sprint 1 contracts, typed Prisma fields, and the ownership boundaries in Issues #67-#72. | Superseded |
| v2 | 26 Nov 2026 | Added explicit UI/form/summary field types, preserved the current Sprint 1 receipt shape, and linked F-06 to the existing durability and read-latency targets with planned checks. | Superseded |
| v3 | 26 Nov 2026 | Specified the benchmark fixture and workload metadata, added owner-summary UI states and a component/integration STS, and clarified the UI cross-reference. | Superseded |
| v4 | 26 Nov 2026 | Corrected the UI-state source link to the system design and retained explicit loading, error, access-denied, empty, and partial states. | Draft for teammate review; no implementation or test results claimed |
| v5 | 26 Nov 2026 | Aligned F-06/F-07 ownership and the contract DoD with consolidated Issues #61 and #67; recorded #62 and #68-#70 as duplicate lanes. | Draft for teammate review; no implementation or test results claimed |
| v6 | 26 Nov 2026 | Added owner draft detail/save round-trip and owner/respondent pending, validation, server/network failure, and input-retention acceptance and test coverage in response to PR review. | Draft for teammate review; no implementation or test results claimed |
| v7 | 26 Nov 2026 | Added duplicate-submission and closed-survey respondent failure cases to AC-F06-11 and STS-F06-18, including existing messages and answer retention, in response to PR review. | Draft for teammate review; no implementation or test results claimed |
| v8 | 26 Nov 2026 | Separated terminal duplicate/closed-survey UI cases from the recoverable server/network retry scenario in STS-F06-18. | Draft for teammate review; no implementation or test results claimed |
| v9 | 26 Nov 2026 | Added the exact F-03 UI messages to the duplicate-submission and closed-survey assertions in STS-F06-18. | Draft for teammate review; no implementation or test results claimed |
| v10 | 26 Nov 2026 | Added generic `Access denied` UI behavior and no-code/no-role-disclosure checks for `403 FORBIDDEN_ROLE`, while retaining the API code, in response to PR review. | Draft for teammate review; no implementation or test results claimed |
| v11 | 26 Nov 2026 | Added STS-F06-20 to verify duplicate and closed-survey rejection through the #72 transaction with unchanged response, claim, and answer state; mapped it to AC-F06-11. | Draft for teammate review; no implementation or test results claimed |
| v12 | 26 Nov 2026 | Added the Sprint 1 prerequisite/dependency check and explicit sprint-staging, review, and Kanban workflow gates from Issue #9. | Draft for teammate review; no implementation or test results claimed |
| v13 | 29 Nov 2026 | Reconcile status after the approved F-06 contract PR #74, implementation PR #80, and atomic submission integration PR #82 merged. | F-06 implementation and transaction integration merged; Sprint 2 release verification pending under Issue #64 |
