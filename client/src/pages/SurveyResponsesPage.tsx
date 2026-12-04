import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { getApiErrorStatus, parseApiError } from '../api';
import {
  SurveyResponsesView,
  type IdentifiedResponseItem,
  type IdentifiedResponsePage,
} from '../components/SurveyResponsesView';

export function SurveyResponsesPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [cursorHistory, setCursorHistory] = useState<Array<string | null>>([null]);
  const [pageIndex, setPageIndex] = useState(0);
  const [items, setItems] = useState<IdentifiedResponseItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAnonymousDisabled, setIsAnonymousDisabled] = useState(false);
  const [isForbidden, setIsForbidden] = useState(false);
  const [isNotFound, setIsNotFound] = useState(false);
  const activeIdRef = useRef(id);

  useEffect(() => {
    activeIdRef.current = id;
    setCursorHistory([null]);
    setPageIndex(0);
    setItems([]);
    setNextCursor(null);
  }, [id]);

  const currentCursor = cursorHistory[pageIndex] ?? null;

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setError(null);
    setIsAnonymousDisabled(false);
    setIsForbidden(false);
    setIsNotFound(false);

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
          setIsAnonymousDisabled(true);
        } else if (status === 403) {
          setIsForbidden(true);
        } else if (status === 404) {
          setIsNotFound(true);
        } else {
          setError(parsed.message);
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
    if (!nextCursor) return;
    setCursorHistory((prev) => [...prev.slice(0, pageIndex + 1), nextCursor]);
    setPageIndex((prev) => prev + 1);
  };

  const handlePrevious = () => {
    if (pageIndex <= 0) return;
    setPageIndex((prev) => prev - 1);
  };

  return (
    <SurveyResponsesView
      surveyId={id}
      items={items}
      nextCursor={nextCursor}
      pageNumber={pageIndex + 1}
      loading={loading}
      error={error}
      isAnonymousDisabled={isAnonymousDisabled}
      isForbidden={isForbidden}
      isNotFound={isNotFound}
      onPrevious={handlePrevious}
      onNext={handleNext}
    />
  );
}
