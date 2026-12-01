// Local persistence: IndexedDB history, migrations, JSON export/import, statistics.
// No data is sent to third parties.
export * from './types';
export { openStore, memoryStore } from './db';
export type { Store, ImportResult } from './db';
export { migrateExport, migrateRecord, MIGRATIONS } from './migrations';
export { topicStats, weakTopics, examTypeStats, errorCounts } from './stats';
export type { TopicStat, GroupStat } from './stats';
export { applyAttempt, dueItems, endOfToday, isActive, sourceKey, BOX_DAYS } from './review';
