import { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/errors';
import { getValidUuid } from '../utils/uuid';
import { formatZodDetails } from '../validators/validation';
import { parseSurveyInput, parseSurveyMetadataInput } from '../validators/survey.validator';
import * as surveyService from '../services/survey.service';
import * as surveyExportService from '../services/survey-export.service';
import * as surveyPolicyService from '../services/survey-policy.service';

export async function listOwnerSurveys(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ownerId = req.auth!.id;
    const data = await surveyService.listOwnerSurveys(ownerId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  const parsed = parseSurveyInput(req.body);
  if (!parsed.success) {
    next(
      new HttpError(
        400,
        'VALIDATION_ERROR',
        'Invalid survey data.',
        formatZodDetails(parsed.error)
      )
    );
    return;
  }

  try {
    const ownerId = req.auth!.id;
    const survey = await surveyService.createSurvey(ownerId, parsed.data);
    res.status(201).json({ success: true, data: survey });
  } catch (error) {
    next(error);
  }
}

export async function getSurveyById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;
    const survey = await surveyService.getSurveyById(id, ownerId);
    res.status(200).json({ success: true, data: survey });
  } catch (error) {
    next(error);
  }
}

export async function updateSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const surveyId = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;

    // Guard ownership and draft status per Spec F-02 Section 3.4 (1. Verify owner and DRAFT)
    // and STS-F02-10 before shape validation to reject edits on non-draft surveys regardless of payload shape.
    await surveyService.assertSurveyEditable(surveyId, ownerId);

    const parsed = parseSurveyInput(req.body);
    if (!parsed.success) {
      next(
        new HttpError(
          400,
          'VALIDATION_ERROR',
          'Invalid survey structure.',
          formatZodDetails(parsed.error)
        )
      );
      return;
    }

    // Service-level domain validation (verifying DRAFT status) runs inside the transaction
    // in updateSurvey after shape validation, adhering to SDS §4.5 & §1.3.
    const updated = await surveyService.updateSurvey(surveyId, ownerId, parsed.data);
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function updateSurveyMetadata(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const surveyId = getValidUuid(req.params.id, 'Survey');
    const parsed = parseSurveyMetadataInput(req.body);
    if (!parsed.success) {
      next(
        new HttpError(
          400,
          'VALIDATION_ERROR',
          'Invalid survey metadata.',
          formatZodDetails(parsed.error)
        )
      );
      return;
    }

    const ownerId = req.auth!.id;
    const updated = await surveyService.updateSurveyMetadata(surveyId, ownerId, parsed.data);
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function deleteSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;
    await surveyService.deleteSurvey(id, ownerId);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function publishSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;
    const published = await surveyService.publishSurvey(id, ownerId);
    res.status(200).json({ success: true, data: published });
  } catch (error) {
    next(error);
  }
}

export async function closeSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;
    const closed = await surveyService.closeSurvey(id, ownerId);
    res.status(200).json({ success: true, data: closed });
  } catch (error) {
    next(error);
  }
}

export async function getSurveySummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const ownerId = req.auth!.id;
    const summary = await surveyService.getSurveySummary(id, ownerId);
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
}

export async function exportSurvey(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const format = req.query.format;
    if (format !== 'csv' && format !== 'json') {
      throw new HttpError(400, 'VALIDATION_ERROR', "Unsupported export format. Use 'csv' or 'json'.");
    }
    const id = getValidUuid(req.params.id, 'Survey');
    if (format === 'json') {
      const result = await surveyExportService.exportSurveyJson(id, req.auth!.id);
      res.status(200).attachment(result.filename).type('json').send(result.json);
      return;
    }
    const result = await surveyExportService.exportSurveyCsv(id, req.auth!.id);
    res.status(200).attachment(result.filename).send(result.csv);
  } catch (error) {
    next(error);
  }
}

export async function listSurveyResponses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    let limit = 25;
    if (req.query.limit !== undefined) {
      if (typeof req.query.limit !== 'string' || !/^\d+$/.test(req.query.limit)) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Limit must be an integer between 1 and 100.');
      }
      limit = Number(req.query.limit);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Limit must be an integer between 1 and 100.');
      }
    }

    let cursor: surveyExportService.ResponseBrowserCursor | undefined;
    if (req.query.cursor !== undefined) {
      if (typeof req.query.cursor !== 'string') {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid pagination cursor.');
      }
      const parsed = surveyExportService.decodeResponseCursor(req.query.cursor);
      if (!parsed) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid pagination cursor.');
      }
      cursor = parsed;
    }

    const id = getValidUuid(req.params.id, 'Survey');
    const data = await surveyExportService.listIdentifiedSurveyResponses(id, req.auth!.id, { limit, cursor });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getSurveyEligibility(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const data = await surveyPolicyService.getSurveyEligibility(id, req.auth!.id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function replaceSurveyEligibility(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const data = await surveyPolicyService.replaceSurveyEligibility(id, req.auth!.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getSurveySchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const data = await surveyPolicyService.getSurveySchedule(id, req.auth!.id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateSurveySchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = getValidUuid(req.params.id, 'Survey');
    const data = await surveyPolicyService.updateSurveySchedule(id, req.auth!.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
