import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { getApiErrorStatus, parseApiError } from '../api';
import {
  SurveyResponsesView,
  advancePagination,
  createPaginationState,
  getActivePagination,
  rewindPagination,
  type IdentifiedResponseItem,
  type IdentifiedResponsePage,
  type ResponseBrowserError,
} from '../components/SurveyResponsesView';

export function SurveyResponsesPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [pagination, setPagination] = useState(() => createPaginationState(id));
  const [items, setItems] = useState<IdentifiedResponseItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<ResponseBrowserError | null>(null);
  const activeIdRef = useRef(id);

  const activePagination = getActivePagination(pagination, id);
  const currentCursor = activePagination.cursorHistory[activePagination.pageIndex] ?? null;

  useEffect(() => {
    activeIdRef.current = id;
    setPagination((prev) => (prev.surveyId === id ? prev : createPaginationState(id)));
    setItems([]);
    setNextCursor(null);
  }, [id]);

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setErrorState(null);

    const params: Record<string, string | number> = { limit: 25 };
    if (currentCursor) params.cursor = currentCursor;

    api.get<{ success: boolean; data: IdentifiedResponsePage }>(`/surveys/${id}/responses`, { params })
      .then((res) => {
        if (!isCurrent || activeIdRef.current !== id) return;
        setItems(res.data.data.items);
        setNextCursor(res.data.data.nextCursor);
      })
      .catch((err: unknown) => {
        if (!isCurrent || activeIdRef.current !== id) return;
        // Clear protected content on any denial or failure (F-08 §6)
        setItems([]);
        setNextCursor(null);
        const status = getApiErrorStatus(err);
        const parsed = parseApiError(err, 'Failed to load survey responses.');
        if (status === 403 && parsed.code === 'ANONYMOUS_RAW_RESPONSES_DISABLED') {
          setErrorState({ kind: 'anonymous_disabled' });
        } else if (status === 403) {
          setErrorState({ kind: 'forbidden' });
        } else if (status === 404) {
          setErrorState({ kind: 'not_found' });
        } else {
          setErrorState({ kind: 'generic', message: parsed.message });
        }
      })
      .finally(() => {
        if (isCurrent && activeIdRef.current === id) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [id, currentCursor]);

  const handleNext = () => {
    if (loading || !nextCursor) return;
    setLoading(true);
    setPagination((prev) => advancePagination(prev, id, nextCursor, false));
  };

  const handlePrevious = () => {
    if (loading || activePagination.pageIndex <= 0) return;
    setLoading(true);
    setPagination((prev) => rewindPagination(prev, id, false));
  };

  return (
    <SurveyResponsesView
      surveyId={id}
      items={items}
      nextCursor={nextCursor}
      pageNumber={activePagination.pageIndex + 1}
      loading={loading}
      errorState={errorState}
      onPrevious={handlePrevious}
      onNext={handleNext}
    />
  );
}
