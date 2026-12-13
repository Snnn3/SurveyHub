# Part E - F-02 Survey Lifecycle and Authoring

**System:** SurveyHub - Review, Feedback, and Survey System (Theme 10)\
**Course:** CPE 334 Software Engineering, Semester 1/2026\
**Deliverable:** Project Deliverable 1 - Part E (20 points; contract for GitHub Issue [#4](https://github.com/Snnn3/SurveyHub/issues/4))\
**Document status:** Accepted Sprint 1 baseline v4 with Lab 7 amendment v5 approved and merged by PR #89 on 28 November 2026; all four Lab 7 criteria were implemented and verified on lab-7-staging under PR #91; main release (PR #94), deployment checks, and report were completed under Issue #87\
**Related documents:** [SRS](../../srs.md), [feature inventory](../../features.md), [traceability](../../traceability.md), [system design](../../system-sds.md), [verification plan](../../verification.md)

## 3. Contract F-02: Survey Lifecycle and Authoring

### 3.1 Scope and linked requirements

- **Requirements:** FR-03, FR-04, FR-05, FR-06
- **Business rules:** BR-04, BR-06, BR-07, BR-09
- **Feature:** F-02
- **Dependencies:** F-01
- **Sprint:** 1
- **Lab 7 maintenance request:** Issue [#85](https://github.com/Snnn3/SurveyHub/issues/85) amends BR-04 and BR-07 for published metadata only.

### 3.2 Lifecycle

```text
DRAFT --publish---> PUBLISHED --close---> CLOSED
  |                                        |
  +--delete (draft only)                   +-- terminal
```

Allowed operations:

| Current status | Full structure update (PUT) | Metadata update (PATCH) | Delete | Publish | Close |
|---|---|---|---|---|---|
| DRAFT | Yes | No; use the existing full draft editor | Yes | Yes, if structure valid | No |
| PUBLISHED | No | Yes; title and description only | No | No | Yes |
| CLOSED | No | No | No | No | No |

The accepted Sprint 1 v4 baseline allowed no updates after publication. Proposed Lab 7 amendment
v5 adds only the metadata operation shown above; it does not unlock structural edits.

Any other transition returns `400 INVALID_STATE_TRANSITION`.

### 3.3 UI behaviour

**`/owner/surveys`**

- Lists only the owner's surveys with title, status badge, question count and response count.
- Actions depend on status:
  - DRAFT: Edit, Delete, Publish, View summary
  - PUBLISHED: Edit details, Close, View summary
  - CLOSED: View summary
- Empty state: "No surveys yet. Create your first survey."
- Loading skeleton while fetching.

**`/owner/surveys/new` and `/owner/surveys/:id/edit`**

- Title (required, 1-120 characters), description (optional, <=2,000 characters).
- Dynamic question list:
  - Type: single-choice or short text (Sprint 1).
  - Required toggle.
  - Prompt (1-500 characters).
  - For single-choice: 2-20 option labels, each 1-200 characters.
  - Reorder with up/down buttons.
  - Remove question with confirmation.
- Client prevents obvious invalid publish, but the server revalidates.
- Publish button shows a validation summary if the structure is invalid.
- Close opens a confirmation dialog.

**/owner/surveys/:id/metadata** (Lab 7 amendment v5)

- Available only to the owner of a PUBLISHED survey.
- Shows only title and respondent-facing description fields; it has no question, option, status or
  lifecycle controls.
- Saving calls PATCH /api/surveys/:id/metadata. A later respondent form load shows the updated
  title and description.
- Draft editing continues to use /owner/surveys/:id/edit.

**`/owner/surveys/:id/summary`** - defined in F-04.

### 3.4 Data specification

Tables: `surveys`, `questions`, `options`.

- `surveys.title`: 1-120 characters (SQL check).
- `surveys.status`: enum, default `DRAFT`.
- `surveys.mode`: enum, default `IDENTIFIED`.
- `surveys.owner_id`: FK to `users.id`, `onDelete: Restrict`.
- `published_at`, `closed_at`: nullable timestamps.
- `questions.prompt`: 1-500 characters (SQL check).
- `questions.question_type`: enum.
- `questions.is_required`: default true.
- `questions.order_index`: non-negative; ordered by `orderIndex, id`.
- `options.label`: 1-200 characters; unique per question.
- `options.order_index`: ordered by `orderIndex, id`.

`PUT /api/surveys/:id` replaces the question set in a transaction:

1. Verify owner and `DRAFT`.
2. Validate the full new structure.
3. Delete existing questions (cascades options) and recreate them with stable order.
4. Update title and description.
5. Return the full updated survey.

No migration change is required for Sprint 1 beyond the initial schema.

The Lab 7 metadata update writes only surveys.title and surveys.description. It does not delete
or recreate questions or options, and it does not update answers, response rows, counts, publishedAt,
closesAt or closedAt. No schema migration is required because these metadata columns already
exist. updatedAt may advance as the normal record update timestamp.

### 3.5 API specification

All routes require `SURVEY_OWNER`.

#### GET `/api/surveys`

Success `200`:

```json
{
  "success": true,
  "data": [
    {
      "id": "<uuid>",
      "title": "CPE 334 Midterm Feedback",
      "status": "PUBLISHED",
      "mode": "IDENTIFIED",
      "questionCount": 2,
      "responseCount": 12,
      "createdAt": "2026-11-05T10:00:00.000Z",
      "updatedAt": "2026-11-05T10:30:00.000Z"
    }
  ]
}
```

Only surveys with `ownerId = currentUser.id`.

#### POST `/api/surveys`

Request:

```json
{
  "title": "CPE 334 Midterm Feedback",
  "description": "Please give honest feedback.",
  "questions": [
    {
      "prompt": "How satisfied are you with the course?",
      "questionType": "SINGLE_CHOICE",
      "isRequired": true,
      "options": [
        { "label": "Very satisfied" },
        { "label": "Neutral" },
        { "label": "Unsatisfied" }
      ]
    },
    {
      "prompt": "What should improve?",
      "questionType": "SHORT_TEXT",
      "isRequired": false
    }
  ]
}
```

Success `201`: the full draft survey, `status: "DRAFT"`.

Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN_ROLE`.

#### GET `/api/surveys/:id`

Success `200`: full survey with ordered questions and options.

Errors: `403 FORBIDDEN_OWNERSHIP`, `404 NOT_FOUND`.

#### PUT `/api/surveys/:id`

Same body as create. Replaces metadata and questions. Allowed only for `DRAFT`.

Success `200`: updated full survey.

Errors:

- `400 SURVEY_NOT_EDITABLE` - status is `PUBLISHED` or `CLOSED`.
- `400 VALIDATION_ERROR` - invalid structure.
- `403 FORBIDDEN_OWNERSHIP`, `404 NOT_FOUND`.

#### PATCH /api/surveys/:id/metadata (Lab 7 amendment v5)

All requests require SURVEY_OWNER. Only the survey owner may update metadata, and the survey must
still be PUBLISHED at the write. The body is a strict object with one or both of title and
description; at least one must be present. Unknown fields are rejected as a whole.

Example body: { "title": "Course feedback (clarified)", "description": "Please focus on the second half." }

- title, when present, is trimmed, nonblank and at most 120 characters.
- description, when present, is preserved exactly as submitted and is at most 2,000 characters;
  it is not trimmed. null or an empty string clears the description; an omitted property leaves
  its current value unchanged.
- Success 200: updated survey detail. A subsequent owner detail read and respondent form read
  return the saved title and description.
- 400 VALIDATION_ERROR: blank/over-limit values, an empty body, or any field outside title and
  description. If valid metadata is combined with a forbidden field, nothing is saved.
- 400 SURVEY_NOT_EDITABLE: status is DRAFT or CLOSED. PUT full replacement and DELETE
  remain forbidden for PUBLISHED and CLOSED.
- 403 FORBIDDEN_ROLE, 403 FORBIDDEN_OWNERSHIP, 404 NOT_FOUND.

The service must serialize this update with close and recheck ownership and PUBLISHED status in
the transaction immediately before writing. If close commits first, the metadata update fails and
does not change either field. If the metadata update commits first, close may then proceed.

#### DELETE `/api/surveys/:id`

Success `204` with no body. Cascades questions and options. Allowed only for `DRAFT`.

Errors: `400 SURVEY_NOT_EDITABLE`, `403 FORBIDDEN_OWNERSHIP`, `404 NOT_FOUND`.

#### PATCH `/api/surveys/:id/publish`

Success `200`: status `PUBLISHED`, `publishedAt` set.

Errors:

- `400 INVALID_QUESTION_STRUCTURE` - no questions; a single-choice question has fewer than two
  options; empty prompt; duplicate option labels.
- `400 INVALID_STATE_TRANSITION` - not `DRAFT`.
- `403 FORBIDDEN_OWNERSHIP`, `404 NOT_FOUND`.

#### PATCH `/api/surveys/:id/close`

Success `200`: status `CLOSED`, `closedAt` set.

Errors: `400 INVALID_STATE_TRANSITION` - not `PUBLISHED`; `403 FORBIDDEN_OWNERSHIP`, `404 NOT_FOUND`.

### 3.6 Acceptance criteria

| AC | Observable outcome |
|---|---|
| **AC-F02-01** | `GET /api/surveys` returns only the current owner's surveys, with status and counts. |
| **AC-F02-02** | `POST /api/surveys` creates a `DRAFT` with ordered questions and options, stored in PostgreSQL. |
| **AC-F02-03** | `GET /api/surveys/:id` returns the owner's full survey detail. |
| **AC-F02-04** | `PUT /api/surveys/:id` updates a draft's title, description and questions atomically. |
| **AC-F02-05** | `DELETE /api/surveys/:id` deletes a draft and cascades its structure; no questions or options remain. |
| **AC-F02-06** | Publishing a valid draft returns `200` and sets `status = PUBLISHED` and `publishedAt`. |
| **AC-F02-07** | Publishing an invalid structure returns `400 INVALID_QUESTION_STRUCTURE` and leaves the status `DRAFT`. |
| **AC-F02-08** | Closing a published survey returns `200` and sets `status = CLOSED` and `closedAt`. |
| **AC-F02-09** | A non-owner gets `403 FORBIDDEN_OWNERSHIP` for get, update, delete, publish and close; data is unchanged. |
| **AC-F02-10** | Full structural update (PUT) or deletion of a published/closed survey returns 400 SURVEY_NOT_EDITABLE. Published metadata corrections are governed separately by LAB7-AC-01..04. |
| **AC-F02-11** | Publishing a published/closed survey or closing a draft/closed survey returns `400 INVALID_STATE_TRANSITION`. |

### 3.6.1 Accepted Lab 7 acceptance criteria (Issue #85)

These approved criteria amend the Sprint 1 contract for the maintenance change. Issue #86 records
the completed implementation and passing test results for all four criteria on the reviewed
lab-7-staging tree. Main-release and deployed verification were completed under Issue #87 (PR #94).

| AC | Observable outcome |
|---|---|
| **LAB7-AC-01** | An owner updates the title and description of their own PUBLISHED survey through the UI and API. The values persist after reload and appear when a respondent opens the form again. |
| **LAB7-AC-02** | A supplied title is trimmed, nonblank and 1-120 characters; an optional description is preserved as submitted, limited to 2,000 characters, and can be cleared. Exact limits pass; blank and over-limit values fail. |
| **LAB7-AC-03** | The metadata endpoint rejects questions, options, mode and lifecycle/ownership fields. A request containing valid metadata plus any forbidden field saves nothing. Question/option IDs and order, existing answers, response count, publishedAt, closesAt and closedAt remain unchanged. |
| **LAB7-AC-04** | A different owner and a respondent cannot edit; CLOSED stays locked. Draft full edits and draft deletion remain available, while published structural edit/delete remain blocked. A close that wins a race prevents a later metadata write. |

### 3.7 Software Test Specification

File: `server/tests/survey-lifecycle.test.ts`

| Test ID | AC | Level | Precondition / input | Action | Expected result |
|---|---|---|---|---|---|
| **STS-F02-01** | AC-F02-01 | Integration | Owner A has 2 surveys; Owner B has 1 | GET `/api/surveys` as A | `200`, exactly A's 2 surveys |
| **STS-F02-02** | AC-F02-02 | Integration | Owner A authenticated | POST a survey with 2 questions | `201`, `DRAFT`, persisted questions/options |
| **STS-F02-03** | AC-F02-03 | Integration | Own draft with questions | GET `/api/surveys/:id` | `200`, ordered questions and options |
| **STS-F02-04** | AC-F02-04 | Integration | Own draft | PUT with changed title/questions | `200`, new structure persisted, old questions removed |
| **STS-F02-05** | AC-F02-05 | Integration / DB | Own draft with questions | DELETE | `204`; survey, questions and options absent |
| **STS-F02-06** | AC-F02-06 | Integration | Valid draft | PATCH publish | `200`, `PUBLISHED`, `publishedAt` set |
| **STS-F02-07** | AC-F02-07 | Integration | Draft with no questions; draft with 1 option | PATCH publish | `400 INVALID_QUESTION_STRUCTURE`; status remains `DRAFT` |
| **STS-F02-08** | AC-F02-08 | Integration | Published survey | PATCH close | `200`, `CLOSED`, `closedAt` set |
| **STS-F02-09** | AC-F02-09 | Integration | Survey owned by A; authenticated as B | GET, PUT, DELETE, publish, close | `403 FORBIDDEN_OWNERSHIP` for each; database unchanged |
| **STS-F02-10** | AC-F02-10 | Integration | Published or closed survey | PUT full replacement and DELETE | 400 SURVEY_NOT_EDITABLE for both |
| **STS-F02-11** | AC-F02-11 | Integration | Published survey; draft survey; closed survey | Publish again; close draft; close closed | `400 INVALID_STATE_TRANSITION` for each |

#### Lab 7 amendment STS (executed under Issue #86; release verification completed under Issue #87)

File: server/tests/survey-lifecycle.test.ts; UI journey: e2e/sprint1-survey-flow.spec.ts.
Use synthetic owner A, owner B and respondent accounts. The data fixture is an owner-A published
survey with at least two questions/options and one saved response; record all IDs, order, response
count and lifecycle timestamps before each mutation.

| Test ID | AC | Setup and action | Expected result |
|---|---|---|---|
| **STS-LAB7-01** | LAB7-AC-01, LAB7-AC-03 | Integration: owner A's PUBLISHED survey has two ordered questions/options and one saved response. Capture question/option IDs and order, answer rows, response count, publishedAt, closesAt and closedAt; PATCH both metadata fields, then read owner detail and respondent form. | 200; new values are returned and persisted in both reads; saved response is readable; the full captured data/lifecycle snapshot is unchanged after this successful update. |
| **STS-LAB7-02** | LAB7-AC-02 | Integration: reset a PUBLISHED fixture before each case. Submit title lengths 120/121, blank/whitespace title, title "  Course feedback  ", description lengths 2,000/2,001, padded description, and null/empty description. Also send title-only and description-only PATCH bodies. | Exact limits pass; blank and over-limit values return 400 VALIDATION_ERROR; saved title is "Course feedback"; description padding is preserved; null/empty clears description; title-only preserves description and description-only preserves title. |
| **STS-LAB7-03** | LAB7-AC-03 | Integration: capture a PUBLISHED survey snapshot, then send each forbidden field (questions, options, mode, status, owner and lifecycle timestamps), including valid metadata plus a forbidden field. | Each request returns 400 VALIDATION_ERROR and saves nothing; metadata, question/option IDs and order, answers, response count and lifecycle timestamps match the pre-request snapshot. |
| **STS-LAB7-04** | LAB7-AC-04 | Integration: use owner A, owner B and respondent accounts against PUBLISHED, DRAFT and CLOSED fixtures for metadata permissions and state. Adjacent regression coverage for structural PUT/delete remains in STS-F02-04, STS-F02-05, STS-F02-09 and STS-F02-10. | Other owner and respondent receive 403; metadata PATCH on DRAFT/CLOSED returns 400 SURVEY_NOT_EDITABLE. Existing STS-F02 tests continue to cover draft full edit/delete and published/closed structural PUT/delete. |
| **STS-LAB7-05** | LAB7-AC-04 | Integration: hold the survey row lock, queue close then metadata, and repeat with metadata then close on the same PUBLISHED survey. | Close-first returns 200 then metadata returns 400 SURVEY_NOT_EDITABLE without changing metadata, structure or responses; metadata-first returns 200 before close returns 200. Final status is CLOSED in both orders. |
| **STS-LAB7-06** | LAB7-AC-01 | Playwright: use owner1@survey.local and resp1@survey.local; create and publish a survey, then submit a respondent response. Sign in as owner, choose Edit details, save new title/description, reload and reopen the metadata page, then sign in as respondent and reopen the form. | Edit details is available only while PUBLISHED; title/description controls are disabled while save is pending; saved values remain after reload and appear on the respondent form; the previously submitted response remains readable. |

Supporting unit tests for structure validation are in section 7.

### 3.8 Contract version history

| Version | Date | Change | Status |
|---|---|---|---|
| v4 | 6 Nov 2026 | Accepted Sprint 1 F-02 lifecycle and test contract | Sprint 1 baseline |
| v5 | 28 Nov 2026 | Issue #85 adds a strict metadata-only correction for an owner's published survey and maps LAB7-AC-01..04 to STS-LAB7-01..06; description text is preserved as submitted and checked at the 2,000-character boundary | Accepted by Snnn3 and merged by PR #89; implemented and verified on lab-7-staging by PR #91. Released to main by PR #94 and deployment-verified under Issue #87. |

---
