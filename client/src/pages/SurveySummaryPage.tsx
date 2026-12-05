import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiErrorMessage, getApiErrorStatus } from '../api';

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTI_CHOICE'
  | 'SHORT_TEXT'
  | 'LONG_TEXT'
  | 'YES_NO'
  | 'LIKERT'
  | 'RATING'
  | 'INTEGER'
  | 'DATE';

export interface OptionSummary {
  optionId: string;
  label: string;
  count: number;
  percentage: number;
}

export interface NumberStats {
  count: number;
  average: number | null;
  min: number | null;
  max: number | null;
}

export interface QuestionSummary {
  questionId: string;
  prompt: string;
  questionType: QuestionType;
  answeredCount: number;
  options?: OptionSummary[];
  textAnswers?: string[];
  numberStats?: NumberStats;
  ratingDistribution?: Array<{ rating: number; count: number }>;
  integerCounts?: Array<{ value: number; count: number }>;
  dateCounts?: Array<{ date: string; count: number }>;
}

export interface SurveySummary {
  surveyId: string;
  title: string;
  description: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  mode: 'IDENTIFIED' | 'ANONYMOUS';
  totalResponses: number;
  createdAt: string;
  questions: QuestionSummary[];
}

type ExportFormat = 'csv' | 'json';

interface SummaryQuestionChartProps {
  question: QuestionSummary;
  totalResponses: number;
  index: number;
}

function getBucketPercentage(count: number, answeredCount: number): number {
  return answeredCount > 0 ? Number(((count / answeredCount) * 100).toFixed(2)) : 0;
}

export function SummaryQuestionChart({ question, totalResponses, index }: SummaryQuestionChartProps) {
  const isText = question.questionType === 'SHORT_TEXT' || question.questionType === 'LONG_TEXT';
  const buckets = question.options?.map(({ optionId, label, count }) => ({ key: optionId, label, count }))
    ?? (question.questionType === 'RATING'
      ? [...(question.ratingDistribution ?? [])]
        .sort((left, right) => left.rating - right.rating)
        .map(({ rating, count }) => ({ key: String(rating), label: String(rating), count }))
      : question.questionType === 'INTEGER'
        ? [...(question.integerCounts ?? [])]
          .sort((left, right) => left.value - right.value)
          .map(({ value, count }) => ({ key: String(value), label: String(value), count }))
        : question.questionType === 'DATE'
          ? [...(question.dateCounts ?? [])]
            .sort((left, right) => left.date.localeCompare(right.date))
            .map(({ date, count }) => ({ key: date, label: date, count }))
          : []);

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <h3 className="text-base font-semibold text-slate-900">
          <span className="text-slate-500 mr-2">{index + 1}.</span>
          {question.prompt}
        </h3>
        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
          {question.answeredCount} answered / {totalResponses} total responses
        </span>
      </div>

      {question.answeredCount === 0 && (
        <p role="status" className="text-sm italic text-slate-500">
          {question.questionType === 'DATE' ? 'No date answers yet.' : 'No answers yet.'}
        </p>
      )}

      {isText ? (
        <div className="pt-2" aria-label={`${question.prompt} unlinked text answers`}>
          {(question.textAnswers ?? []).length === 0 ? (
            question.answeredCount > 0 && <p className="text-sm italic text-slate-500">No text answers available.</p>
          ) : (
            <ul className="space-y-2">
              {question.textAnswers!.map((answer, answerIndex) => (
                <li
                  key={answerIndex}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-800"
                >
                  {answer}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <ul className="space-y-3 pt-2" aria-label={`${question.prompt} distribution`}>
          {buckets.map(({ key, label, count }) => {
            const percentage = getBucketPercentage(count, question.answeredCount);
            const barWidth = Math.max(0, Math.min(percentage, 100));
            return (
              <li key={key} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-700">{label}</span>
                  <span className="font-medium text-slate-900">
                    {count} ({percentage.toFixed(2)}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={barWidth}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${label} percentage`}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div className="h-2.5 rounded-full bg-indigo-600 transition-all duration-300" style={{ width: `${barWidth}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {question.numberStats && (
        <div className="pt-2" aria-label={`${question.prompt} numeric summary`}>
          {question.numberStats.count === 0 ? (
            <p className="text-sm italic text-slate-500">No numeric answers yet.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div><dt className="text-xs text-slate-500">Count</dt><dd className="font-semibold text-slate-900">{question.numberStats.count}</dd></div>
              <div><dt className="text-xs text-slate-500">Average</dt><dd className="font-semibold text-slate-900">{question.numberStats.average}</dd></div>
              <div><dt className="text-xs text-slate-500">Minimum</dt><dd className="font-semibold text-slate-900">{question.numberStats.min}</dd></div>
              <div><dt className="text-xs text-slate-500">Maximum</dt><dd className="font-semibold text-slate-900">{question.numberStats.max}</dd></div>
            </dl>
          )}
        </div>
      )}
    </li>
  );
}

interface SummaryExportControlsProps {
  surveyId: string;
  mode: SurveySummary['mode'];
  exportingFormat: ExportFormat | null;
  onDownload: (format: ExportFormat) => void;
}

export function SummaryExportControls({ surveyId, mode, exportingFormat, onDownload }: SummaryExportControlsProps) {
  const isAnonymous = mode === 'ANONYMOUS';
  const label = (format: ExportFormat) => isAnonymous
    ? `aggregate only ${format.toUpperCase()} (no raw text)`
    : `identified ${format.toUpperCase()}`;

  return (
    <div className="flex flex-wrap gap-2">
      {mode === 'IDENTIFIED' && (
        <Link
          to={`/owner/surveys/${surveyId}/responses`}
          className="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100 transition"
        >
          Browse responses
        </Link>
      )}
      {(['csv', 'json'] as const).map((format) => (
        <button
          key={format}
          type="button"
          onClick={() => onDownload(format)}
          disabled={exportingFormat !== null}
          aria-label={isAnonymous
            ? `Download aggregate only ${format.toUpperCase()}; raw text answers are omitted`
            : `Download identified ${format.toUpperCase()} with raw answers`}
          className="inline-flex items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          {exportingFormat === format
            ? `Preparing ${label(format)}…`
            : `Download ${label(format)}`}
        </button>
      ))}
    </div>
  );
}

export function SummaryErrorMessage({ message }: { message: string }) {
  return (
    <p role="alert" aria-live="polite" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
      {message}
    </p>
  );
}

// Consistent with OwnerSurveysPage status badge palette (SDS §3.3)
function statusBadgeClass(status: SurveySummary['status']): string {
  switch (status) {
    case 'PUBLISHED':
      return 'border-emerald-200 bg-emerald-100 text-emerald-800';
    case 'DRAFT':
      return 'border-amber-200 bg-amber-100 text-amber-800';
    case 'CLOSED':
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700';
  }
}

export function SurveySummaryPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [summary, setSummary] = useState<SurveySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [isNotFound, setIsNotFound] = useState(false);
  const activeIdRef = useRef(id);

  useEffect(() => {
    activeIdRef.current = id;
    let isCurrent = true;

    // Reset state and clear previous summary to avoid stale data during route changes
    setSummary(null);
    setLoading(true);
    setRefreshing(false);
    setError(null);
    setRefreshError(null);
    setExportingFormat(null);
    setIsForbidden(false);
    setIsNotFound(false);

    api.get<{ success: boolean; data: SurveySummary }>(`/surveys/${id}/summary`)
      .then((res) => {
        // Discard response if route id changed while request was in flight
        if (isCurrent && activeIdRef.current === id) {
          setSummary(res.data.data);
        }
      })
      .catch((err: unknown) => {
        if (!isCurrent || activeIdRef.current !== id) return;
        const status = getApiErrorStatus(err);
        if (status === 403) {
          setIsForbidden(true);
        } else if (status === 404) {
          setIsNotFound(true);
        } else {
          setError(getApiErrorMessage(err, 'Failed to load survey summary.'));
        }
      })
      .finally(() => {
        if (isCurrent && activeIdRef.current === id) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [id]);

  const handleRefresh = async () => {
    const targetId = id;
    setRefreshing(true);
    setRefreshError(null);

    try {
      const res = await api.get<{ success: boolean; data: SurveySummary }>(`/surveys/${targetId}/summary`);
      if (activeIdRef.current === targetId) {
        setSummary(res.data.data);
      }
    } catch (err: unknown) {
      if (activeIdRef.current === targetId) {
        const status = getApiErrorStatus(err);
        if (status === 403) {
          // F-04 §5.3 requires access-denied view without survey data
          setSummary(null);
          setIsForbidden(true);
        } else if (status === 404) {
          // Survey was deleted or not found: clear summary data and transition to 404 view
          setSummary(null);
          setIsNotFound(true);
        } else {
          // Transient failure (network/server error): preserve existing summary and show alert for retry
          setRefreshError(getApiErrorMessage(err, 'Failed to refresh survey summary.'));
        }
      }
    } finally {
      if (activeIdRef.current === targetId) {
        setRefreshing(false);
      }
    }
  };

  const handleDownload = async (format: ExportFormat) => {
    const targetId = id;
    setExportingFormat(format);
    setError(null);

    try {
      const response = await api.get<Blob>(`/surveys/${targetId}/export?format=${format}`, { responseType: 'blob' });
      if (activeIdRef.current !== targetId || !summary) return;

      const mode = summary.mode === 'IDENTIFIED' ? 'identified' : 'aggregate';
      const contentType = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
      const url = URL.createObjectURL(new Blob([response.data], { type: contentType }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `survey-${targetId}-${mode}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err: unknown) {
      if (activeIdRef.current !== targetId) return;
      setSummary(null);
      const status = getApiErrorStatus(err);
      if (status === 403) {
        setIsForbidden(true);
      } else if (status === 404) {
        setIsNotFound(true);
      } else {
        setError(getApiErrorMessage(err, `Failed to download survey ${format.toUpperCase()}.`));
      }
    } finally {
      if (activeIdRef.current === targetId) setExportingFormat(null);
    }
  };

  if (loading && !summary) {
    return (
      <div role="status" aria-label="Loading survey summary" className="space-y-6">
        <div aria-hidden="true" className="animate-pulse space-y-4">
          <div className="h-6 w-1/4 rounded bg-slate-200" />
          <div className="h-10 w-2/3 rounded bg-slate-200" />
          <div className="h-24 w-full rounded-xl bg-slate-100" />
          <div className="h-48 w-full rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  // Access denied view for 403 without rendering any survey data per F-04 §5.3
  if (isForbidden) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 shadow-sm">
        <h2 className="text-xl font-bold text-red-900">Access denied</h2>
        <p className="mt-2 text-sm text-red-700">You do not have permission to view this survey summary.</p>
        <Link
          to="/owner/surveys"
          className="mt-4 inline-block text-sm font-semibold text-red-800 hover:text-red-950 underline"
        >
          Back to surveys
        </Link>
      </div>
    );
  }

  // Not found page per SDS §3.2
  if (isNotFound) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-3">
        <h2 className="text-xl font-bold text-slate-900">Survey Not Found</h2>
        <p className="text-sm text-slate-600">The requested survey summary could not be found.</p>
        <Link
          to="/owner/surveys"
          className="inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-800"
        >
          Back to surveys
        </Link>
      </div>
    );
  }

  // Initial load error when no summary is available
  if (error || !summary) {
    return (
      <div className="space-y-4">
        <SummaryErrorMessage message={error || 'Survey summary not found.'} />
        <Link to="/owner/surveys" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Back to surveys
        </Link>
      </div>
    );
  }

  return (
    <section className="space-y-6" aria-labelledby="summary-heading">
      <div>
        <Link to="/owner/surveys" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          &larr; Back to surveys
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="summary-heading" className="text-2xl font-bold text-slate-900">
              {summary.title}
            </h2>
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(summary.status)}`}>
              {summary.status}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 transition"
            >
              {refreshing ? 'Refreshing…' : 'Refresh results'}
            </button>
            <SummaryExportControls
              surveyId={summary.surveyId}
              mode={summary.mode}
              exportingFormat={exportingFormat}
              onDownload={handleDownload}
            />
          </div>
        </div>
        {summary.description && (
          <p className="mt-2 text-sm text-slate-600">{summary.description}</p>
        )}
        <p className="mt-1 text-xs text-slate-500">
          Created on {new Date(summary.createdAt).toLocaleDateString()}
        </p>
      </div>

      {/* Non-blocking refresh error banner when existing summary is preserved */}
      {refreshError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-center justify-between rounded-lg bg-red-50 p-4 text-sm text-red-700 shadow-sm border border-red-100"
        >
          <span>{refreshError}</span>
          <button
            type="button"
            onClick={() => setRefreshError(null)}
            className="ml-4 text-xs font-semibold text-red-800 underline hover:text-red-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total responses</p>
        <p className="mt-2 text-3xl font-extrabold text-slate-900">{summary.totalResponses}</p>
      </div>

      {/* Empty State Banner when totalResponses = 0 (F-04 §5.3 line 50) */}
      {summary.totalResponses === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <p className="text-sm font-medium text-slate-700">No responses submitted yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Below is your question outline. Refresh this page or click "Refresh results" to check for new submissions as respondents complete your survey.
          </p>
        </div>
      )}

      {/* Question Breakdown (rendered both when responses exist and when zero per F-04 §5.3 lines 44-46) */}
      <ol className="space-y-6">
        {summary.questions.map((question, index) => (
          <SummaryQuestionChart
            key={question.questionId}
            question={question}
            totalResponses={summary.totalResponses}
            index={index}
          />
        ))}
      </ol>
    </section>
  );
}
