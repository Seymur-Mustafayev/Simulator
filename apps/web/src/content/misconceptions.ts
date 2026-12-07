import { z } from 'zod';
import raw from '../../../../content/misconceptions.json';
import { Misconception, MisconceptionId } from './schema';

// z.record over an enum is exhaustive: every taxonomy id must have an entry.
export const misconceptions = z.record(MisconceptionId, Misconception).parse(raw);
