import { Prisma, QuestionType, SurveyMode } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { serializeCsv, type CsvCell } from '../utils/csv-export';
import { HttpError, NotFoundError } from '../utils/errors';
import { getNumberStats } from '../utils/number-stats';
import { parseUuid } from '../utils/uuid';
import { getAuthorizedSurvey } from './survey.service';

const identifiedHeader = [
  'survey_id', 'survey_title', 'response_id', 'submitted_at', 'respondent_id', 'respondent_full_name',
  'respondent_email', 'question_id', 'question_order', 'question_prompt', 'question_type', 'text_value',
  'number_value', 'date_value', 'selected_options_json',
];

const aggregateHeader = [
  'survey_id', 'survey_title', 'question_id', 'question_order', 'question_prompt', 'question_type', 'metric',
  'bucket_value', 'count', 'answered_count', 'total_responses', 'percentage', 'average', 'minimum', 'maximum',
];

const optionQuestionTypes = new Set<QuestionType>([
  QuestionType.SINGLE_CHOICE,
  QuestionType.MULTI_CHOICE,
  QuestionType.YES_NO,
  QuestionType.LIKERT,
]);

const textQuestionTypes = new Set<QuestionType>([QuestionType.SHORT_TEXT, QuestionType.LONG_TEXT]);

const identifiedQuestionsSelect = {
  orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
  select: {
    id: true,
    prompt: true,
    questionType: true,
    orderIndex: true,
    options: {
      orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
      select: { id: true, label: true },
    },
  },
} satisfies Prisma.Survey$questionsArgs;

const identifiedResponseSelect = {
  id: true,
  submittedAt: true,
  respondent: { select: { id: true, fullName: true, email: true } },
  answers: {
    select: {
      questionId: true,
      textValue: true,
      numberValue: true,
      dateValue: true,
      selectedOptions: { select: { optionId: true } },
    },
  },
} satisfies Prisma.SurveyResponseSelect;

const identifiedSurveyExportSelect = {
  id: true,
  title: true,
  questions: identifiedQuestionsSelect,
  responses: {
    orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    select: identifiedResponseSelect,
  },
} satisfies Prisma.SurveySelect;

const aggregateSurveyExportSelect = {
  id: true,
  title: true,
  _count: { select: { responses: true } },
  questions: {
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      prompt: true,
      questionType: true,
      orderIndex: true,
      options: {
        orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
        select: { id: true, label: true },
      },
      answers: {
        select: {
          textValue: true,
          numberValue: true,
          dateValue: true,
          selectedOptions: { select: { optionId: true } },
        },
      },
    },
  },
} satisfies Prisma.SurveySelect;

function numericStats(values: number[]) {
  const { average, min, max } = getNumberStats(values);
  return {
    average: average ?? '',
    minimum: min ?? '',
    maximum: max ?? '',
  };
}

type AggregateAnswer = {
  textValue: string | null;
  numberValue: number | null;
  dateValue: Date | null;
  selectedOptions: Array<{ optionId: string }>;
};

function getNumericValues(answers: Array<Pick<AggregateAnswer, 'numberValue'>>) {
  return answers
    .map((answer) => answer.numberValue)
    .filter((value): value is number => value !== null && Number.isInteger(value));
}

function countNumericValues(values: number[]) {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function countNonEmptyTextAnswers(answers: Array<Pick<AggregateAnswer, 'textValue'>>) {
  return answers.filter((answer) => typeof answer.textValue === 'string' && answer.textValue.trim().length > 0).length;
}

function countOptionAnswers(
  answers: Array<Pick<AggregateAnswer, 'selectedOptions'>>,
  options: Array<{ id: string }>
) {
  const counts = new Map<string, number>(options.map(({ id }) => [id, 0] as const));
  let answeredCount = 0;
  for (const answer of answers) {
    if (answer.selectedOptions.length > 0) answeredCount += 1;
    for (const { optionId } of answer.selectedOptions) {
      if (counts.has(optionId)) counts.set(optionId, (counts.get(optionId) ?? 0) + 1);
    }
  }
  return { answeredCount, counts };
}

function countDateAnswers(answers: Array<Pick<AggregateAnswer, 'dateValue'>>) {
  const counts = new Map<string, number>();
  for (const answer of answers) {
    if (!answer.dateValue) continue;
    const date = answer.dateValue.toISOString().slice(0, 10);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return [...counts].sort(([left], [right]) => left.localeCompare(right));
}

function aggregateRow(
  survey: { id: string; title: string; totalResponses: number },
  question: { id: string; orderIndex: number; prompt: string; questionType: QuestionType },
  metric: string,
  bucketValue: CsvCell,
  count: number,
  answeredCount: number,
  percentage: CsvCell,
  stats: ReturnType<typeof numericStats>
): CsvCell[] {
  return [
    survey.id, survey.title, question.id, question.orderIndex, question.prompt, question.questionType,
    metric, bucketValue, count, answeredCount, survey.totalResponses, percentage,
    stats.average, stats.minimum, stats.maximum,
  ];
}

async function identifiedCsv(surveyId: string): Promise<string> {
  const survey = await prisma.survey.findUnique({
    where: { id: surveyId, mode: SurveyMode.IDENTIFIED },
    select: identifiedSurveyExportSelect,
  });

  if (!survey) throw new NotFoundError('Survey not found.');

  const rows: CsvCell[][] = [identifiedHeader];
  for (const response of survey.responses) {
    const answers = new Map(response.answers.map((answer) => [answer.questionId, answer]));
    for (const question of survey.questions) {
      const answer = answers.get(question.id);
      const selectedIds = new Set(answer?.selectedOptions.map((item) => item.optionId) ?? []);
      const selectedOptions = question.options
        .filter((option) => selectedIds.has(option.id))
        .map(({ id: optionId, label }) => ({ optionId, label }));
      const isText = textQuestionTypes.has(question.questionType);
      const isNumber = question.questionType === QuestionType.RATING || question.questionType === QuestionType.INTEGER;
      const isDate = question.questionType === QuestionType.DATE;

      rows.push([
        survey.id,
        survey.title,
        response.id,
        response.submittedAt.toISOString(),
        response.respondent?.id ?? '',
        response.respondent?.fullName ?? '',
        response.respondent?.email ?? '',
        question.id,
        question.orderIndex,
        question.prompt,
        question.questionType,
        isText ? answer?.textValue ?? '' : '',
        isNumber ? answer?.numberValue ?? '' : '',
        isDate && answer?.dateValue ? { value: answer.dateValue.toISOString().slice(0, 10), text: false } : '',
        optionQuestionTypes.has(question.questionType) ? JSON.stringify(selectedOptions) : '',
      ]);
    }
  }

  return serializeCsv(rows);
}

async function aggregateCsv(surveyId: string): Promise<string> {
  const survey = await prisma.survey.findUnique({
    where: { id: surveyId, mode: SurveyMode.ANONYMOUS },
    select: aggregateSurveyExportSelect,
  });

  if (!survey) throw new NotFoundError('Survey not found.');
  const surveySummary = { id: survey.id, title: survey.title, totalResponses: survey._count.responses };
  const rows: CsvCell[][] = [aggregateHeader];

  for (const question of survey.questions) {
    const isOptionQuestion = optionQuestionTypes.has(question.questionType);
    const isTextQuestion = textQuestionTypes.has(question.questionType);
    const numericValues = getNumericValues(question.answers);
    const numericCounts = countNumericValues(numericValues);
    const stats = question.questionType === QuestionType.INTEGER || question.questionType === QuestionType.RATING
      ? numericStats(numericValues)
      : { average: '', minimum: '', maximum: '' };

    if (question.questionType === QuestionType.RATING) {
      for (const rating of [1, 2, 3, 4, 5]) {
        const count = numericCounts.get(rating) ?? 0;
        const percentage = numericValues.length ? Number(((count / numericValues.length) * 100).toFixed(2)) : '';
        rows.push(aggregateRow(surveySummary, question, 'count', rating, count, numericValues.length, percentage, stats));
      }
      continue;
    }

    if (isOptionQuestion) {
      const { answeredCount, counts } = countOptionAnswers(question.answers, question.options);
      for (const option of question.options) {
        const count = counts.get(option.id) ?? 0;
        const percentage = answeredCount ? Number(((count / answeredCount) * 100).toFixed(2)) : '';
        rows.push(aggregateRow(surveySummary, question, 'count', option.label, count, answeredCount, percentage, stats));
      }
      continue;
    }

    if (isTextQuestion) {
      const answeredCount = countNonEmptyTextAnswers(question.answers);
      rows.push(aggregateRow(surveySummary, question, 'answered_count', '', answeredCount, answeredCount, '', stats));
      continue;
    }

    if (question.questionType === QuestionType.INTEGER) {
      const buckets = numericCounts.size ? [...numericCounts].sort(([left], [right]) => left - right) : [[null, 0] as const];
      for (const [value, count] of buckets) {
        rows.push(aggregateRow(surveySummary, question, 'count', value, count, numericValues.length, '', stats));
      }
      continue;
    }

    if (question.questionType === QuestionType.DATE) {
      const dateCounts = countDateAnswers(question.answers);
      const buckets: Array<[string | null, number]> = dateCounts.length ? dateCounts : [[null, 0]];
      for (const [date, count] of buckets) {
        rows.push(aggregateRow(
          surveySummary,
          question,
          'count',
          date === null ? '' : { value: date, text: false },
          count,
          dateCounts.reduce((sum, [, dateCount]) => sum + dateCount, 0),
          '',
          stats
        ));
      }
    }
  }

  return serializeCsv(rows);
}

function identifiedAnswerValue(
  question: { questionType: QuestionType; options: Array<{ id: string; label: string }> },
  answer: {
    textValue: string | null;
    numberValue: number | null;
    dateValue: Date | null;
    selectedOptions: Array<{ optionId: string }>;
  } | undefined
) {
  if (!answer) return null;

  if (optionQuestionTypes.has(question.questionType)) {
    const selectedIds = new Set(answer.selectedOptions.map(({ optionId }) => optionId));
    const values = question.options
      .filter(({ id }) => selectedIds.has(id))
      .map(({ id: optionId, label }) => ({ optionId, label }));
    if (!values.length) return null;
    return question.questionType === QuestionType.MULTI_CHOICE ? values : values[0];
  }
  if (textQuestionTypes.has(question.questionType)) return answer.textValue;
  if (question.questionType === QuestionType.RATING || question.questionType === QuestionType.INTEGER) {
    return answer.numberValue;
  }
  if (question.questionType === QuestionType.DATE) return answer.dateValue?.toISOString().slice(0, 10) ?? null;
  return null;
}

type IdentifiedQuestion = Prisma.QuestionGetPayload<{ select: typeof identifiedQuestionsSelect.select }>;
type IdentifiedResponseRow = Prisma.SurveyResponseGetPayload<{ select: typeof identifiedResponseSelect }>;

function formatIdentifiedResponseItem(questions: IdentifiedQuestion[], response: IdentifiedResponseRow) {
  if (!response.respondent) throw new Error('Identified response is missing its respondent.');
  const answers = new Map(response.answers.map((answer) => [answer.questionId, answer]));
  return {
    responseId: response.id,
    submittedAt: response.submittedAt.toISOString(),
    respondent: {
      id: response.respondent.id,
      fullName: response.respondent.fullName,
      email: response.respondent.email,
    },
    answers: questions.map((question) => ({
      questionId: question.id,
      order: question.orderIndex,
      prompt: question.prompt,
      questionType: question.questionType,
      value: identifiedAnswerValue(question, answers.get(question.id)),
    })),
  };
}

export interface ResponseBrowserCursor {
  submittedAt: Date;
  responseId: string;
}

const ISO_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;

export function encodeResponseCursor(submittedAt: Date, responseId: string): string {
  return Buffer.from(JSON.stringify({ submittedAt: submittedAt.toISOString(), responseId }), 'utf8').toString('base64url');
}

export function decodeResponseCursor(raw: string): ResponseBrowserCursor | null {
  if (!raw || !BASE64URL_REGEX.test(raw)) return null;
  try {
    const decoded = Buffer.from(raw, 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const keys = Object.keys(parsed as Record<string, unknown>);
    if (keys.length !== 2 || !keys.includes('submittedAt') || !keys.includes('responseId')) return null;

    const { submittedAt, responseId } = parsed as { submittedAt: unknown; responseId: unknown };
    if (typeof submittedAt !== 'string' || !ISO_UTC_REGEX.test(submittedAt)) return null;
    if (typeof responseId !== 'string' || !parseUuid(responseId)) return null;

    const date = new Date(submittedAt);
    if (Number.isNaN(date.getTime()) || date.toISOString() !== submittedAt) return null;
    return { submittedAt: date, responseId };
  } catch {
    return null;
  }
}

async function identifiedJson(surveyId: string) {
  const survey = await prisma.survey.findUnique({
    where: { id: surveyId, mode: SurveyMode.IDENTIFIED },
    select: identifiedSurveyExportSelect,
  });

  if (!survey) throw new NotFoundError('Survey not found.');
  return {
    schemaVersion: 1,
    survey: { id: survey.id, title: survey.title, mode: SurveyMode.IDENTIFIED },
    responses: survey.responses.map((response) => formatIdentifiedResponseItem(survey.questions, response)),
  };
}

async function aggregateJson(surveyId: string) {
  const survey = await prisma.survey.findUnique({
    where: { id: surveyId, mode: SurveyMode.ANONYMOUS },
    select: aggregateSurveyExportSelect,
  });

  if (!survey) throw new NotFoundError('Survey not found.');
  const totalResponses = survey._count.responses;
  const questions = totalResponses === 0 ? [] : survey.questions.map((question) => {
    const base = {
      questionId: question.id,
      order: question.orderIndex,
      prompt: question.prompt,
      questionType: question.questionType,
    };

    if (optionQuestionTypes.has(question.questionType)) {
      const { answeredCount, counts } = countOptionAnswers(question.answers, question.options);
      return {
        ...base,
        answeredCount,
        options: question.options.map((option) => {
          const count = counts.get(option.id) ?? 0;
          return {
            label: option.label,
            count,
            percentage: answeredCount ? Number(((count / answeredCount) * 100).toFixed(2)) : 0,
          };
        }),
      };
    }

    if (textQuestionTypes.has(question.questionType)) {
      return {
        ...base,
        answeredCount: countNonEmptyTextAnswers(question.answers),
      };
    }

    if (question.questionType === QuestionType.RATING || question.questionType === QuestionType.INTEGER) {
      const values = getNumericValues(question.answers);
      const counts = countNumericValues(values);
      const numberStats = values.length ? getNumberStats(values) : null;
      if (question.questionType === QuestionType.RATING) {
        return {
          ...base,
          answeredCount: values.length,
          ratingDistribution: [1, 2, 3, 4, 5].map((value) => ({
            value,
            count: counts.get(value) ?? 0,
          })),
          numberStats,
        };
      }

      return {
        ...base,
        answeredCount: values.length,
        integerCounts: [...counts].sort(([left], [right]) => left - right).map(([value, count]) => ({ value, count })),
        numberStats,
      };
    }

    if (question.questionType === QuestionType.DATE) {
      const dateCounts = countDateAnswers(question.answers).map(([date, count]) => ({ date, count }));
      return {
        ...base,
        answeredCount: dateCounts.reduce((sum, { count }) => sum + count, 0),
        dateCounts,
      };
    }

    return { ...base, answeredCount: 0 };
  });

  return {
    schemaVersion: 1,
    survey: { id: survey.id, title: survey.title, mode: SurveyMode.ANONYMOUS },
    totalResponses,
    questions,
  };
}

export async function exportSurveyCsv(surveyId: string, ownerId: string): Promise<{ filename: string; csv: string }> {
  const authorized = await getAuthorizedSurvey(surveyId, ownerId);
  const survey = await prisma.survey.findUnique({ where: { id: authorized.id }, select: { id: true, mode: true } });
  if (!survey) throw new NotFoundError('Survey not found.');

  const identified = survey.mode === SurveyMode.IDENTIFIED;
  return {
    filename: `survey-${survey.id}-${identified ? 'identified' : 'aggregate'}.csv`,
    csv: identified ? await identifiedCsv(survey.id) : await aggregateCsv(survey.id),
  };
}

export async function exportSurveyJson(surveyId: string, ownerId: string): Promise<{ filename: string; json: string }> {
  const authorized = await getAuthorizedSurvey(surveyId, ownerId);
  const survey = await prisma.survey.findUnique({ where: { id: authorized.id }, select: { id: true, mode: true } });
  if (!survey) throw new NotFoundError('Survey not found.');

  const identified = survey.mode === SurveyMode.IDENTIFIED;
  const data = identified ? await identifiedJson(survey.id) : await aggregateJson(survey.id);
  return {
    filename: `survey-${survey.id}-${identified ? 'identified' : 'aggregate'}.json`,
    json: JSON.stringify(data),
  };
}

export async function listIdentifiedSurveyResponses(
  surveyId: string,
  ownerId: string,
  options: { limit: number; cursor?: ResponseBrowserCursor }
) {
  const authorized = await getAuthorizedSurvey(surveyId, ownerId);
  const survey = await prisma.survey.findUnique({
    where: { id: authorized.id },
    select: { id: true, mode: true, questions: identifiedQuestionsSelect },
  });
  if (!survey) throw new NotFoundError('Survey not found.');
  if (survey.mode !== SurveyMode.IDENTIFIED) {
    throw new HttpError(
      403,
      'ANONYMOUS_RAW_RESPONSES_DISABLED',
      'Individual response browsing is disabled for anonymous surveys.'
    );
  }

  const rows = await prisma.surveyResponse.findMany({
    where: {
      surveyId: survey.id,
      ...(options.cursor
        ? {
            OR: [
              { submittedAt: { gt: options.cursor.submittedAt } },
              { submittedAt: options.cursor.submittedAt, id: { gt: options.cursor.responseId } },
            ],
          }
        : {}),
    },
    orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    take: options.limit + 1,
    select: identifiedResponseSelect,
  });

  const hasMore = rows.length > options.limit;
  const pageRows = hasMore ? rows.slice(0, options.limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => formatIdentifiedResponseItem(survey.questions, row)),
    nextCursor: hasMore && lastRow ? encodeResponseCursor(lastRow.submittedAt, lastRow.id) : null,
  };
}
