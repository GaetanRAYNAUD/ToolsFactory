import type { ParsingStepValue } from '~/script/SaveParser.ts';
import type { Save } from '~/types/save.type.ts';

export type MessageFromWorker =
  | { type: 'progress'; payload: ParsingStepValue }
  | { type: 'result'; payload: Save }
  | { type: 'error'; payload: string };