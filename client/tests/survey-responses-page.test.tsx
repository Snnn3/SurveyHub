import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  SurveyResponsesView,
  advancePagination,
  createEmptyPageData,
  createPaginationState,
  formatResponseAnswerValue,
  getActivePageData,
  getActivePagination,
  rewindPagination,
  type IdentifiedResponseItem,
} from '../src/components/SurveyResponsesView';

const sampleItem: IdentifiedResponseItem = {
  responseId: '00000000-0000-4000-8000-000000000001',
  submittedAt: '2030-01-01T10:00:00.000Z',
  respondent: {
    id: 'user-1',
    fullName: 'Student Respondent One',
    email: 'resp1@survey.local',
  },
  answers: [
    { questionId: 'q1', order: 0, prompt: 'Single', questionType: 'SINGLE_CHOICE', value: { optionId: 'o1', label: 'Alpha' } },
    { questionId: 'q2', order: 1, prompt: 'Multi', questionType: 'MULTI_CHOICE', value: [{ optionId: 'o2', label: 'One' }, { optionId: 'o3', label: 'Two' }] },
    { questionId: 'q3', order: 2, prompt: 'Optional text', questionType: 'SHORT_TEXT', value: null },
    { questionId: 'q4', order: 3, prompt: 'Integer', questionType: 'INTEGER', value: 42 },
    { questionId: 'q5', order: 4, prompt: 'Date', questionType: 'DATE', value: '2030-01-15' },
  ],
};

function renderView(props: Partial<Parameters<typeof SurveyResponsesView>[0]> = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SurveyResponsesView
        surveyId="survey-1"
        items={[sampleItem]}
        nextCursor="opaque-cursor"
        pageNumber={1}
        loading={false}
        errorState={null}
        onPrevious={() => undefined}
        onNext={() => undefined}
        {...props}
      />
    </MemoryRouter>
  );
}

test('formatResponseAnswerValue formats all typed answer shapes and null', () => {
  assert.equal(formatResponseAnswerValue({ optionId: 'o1', label: 'Alpha' }), 'Alpha');
  assert.equal(formatResponseAnswerValue([{ optionId: 'o1', label: 'One' }, { optionId: 'o2', label: 'Two' }]), 'One, Two');
  assert.equal(formatResponseAnswerValue('Hello'), 'Hello');
  assert.equal(formatResponseAnswerValue(5), '5');
  assert.equal(formatResponseAnswerValue('2030-01-15'), '2030-01-15');
  assert.equal(formatResponseAnswerValue(null), 'Unanswered');
});

test('shows respondent details, typed answers, and Next button when nextCursor is present', () => {
  const html = renderView({ nextCursor: 'opaque-cursor' });
  assert.match(html, /Student Respondent One/);
  assert.match(html, /resp1@survey\.local/);
  assert.match(html, /Alpha/);
  assert.match(html, /One, Two/);
  assert.match(html, /Unanswered/);
  assert.match(html, />Next</);
});

test('hides Next button when nextCursor is null', () => {
  const html = renderView({ nextCursor: null });
  assert.doesNotMatch(html, />Next</);
  assert.match(html, />Previous</);
});

test('renders empty state when there are no responses', () => {
  const html = renderView({ items: [], nextCursor: null });
  assert.match(html, /No responses submitted yet\./);
  assert.doesNotMatch(html, />Next</);
});

test('denial, anonymous-disabled, and generic error views omit protected response content even if stale items are passed', () => {
  const anonHtml = renderView({ items: [sampleItem], errorState: { kind: 'anonymous_disabled' } });
  assert.match(anonHtml, /Individual responses disabled/);
  assert.doesNotMatch(anonHtml, /Student Respondent One/);

  const forbiddenHtml = renderView({ items: [sampleItem], errorState: { kind: 'forbidden' } });
  assert.match(forbiddenHtml, /Access denied/);
  assert.doesNotMatch(forbiddenHtml, /Student Respondent One/);

  const genericHtml = renderView({ items: [sampleItem], errorState: { kind: 'generic', message: 'Temporary error' } });
  assert.match(genericHtml, /Temporary error/);
  assert.doesNotMatch(genericHtml, /Student Respondent One/);
});

test('pagination state preserves exact cursors across Next/Previous, ignores double-click while loading, and resets on survey change', () => {
  const page1 = createPaginationState('survey-1');
  const page2 = advancePagination(page1, 'survey-1', 'cursor-page-2', false);
  assert.deepEqual(page2, { surveyId: 'survey-1', cursorHistory: [null, 'cursor-page-2'], pageIndex: 1 });

  // Double-click while loading is ignored (cannot advance to page 3 with missing cursor)
  const ignoredDoubleClick = advancePagination(page2, 'survey-1', 'cursor-page-2', true);
  assert.deepEqual(ignoredDoubleClick, page2);

  // Rewind returns to exact page 1 cursor (null)
  const backToPage1 = rewindPagination(page2, 'survey-1', false);
  assert.deepEqual(backToPage1, { surveyId: 'survey-1', cursorHistory: [null, 'cursor-page-2'], pageIndex: 0 });
  assert.equal(backToPage1.cursorHistory[backToPage1.pageIndex], null);

  // Switching to a different survey resets immediately to page 1 with null cursor
  const switched = getActivePagination(page2, 'survey-2');
  assert.deepEqual(switched, { surveyId: 'survey-2', cursorHistory: [null], pageIndex: 0 });
});

test('route switch immediately hides previous survey items before effects run', () => {
  const surveyAData = {
    surveyId: 'survey-1',
    items: [sampleItem],
    nextCursor: 'cursor-from-survey-1',
    errorState: null,
  };

  // Same survey retains loaded items
  assert.equal(getActivePageData(surveyAData, 'survey-1').items.length, 1);

  // Navigating to survey-2 immediately yields empty page data and renders loading without Survey A data
  const activeForB = getActivePageData(surveyAData, 'survey-2');
  assert.deepEqual(activeForB, createEmptyPageData('survey-2'));

  const html = renderView({
    surveyId: 'survey-2',
    items: activeForB.items,
    nextCursor: activeForB.nextCursor,
    loading: true,
    errorState: activeForB.errorState,
  });
  assert.match(html, /Loading responses/);
  assert.doesNotMatch(html, /Student Respondent One/);
  assert.doesNotMatch(html, /resp1@survey\.local/);
});
