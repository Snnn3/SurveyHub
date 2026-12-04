import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  SurveyResponsesView,
  formatResponseAnswerValue,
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
        error={null}
        isAnonymousDisabled={false}
        isForbidden={false}
        isNotFound={false}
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

test('denial and anonymous-disabled views omit protected response content', () => {
  const anonHtml = renderView({ items: [], isAnonymousDisabled: true });
  assert.match(anonHtml, /Individual responses disabled/);
  assert.doesNotMatch(anonHtml, /Student Respondent One/);

  const forbiddenHtml = renderView({ items: [], isForbidden: true });
  assert.match(forbiddenHtml, /Access denied/);
  assert.doesNotMatch(forbiddenHtml, /Student Respondent One/);
});
