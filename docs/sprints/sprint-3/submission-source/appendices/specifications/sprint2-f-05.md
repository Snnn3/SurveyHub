# Part E - F-05 Anonymous Mode and Unlinkability Foundations

**System:** SurveyHub - Review, Feedback, and Survey System\
**Feature:** F-05 - Anonymous mode and unlinkability foundations (Sprint 2)\
**Issue:** [#60 - Build anonymous-mode and unlinkability foundations](https://github.com/Snnn3/SurveyHub/issues/60)\
**Status:** v2 amendment approved in PR #76; F-05 implementation merged into `sprint-2-staging` by PR #76 at `a94e089440cfb89c964e708e45e842fda26a5d14`. Anonymous transaction integration followed in PR #82; Sprint 2 release verification remains under Issue #64.\
**Baseline:** `sprint-2-staging` at `e538dc4775a57d4c3e536115291aec5fd6a0879d`\
**Related documents:** [SRS](../../srs.md), [traceability](../../traceability.md), [system design](../../system-sds.md), [F-06 contract](f-06.md)

> This contract defines mode selection and privacy behavior. #72 owns submission orchestration and its transaction integration. This issue must not edit `server/src/services/response.service.ts`.

## 1. Scope and ownership

F-05 lets a Survey Owner choose whether a draft collects identified or anonymous responses. Identified remains the default. F-05 supplies a small policy module for #72 to use when it creates a response and a response-independent claim. It also defines the anonymous receipt and summary boundary. F-05 does not implement claim/response transaction orchestration, eligibility, scheduling, expanded question types, exports, or raw response browsing.

| Requirement | F-05 application |
|---|---|
| FR-09 | Identified receipts retain the Sprint 1 behavior. Anonymous receipts are opaque, metadata-only confirmations; they contain no answer or respondent fields. |
| FR-11 | A draft can select `IDENTIFIED` or `ANONYMOUS`; anonymous responses contain no respondent link, while a separate claim prevents a repeat submission. |
| BR-05 | Identified receipts remain available only to their respondent. Anonymous receipts are retrieved by opaque response UUID by an authenticated RESPONDENT and disclose only survey/response IDs, submission time, and mode; possession of the reference is the authorization for this limited metadata. |
| BR-10 | Anonymous response rows have `respondentId = NULL`; a claim links only survey and claimant and has no response ID, response foreign key, timestamp, or reverse response lookup. |
| NFR-PRIV-01 | Anonymous summary and receipt DTOs contain no respondent identity or answer-to-person association. Verify both API shape and persisted null respondent link. |

`ResponseClaim.userId` records that a user has claimed a survey to enforce one submission. It does not identify which response belongs to that user. `ResponseClaim` must not gain a response identifier, response relation, timestamp, or query path that maps a claim to a response. Claims are retained as long as needed for duplicate prevention.

### 1.1 Receipt and history decision

FR-09's full identified receipt conflicts with BR-10 if applied to anonymous mode. Keep the existing identified receipt unchanged. An anonymous receipt has exactly `responseId`, `surveyId`, `submittedAt`, `mode: ANONYMOUS`, and `answers: []`; it is a confirmation reference, not an answer archive. Its UUID is an opaque bearer reference. The existing endpoint remains authenticated and RESPONDENT-only, but does not compare the current user with a claim. Anyone holding a valid reference and a respondent account may see only those metadata values. The survey list may report `hasSubmitted`; it must not expose an anonymous response ID or associate a claim with a response.

This limited receipt preserves retrieval of a persisted confirmation without creating a respondent-to-response link. It does not claim protection against a privileged database operator correlating transaction logs or external observations.

## 2. Configuration API and persistence

`POST /api/surveys` and `PUT /api/surveys/:id` accept an optional `mode` equal to `IDENTIFIED` or `ANONYMOUS`. Omission on create means `IDENTIFIED`; omission on update preserves the stored value. The `GET /api/surveys/:id` owner detail, owner list, and successful create/update response include `mode`. The form response includes `mode` so the respondent sees the correct privacy notice. Existing callers that omit the field continue to work.

Only the owner may choose or change mode, and only while the survey is `DRAFT`. A non-owner receives `403 FORBIDDEN_OWNERSHIP`; an authenticated user without the owner role receives `403 FORBIDDEN_ROLE`; a mode value outside the enum receives `400 VALIDATION_ERROR`; an update to a non-draft survey retains `400 SURVEY_NOT_EDITABLE`. Rejection leaves the survey mode and structure unchanged.

The owner editor exposes a labeled mode control on create and edit. It defaults to Identified, explains the anonymous receipt/claim behavior, and reloads the persisted mode when a draft is opened. Saving mode uses the existing draft API. No separate endpoint or settings table is added.

## 3. Data and public policy module

Reuse `Survey.mode`, nullable `SurveyResponse.respondentId`, and `ResponseClaim(surveyId,userId)`. The current schema gap is `ResponseClaim.createdAt`, which conflicts with this contract's no-timestamp rule. To preserve the image/traffic-only rollback path to the Sprint 1 / Lab 7 `main` revision (`48a38fd`, whose Prisma client still maps `ResponseClaim.createdAt`), remove the timestamp in two expand-and-contract phases without deleting claim rows or changing the existing unique/index constraints:

- **Phase 1 (Sprint 2):** Remove `createdAt` from the Prisma `ResponseClaim` model, backfill existing `response_claims.created_at` values to the constant epoch `1970-01-01 00:00:00`, change the column default to that constant epoch, and enforce it with a `BEFORE INSERT OR UPDATE` trigger so neither Sprint 2 nor a rolled-back `main` revision can record a per-submission timestamp.
- **Phase 2 (Sprint 3):** Drop the trigger, helper function, and `response_claims.created_at` column after Sprint 2 becomes the accepted `main` baseline.

The isolated server policy module exports a small, framework-independent function:

```ts
getSubmissionIdentity(mode, userId) => {
  respondentId: mode === 'IDENTIFIED' ? userId : null,
  claimUserId: userId,
}
```

`#72` may use that result inside its transaction. The module does not accept or return a response ID, Prisma transaction, database delegate, answer, or response lookup. It does not perform writes. Anonymous receipt shaping likewise returns only `responseId`, `surveyId`, `submittedAt`, `mode: ANONYMOUS`, and an empty answers array.

## 4. User-visible behavior and access

- The owner can see and save the mode on a draft they own. Published surveys keep their stored mode; mode cannot be edited after publication.
- Anonymous drafts can be published after normal structure validation. The integrated #72 transaction stores an anonymous response without a respondent link and creates a separate duplicate-prevention claim.
- The respondent form explains that answers are not linked to identity and that the confirmation contains metadata only. A respondent can submit once; a duplicate is rejected by the existing submission guard.
- After submission, identified mode shows the existing response ID, timestamp, and answer receipt. Anonymous mode shows the opaque reference and timestamp, omits answers, and tells the respondent to keep the reference.
- Anonymous owner summaries may include aggregates and unlinked text answers but never names, emails, user IDs, response IDs, or claim-to-response information.
- Existing role and ownership checks remain server-side. Error bodies contain no private survey, response, or answer data.

## 5. Acceptance criteria

| ID | Acceptance criterion |
|---|---|
| **AC-F05-01** | The mode API accepts only `IDENTIFIED` and `ANONYMOUS`; create defaults to `IDENTIFIED`, update omission preserves the saved mode, and owner detail/list responses return it. |
| **AC-F05-02** | The owner editor lets an owner select either mode on a draft, saves it, and reloads the selected mode. New drafts start identified. |
| **AC-F05-03** | Non-owner, wrong-role, invalid-mode, and non-draft mode changes are rejected with the contracted status/code and leave mode unchanged. |
| **AC-F05-04** | The policy helper returns the user ID as respondent only in identified mode and always returns it as the claim user; its public shape has no response identifier or lookup. |
| **AC-F05-05** | Historical pre-#72 guard: before transaction integration, an anonymous draft could not publish and an anonymous survey could not accept submissions. This temporary criterion is superseded after #72; the integrated behavior is covered by AC-F05-10. |
| **AC-F05-06** | Anonymous owner summaries contain no respondent name, email, user ID, response ID, claim ID, or response-to-user association. They may include aggregates and unlinked text answers. Anonymous receipts contain no respondent identity or answers and expose only the contracted metadata with an empty answers array. |
| **AC-F05-07** | Form and receipt UIs display the mode-specific privacy/receipt behavior; anonymous forms can be submitted, and the metadata-only receipt can be retrieved after navigation/reload; identified forms and receipts remain compatible. |
| **AC-F05-08** | `ResponseClaim` has no response ID/relation, Prisma timestamp field, or reverse response query; the Sprint 2 migration preserves claim rows, unique constraint, and user index while scrubbing `response_claims.created_at` to a constant epoch via default + trigger for rollback compatibility with `main` (`48a38fd`). |
| **AC-F05-09** | Automated checks cover mode validation, permissions, persistence/reload, metadata-only anonymous receipt/output, and identified compatibility. |
| **AC-F05-10** | Sequential/concurrent submission, null respondent persistence, duplicate-claim enforcement, and transaction-level no-link checks are verified by #72; #60 does not claim these integration results. |

## 6. Verification cases

All cases use the dedicated `surveyhub_test` database. API and database tests seed owner A, owner B, respondent A, a draft survey, a published identified survey, and a published anonymous survey. UI checks use the local client and API. Test data is removed by the suite's existing reset routine.

| Test ID | Level | Setup and action | Expected result |
|---|---|---|---|
| **STS-F05-01** | API + DB | Owner creates a draft omitting mode, then creates one with `ANONYMOUS`; read both details and list. | First is `IDENTIFIED`; second remains `ANONYMOUS` in persisted detail/list. |
| **STS-F05-02** | API + DB | Owner changes a draft from identified to anonymous, then updates title while omitting mode. | Mode persists as anonymous after both reads. |
| **STS-F05-03** | API + DB | Try an unknown mode, wrong-role request, non-owner request, and published-survey mode change; query stored mode after each. | Contracted 400/403 error; response contains no survey data; mode and other saved data are unchanged. |
| **STS-F05-04** | Unit | Call policy helper with each mode and the same user ID. | Identified returns respondent and claim user IDs; anonymous returns null respondent and the claim user ID; result contains no response ID. |
| **STS-F05-05** | Historical API + DB | Before #72 integration, attempt to publish an anonymous draft and submit to a published anonymous fixture. | Historical temporary-gate case; superseded after #72. Current publish and submission behavior is verified by STS-F05-09/10. |
| **STS-F05-06** | API + DB | Read an anonymous summary and an anonymous receipt as an authenticated respondent holding the receipt reference; inspect exact JSON keys and database links. | Summary has no identity/response IDs; aggregates and unlinked text answers may be present. Receipt returns only responseId, surveyId, submittedAt, mode, and `answers: []`; anonymous response respondentId is null. |
| **STS-F05-07** | API regression | Read an identified respondent's own receipt and another respondent's receipt. | Own receipt retains current answers and metadata; cross-response request remains 403 with no answers. |
| **STS-F05-08** | Migration + DB | Apply migration over claims in the test DB; test Sprint 2 insert (omitting `created_at`), rolled-back `main` insert (passing `created_at` + `RETURNING`), and `UPDATE`; inspect rows, unique key, and user index. | Existing claims remain; all `created_at` values are scrubbed to constant `1970-01-01T00:00:00.000Z`; both Sprint 2 and rolled-back `main` inserts succeed; uniqueness/index behavior remains. |
| **STS-F05-09** | UI + E2E (`e2e/f05-anonymous-mode.spec.ts`) | Assert a new draft defaults to `IDENTIFIED`; switch to anonymous, publish, and submit through the real owner/respondent UI; assert the anonymous privacy note; retrieve and reload the actual receipt; attempt a second browser submission; verify the owner summary still has one response. Existing STS-E2E-01 continues to cover the identified form and receipt. | Publish and first submission succeed; the receipt contains response/survey IDs, timestamp and mode only, has no identity or answers, and remains retrievable after reload; the second submission returns HTTP 409 `DUPLICATE_SUBMISSION` and the UI displays the duplicate alert. This replaces the historical mocked gate assertion. |
| **STS-F05-10** | Integration (#72) | Exercise sequential and concurrent duplicate submissions and query response/claim/answer rows before/after. | #72 records the actual transaction results; all duplicate attempts are rejected without an extra response, claim, or answer and anonymous response rows have null respondentId. |

## 7. Boundaries and definition of done

- F-05 owns this contract, the owner mode control, validation/persistence surface, isolated privacy policy module, receipt-shape boundary outside `response.service.ts`, migration, and F-05 tests.
- #72 exclusively owns `server/src/services/response.service.ts`, submission orchestration, claim writes, and transaction/concurrency integration. It consumes the helper without moving its seam.
- #61 owns eligibility and scheduled-close behavior. #67 owns F-06 question types. Keep their modules and settings isolated.
- No schema change may drop response, claim, or answer records. Sprint 2's migration scrubs and constant-locks `response_claims.created_at` (expand-and-contract Phase 1) to keep image/traffic-only rollback to `main` (`48a38fd`) usable; dropping the column is deferred to Sprint 3 (Phase 2).
- The F-05 implementation is tracked by [#60](https://github.com/Snnn3/SurveyHub/issues/60); the respondent-UI follow-up is tracked by [#107](https://github.com/Snnn3/SurveyHub/issues/107). The correction branch includes actual browser checks and remains subject to PR review and required checks.
- #60 verifies the owner mode editor, anonymous form, and metadata-only confirmation UI. #72 owns real anonymous submission, transaction/concurrency, and persisted receipt integration; #60 must not claim those results.

## 8. Revision history

| Version | Date | Change | Status |
|---|---|---|---|
| v1 | 26 Nov 2026 | Initial F-05 contract; resolves anonymous receipt behavior, specifies mode configuration and helper boundary, and records the claim timestamp schema gap before migration. | Draft for teammate review; no implementation or test results claimed |
| v2 | 27 Nov 2026 | Specify Playwright coverage for owner mode persistence and anonymous respondent UI; separate receipt rendering fixtures from #72 transaction integration. | Pending teammate approval; verification pending |
| v3 | 29 Nov 2026 | Reconcile status after the approved F-05 implementation PR #76 and Issue #72 transaction integration PR #82 merged. | Implementation and transaction integration merged; Sprint 2 release verification pending under Issue #64 |
| v4 | 29 Nov 2026 | Adopt two-phase expand-and-contract removal for `response_claims.created_at` (Sprint 2 constant-epoch scrub + trigger; Sprint 3 column drop) to preserve image/traffic-only rollback to `main` (`48a38fd`). | Release fix under Issue #64 / PR #97 review |
| v5 | 29 Nov 2026 | Remove the temporary #72 gate from the owner/respondent UI contract and require a real anonymous publish, submission, and receipt-reload E2E; tracked under Issue #107. | Implemented and focused E2E verified on the Issue #107 follow-up branch; release merge/deployment still pending |
| v6 | 5 Dec 2026 | Clarify that anonymous owner summaries may include unlinked text answers, while identity/linkage is prohibited and receipts remain metadata-only; align AC-F05-06 with Section 4. | Proposed documentation clarification; no runtime behavior change; review pending |
