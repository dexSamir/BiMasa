import {createHmac} from 'node:crypto';
import {z} from 'zod';

const answers = z.object({
  understand:z.boolean().optional(), controls:z.boolean().optional(), chat:z.boolean().optional(),
  meeting:z.boolean().optional(), replay:z.boolean().optional(), recommend:z.boolean().optional(),
}).strict();

const survey = z.object({
  kind:z.literal('survey'), roomId:z.string().uuid(), resultVersion:z.number().int().nonnegative(),
  answers, text:z.string().trim().max(1200).optional(),
}).strict().refine(input => Boolean(input.text) || Object.values(input.answers).some(value => value !== undefined));

export const betaFeedbackInput = z.union([
  z.object({kind:z.enum(['feedback','bug']), text:z.string().trim().min(10).max(1200), requestId:z.string().uuid().optional()}).strict(),
  survey,
]);

export type SurveyAnswers = z.infer<typeof answers>;

export function surveyReceipt(secret: string, match: string, player: string) {
  return createHmac('sha256', secret).update('beta-survey\0').update(match).update('\0').update(player).digest('hex');
}

export function feedbackReceipt(secret: string, player: string, requestId: string) {
  return createHmac('sha256', secret).update('beta-feedback\0').update(player).update('\0').update(requestId).digest('hex');
}
