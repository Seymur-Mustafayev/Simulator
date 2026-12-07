import { z } from 'zod';
import predict from '../../../../content/questions/predict-output.json';
import buckets from '../../../../content/questions/bucket-map.json';
import trace from '../../../../content/questions/lookup-trace.json';
import { predictOutputSchema } from '../question-types/predictOutput';
import { bucketMapSchema } from '../question-types/bucketMap';
import { lookupTraceSchema } from '../question-types/lookupTrace';

export const questionSchema = z.discriminatedUnion('type', [predictOutputSchema, bucketMapSchema, lookupTraceSchema]);
export type Question = z.infer<typeof questionSchema>;
export type QuestionTypeId = Question['type'];

// Parsed at import: a malformed question fails the build/tests, never silently at runtime.
export const questions: Question[] = z.array(questionSchema).parse([...predict, ...buckets, ...trace]);
