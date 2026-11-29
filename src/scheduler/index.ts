import { createFsrsScheduler } from './fsrsScheduler';
import type { Scheduler } from './types';

export type { Scheduler, SchedulableCard, ScheduleOutcome, IntervalPreview } from './types';
export { createFsrsScheduler } from './fsrsScheduler';
export { formatInterval, formatDueRelative } from './format';

/** The app's scheduler. Swap the implementation here; nothing else depends on FSRS. */
export const scheduler: Scheduler = createFsrsScheduler();
