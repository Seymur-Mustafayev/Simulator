import { z } from 'zod';
import predict from '../../../../content/questions/predict-output.json';
import buckets from '../../../../content/questions/bucket-map.json';
import trace from '../../../../content/questions/lookup-trace.json';
import order from '../../../../content/questions/step-order.json';
import spot from '../../../../content/questions/spot-error.json';
import convo from '../../../../content/questions/complete-conversation.json';
import code from '../../../../content/questions/write-code.json';
import { predictOutputSchema } from '../question-types/predictOutput';
import { bucketMapSchema } from '../question-types/bucketMap';
import { lookupTraceSchema } from '../question-types/lookupTrace';
import { stepOrderSchema } from '../question-types/stepOrder';
import { spotErrorSchema } from '../question-types/spotError';
import { completeConversationSchema } from '../question-types/completeConversation';
import { writeCodeSchema } from '../question-types/writeCode';

export const questionSchema = z.discriminatedUnion('type', [
  predictOutputSchema, bucketMapSchema, lookupTraceSchema, stepOrderSchema, spotErrorSchema, completeConversationSchema, writeCodeSchema,
]);
export type Question = z.infer<typeof questionSchema>;
export type QuestionTypeId = Question['type'];

// Parsed at import: a malformed question fails the build/tests, never silently at runtime.
export const questions: Question[] = z.array(questionSchema).parse([...predict, ...buckets, ...trace, ...order, ...spot, ...convo, ...code]);
