import { SurveyMode } from '@prisma/client';

export function getSubmissionIdentity(mode: SurveyMode, userId: string) {
  return {
    respondentId: mode === SurveyMode.IDENTIFIED ? userId : null,
    claimUserId: userId,
  };
}
