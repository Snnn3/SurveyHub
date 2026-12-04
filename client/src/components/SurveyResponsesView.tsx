import { Link } from 'react-router-dom';
import type { QuestionType } from '../pages/SurveySummaryPage';

export interface ResponseAnswerOption {
  optionId: string;
  label: string;
}

export type ResponseAnswerValue =
  | ResponseAnswerOption
  | ResponseAnswerOption[]
  | string
  | number
  | null;

export interface IdentifiedResponseAnswer {
  questionId: string;
  order: number;
  prompt: string;
  questionType: QuestionType;
  value: ResponseAnswerValue;
}

export interface IdentifiedResponseItem {
  responseId: string;
  submittedAt: string;
  respondent: {
    id: string;
    fullName: string;
    email: string;
  };
  answers: IdentifiedResponseAnswer[];
}

export interface IdentifiedResponsePage {
  items: IdentifiedResponseItem[];
  nextCursor: string | null;
}

export type ResponseBrowserError =
  | { kind: 'anonymous_disabled' }
  | { kind: 'forbidden' }
  | { kind: 'not_found' }
  | { kind: 'generic'; message: string };

export interface ResponsePaginationState {
  surveyId: string;
  cursorHistory: Array<string | null>;
  pageIndex: number;
}

export interface ResponsePageData {
  surveyId: string;
  items: IdentifiedResponseItem[];
  nextCursor: string | null;
  errorState: ResponseBrowserError | null;
}

export function createEmptyPageData(surveyId: string): ResponsePageData {
  return { surveyId, items: [], nextCursor: null, errorState: null };
}

export function getActivePageData(data: ResponsePageData, surveyId: string): ResponsePageData {
  return data.surveyId === surveyId ? data : createEmptyPageData(surveyId);
}

export function createPaginationState(surveyId: string): ResponsePaginationState {
  return { surveyId, cursorHistory: [null], pageIndex: 0 };
}

export function getActivePagination(state: ResponsePaginationState, surveyId: string): ResponsePaginationState {
  return state.surveyId === surveyId ? state : createPaginationState(surveyId);
}

export function advancePagination(
  state: ResponsePaginationState,
  surveyId: string,
  nextCursor: string | null,
  loading: boolean
): ResponsePaginationState {
  if (loading || !nextCursor) return getActivePagination(state, surveyId);
  const current = getActivePagination(state, surveyId);
  return {
    surveyId,
    cursorHistory: [...current.cursorHistory.slice(0, current.pageIndex + 1), nextCursor],
    pageIndex: current.pageIndex + 1,
  };
}

export function rewindPagination(
  state: ResponsePaginationState,
  surveyId: string,
  loading: boolean
): ResponsePaginationState {
  const current = getActivePagination(state, surveyId);
  if (loading || current.pageIndex <= 0) return current;
  return { ...current, pageIndex: current.pageIndex - 1 };
}

export function formatResponseAnswerValue(value: ResponseAnswerValue): string {
  if (value === null) return 'Unanswered';
  if (Array.isArray(value)) {
    return value.length ? value.map((option) => option.label).join(', ') : 'Unanswered';
  }
  if (typeof value === 'object') return value.label;
  return String(value);
}

export interface SurveyResponsesViewProps {
  surveyId: string;
  items: IdentifiedResponseItem[];
  nextCursor: string | null;
  pageNumber: number;
  loading: boolean;
  errorState: ResponseBrowserError | null;
  onPrevious: () => void;
  onNext: () => void;
}

export function SurveyResponsesView({
  surveyId,
  items,
  nextCursor,
  pageNumber,
  loading,
  errorState,
  onPrevious,
  onNext,
}: SurveyResponsesViewProps) {
  if (loading && items.length === 0) {
    return (
      <div role="status" aria-label="Loading responses" className="space-y-4">
        <div aria-hidden="true" className="animate-pulse space-y-4">
          <div className="h-6 w-1/3 rounded bg-slate-200" />
          <div className="h-32 w-full rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (errorState?.kind === 'anonymous_disabled') {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
        <h2 className="text-xl font-bold text-amber-900">Individual responses disabled</h2>
        <p className="mt-2 text-sm text-amber-800">
          This survey is anonymous. Individual response browsing is disabled to protect respondent privacy.
        </p>
        <Link
          to={`/owner/surveys/${surveyId}/summary`}
          className="mt-4 inline-block text-sm font-semibold text-amber-900 underline hover:text-amber-950"
        >
          Back to summary
        </Link>
      </div>
    );
  }

  if (errorState?.kind === 'forbidden') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 shadow-sm">
        <h2 className="text-xl font-bold text-red-900">Access denied</h2>
        <p className="mt-2 text-sm text-red-700">You do not have permission to view individual responses for this survey.</p>
        <Link
          to="/owner/surveys"
          className="mt-4 inline-block text-sm font-semibold text-red-800 underline hover:text-red-950"
        >
          Back to surveys
        </Link>
      </div>
    );
  }

  if (errorState?.kind === 'not_found') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-3">
        <h2 className="text-xl font-bold text-slate-900">Survey Not Found</h2>
        <p className="text-sm text-slate-600">The requested survey could not be found.</p>
        <Link to="/owner/surveys" className="inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-800">
          Back to surveys
        </Link>
      </div>
    );
  }

  if (errorState?.kind === 'generic') {
    return (
      <div className="space-y-4">
        <p role="alert" aria-live="polite" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {errorState.message}
        </p>
        <Link to={`/owner/surveys/${surveyId}/summary`} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Back to summary
        </Link>
      </div>
    );
  }

  return (
    <section className="space-y-6" aria-labelledby="responses-heading">
      <div>
        <Link to={`/owner/surveys/${surveyId}/summary`} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          &larr; Back to summary
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="responses-heading" className="text-2xl font-bold text-slate-900">
              Individual Responses
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Page {pageNumber} · Ordered by submission time ascending
            </p>
          </div>
          <nav aria-label="Response pagination" className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrevious}
              disabled={loading || pageNumber <= 1}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            {nextCursor !== null && (
              <button
                type="button"
                onClick={onNext}
                disabled={loading}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                Next
              </button>
            )}
          </nav>
        </div>
      </div>

      {loading && (
        <p role="status" className="text-sm text-slate-500">Loading page {pageNumber}…</p>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">No responses submitted yet.</p>
        </div>
      ) : (
        <ol className="space-y-4">
          {items.map((item) => (
            <li key={item.responseId} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.respondent.fullName}</p>
                  <p className="text-xs text-slate-500">{item.respondent.email}</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleString()}</time>
                  <p className="font-mono text-[11px] text-slate-400">{item.responseId}</p>
                </div>
              </div>

              <dl className="space-y-3">
                {item.answers.map((answer) => (
                  <div key={answer.questionId} className="rounded-lg bg-slate-50 px-3 py-2">
                    <dt className="text-xs font-semibold text-slate-600">
                      {answer.order + 1}. {answer.prompt}
                    </dt>
                    <dd className={`mt-1 text-sm whitespace-pre-wrap ${answer.value === null ? 'italic text-slate-400' : 'text-slate-900'}`}>
                      {formatResponseAnswerValue(answer.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
