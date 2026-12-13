import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  SummaryExportControls,
  SummaryErrorMessage,
  SummaryQuestionChart,
  type QuestionSummary,
} from '../src/pages/SurveySummaryPage';

function question(questionType: QuestionSummary['questionType'], values: Partial<QuestionSummary> = {}): QuestionSummary {
  return {
    questionId: questionType,
    prompt: `${questionType} question`,
    questionType,
    answeredCount: 1,
    ...values,
  };
}

function renderChart(summary: QuestionSummary, totalResponses = 4): string {
  return renderToStaticMarkup(
    <SummaryQuestionChart question={summary} totalResponses={totalResponses} index={0} />
  );
}

function renderControls(props: Partial<Parameters<typeof SummaryExportControls>[0]> = {}): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SummaryExportControls
        surveyId="survey-1"
        mode="IDENTIFIED"
        exportingFormat={null}
        onDownload={() => undefined}
        {...props}
      />
    </MemoryRouter>
  );
}

test('renders each question type with deterministic buckets and no text chart', () => {
  const charts = [
    renderChart(question('SINGLE_CHOICE', { options: [
      { optionId: 'a', label: 'Alpha', count: 1, percentage: 100 },
      { optionId: 'b', label: 'Beta', count: 0, percentage: 0 },
    ] })),
    renderChart(question('MULTI_CHOICE', { answeredCount: 4, options: [
      { optionId: 'a', label: 'One', count: 2, percentage: 50 },
      { optionId: 'b', label: 'Two', count: 3, percentage: 75 },
    ] })),
    renderChart(question('YES_NO', { options: [
      { optionId: 'yes', label: 'Yes', count: 1, percentage: 100 },
      { optionId: 'no', label: 'No', count: 0, percentage: 0 },
    ] })),
    renderChart(question('LIKERT', { options: [
      { optionId: '1', label: 'Strongly disagree', count: 0, percentage: 0 },
      { optionId: '2', label: 'Disagree', count: 0, percentage: 0 },
      { optionId: '3', label: 'Neither agree nor disagree', count: 1, percentage: 100 },
      { optionId: '4', label: 'Agree', count: 0, percentage: 0 },
      { optionId: '5', label: 'Strongly agree', count: 0, percentage: 0 },
    ] })),
    renderChart(question('RATING', { answeredCount: 2, numberStats: { count: 2, average: 3, min: 1, max: 5 }, ratingDistribution: [
      { rating: 1, count: 1 }, { rating: 2, count: 0 }, { rating: 3, count: 0 },
      { rating: 4, count: 0 }, { rating: 5, count: 1 },
    ] })),
    renderChart(question('INTEGER', { answeredCount: 3, numberStats: { count: 3, average: 6, min: 2, max: 12 }, integerCounts: [
      { value: 12, count: 1 }, { value: 2, count: 2 },
    ] })),
    renderChart(question('DATE', { answeredCount: 2, dateCounts: [
      { date: '2030-02-01', count: 1 }, { date: '2030-01-01', count: 1 },
    ] })),
    renderChart(question('SHORT_TEXT', { textAnswers: ['A short response'] })),
    renderChart(question('LONG_TEXT', { textAnswers: ['A long response'] })),
  ];

  assert.match(charts[0], /Alpha[\s\S]*Beta/);
  assert.match(charts[1], /50\.00%[\s\S]*75\.00%/);
  assert.match(charts[2], /Yes[\s\S]*No/);
  assert.match(charts[3], /Strongly disagree[\s\S]*Disagree[\s\S]*Neither agree[\s\S]*Agree[\s\S]*Strongly agree/);
  assert.match(charts[4], /aria-label="1 percentage"[\s\S]*aria-label="5 percentage"/);
  assert.ok(charts[4].includes('1 (50.00%)'));
  assert.equal(charts[4].match(/50\.00%/g)?.length, 2);
  assert.match(charts[5], /2[\s\S]*12/);
  assert.ok(charts[5].indexOf('>2<') < charts[5].indexOf('>12<'));
  assert.match(charts[6], /2030-01-01[\s\S]*2030-02-01/);
  assert.match(charts[7], /A short response/);
  assert.match(charts[8], /A long response/);
  assert.doesNotMatch(charts[7], /progressbar/);
  assert.doesNotMatch(charts[8], /progressbar/);
  assert.ok(charts.every((html) => /\d+ answered \/ 4 total responses/.test(html)));
});

test('shows zero-answer state, keeps configured buckets, and avoids invalid percentages', () => {
  const emptyQuestions: QuestionSummary[] = [
    question('SINGLE_CHOICE', { answeredCount: 0, options: [{ optionId: 'zero', label: 'No selections', count: 0, percentage: 0 }] }),
    question('MULTI_CHOICE', { answeredCount: 0, options: [{ optionId: 'zero', label: 'No selections', count: 0, percentage: 0 }] }),
    question('YES_NO', { answeredCount: 0, options: [{ optionId: 'yes', label: 'Yes', count: 0, percentage: 0 }, { optionId: 'no', label: 'No', count: 0, percentage: 0 }] }),
    question('LIKERT', { answeredCount: 0, options: ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree'].map((label) => ({ optionId: label, label, count: 0, percentage: 0 })) }),
    question('RATING', { answeredCount: 0, ratingDistribution: [1, 2, 3, 4, 5].map((rating) => ({ rating, count: 0 })), numberStats: { count: 0, average: null, min: null, max: null } }),
    question('INTEGER', { answeredCount: 0, integerCounts: [], numberStats: { count: 0, average: null, min: null, max: null } }),
    question('DATE', { answeredCount: 0, dateCounts: [] }),
    question('SHORT_TEXT', { answeredCount: 0, textAnswers: [] }),
    question('LONG_TEXT', { answeredCount: 0, textAnswers: [] }),
  ];
  const charts = emptyQuestions.map((emptyQuestion) => renderChart(emptyQuestion, 0));

  assert.ok(charts.every((html, index) => html.includes(index === 6 ? 'No date answers yet.' : 'No answers yet.')));
  assert.match(charts[0], /No selections/);
  assert.match(charts[0], /0\.00%/);
  assert.match(charts[4], /aria-label="5 percentage"/);
  assert.ok(charts.every((html) => !/NaN|Infinity/.test(html)));
});

test('shows export controls for both formats with anonymous privacy labels and identified-only browsing', () => {
  const identified = renderControls();
  const anonymous = renderControls({ mode: 'ANONYMOUS' });

  assert.match(identified, /Download identified CSV/);
  assert.match(identified, /Download identified JSON/);
  assert.match(identified, /Browse responses/);
  assert.match(anonymous, /Download aggregate only CSV \(no raw text\)/);
  assert.match(anonymous, /Download aggregate only JSON \(no raw text\)/);
  assert.doesNotMatch(anonymous, /Browse responses/);
});

test('reports download-in-progress and safe export errors', () => {
  const busy = renderControls({ mode: 'ANONYMOUS', exportingFormat: 'json' });
  const failed = renderToStaticMarkup(<SummaryErrorMessage message="Failed to download survey JSON." />);

  assert.match(busy, /Preparing aggregate only JSON/);
  assert.match(busy, /disabled/);
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Failed to download survey JSON\./);
});
