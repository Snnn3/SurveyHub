import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { getApiErrorStatus, parseApiError } from '../api';
import {
  SurveyResponsesView,
  advancePagination,
  createEmptyPageData,
  createPaginationState,
  getActivePageData,
  getActivePagination,
  rewindPagination,
  type IdentifiedResponsePage,
  type ResponseBrowserError,
} from '../components/SurveyResponsesView';

export function SurveyResponsesPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [pagination, setPagination] = useState(() => createPaginationState(id));
  const [pageData, setPageData] = useState(() => createEmptyPageData(id));
  const [loading, setLoading] = useState(true);
  const activeIdRef = useRef(id);

  const activePagination = getActivePagination(pagination, id);
  const activePageData = getActivePageData(pageData, id);
  const isRoutePending = pageData.surveyId !== id;
  const activeLoading = loading || isRoutePending;
  const currentCursor = activePagination.cursorHistory[activePagination.pageIndex] ?? null;

  useEffect(() => {
    activeIdRef.current = id;
    setPagination((prev) => (prev.surveyId === id ? prev : createPaginationState(id)));
    setPageData((prev) => (prev.surveyId === id ? prev : createEmptyPageData(id)));
  }, [id]);

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setPageData((prev) => (prev.surveyId === id ? { ...prev, errorState: null } : createEmptyPageData(id)));

    const params: Record<string, string | number> = { limit: 25 };
    if (currentCursor) params.cursor = currentCursor;

    api.get<{ success: boolean; data: IdentifiedResponsePage }>(`/surveys/${id}/responses`, { params })
      .then((res) => {
        if (!isCurrent || activeIdRef.current !== id) return;
        setPageData({
          surveyId: id,
          items: res.data.data.items,
          nextCursor: res.data.data.nextCursor,
          errorState: null,
        });
      })
      .catch((err: unknown) => {
        if (!isCurrent || activeIdRef.current !== id) return;
        const status = getApiErrorStatus(err);
        const parsed = parseApiError(err, 'Failed to load survey responses.');
        let errorState: ResponseBrowserError;
        if (status === 403 && parsed.code === 'ANONYMOUS_RAW_RESPONSES_DISABLED') {
          errorState = { kind: 'anonymous_disabled' };
        } else if (status === 403) {
          errorState = { kind: 'forbidden' };
        } else if (status === 404) {
          errorState = { kind: 'not_found' };
        } else {
          errorState = { kind: 'generic', message: parsed.message };
        }
        // Clear protected content on any denial or failure (F-08 §6)
        setPageData({ surveyId: id, items: [], nextCursor: null, errorState });
      })
      .finally(() => {
        if (isCurrent && activeIdRef.current === id) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [id, currentCursor]);

  const handleNext = () => {
    if (activeLoading || !activePageData.nextCursor) return;
    setLoading(true);
    setPagination((prev) => advancePagination(prev, id, activePageData.nextCursor, false));
  };

  const handlePrevious = () => {
    if (activeLoading || activePagination.pageIndex <= 0) return;
    setLoading(true);
    setPagination((prev) => rewindPagination(prev, id, false));
  };

  return (
    <SurveyResponsesView
      surveyId={id}
      items={activePageData.items}
      nextCursor={activePageData.nextCursor}
      pageNumber={activePagination.pageIndex + 1}
      loading={activeLoading}
      errorState={activePageData.errorState}
      onPrevious={handlePrevious}
      onNext={handleNext}
    />
  );
}
