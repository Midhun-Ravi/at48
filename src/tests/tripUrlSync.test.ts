import { describe, expect, it } from 'vitest';
import {
  markSelfWrittenQuery,
  resolveScheduleWorkspaceKey,
} from '../utils/tripUrlSync';

describe('ScheduleWorkspace URL sync key resolution (Commit C1)', () => {
  it('keeps the same key across own URL writes, pre-flush parent re-renders, batched flushes, and Undo', () => {
    const q0 = 'v=1&mode=group&dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30&pace=balanced&budget=6000';
    const q1 = `${q0}&stops=maddur-tiffanys`;
    const q2 = `${q0}&stops=maddur-tiffanys%2Cshivalli-channapatna`;

    const initial = resolveScheduleWorkspaceKey(null, 'ooty', q0);
    expect(initial.key).toBe(`ooty?${q0}`);

    // Parent App re-renders with stale q0 before Router flushes q1 -> key must stay unchanged
    const queuedStop1 = markSelfWrittenQuery(initial, q1);
    const preFlushRender = resolveScheduleWorkspaceKey(queuedStop1, 'ooty', q0);
    expect(preFlushRender.key).toBe(initial.key);

    // Back-to-back Stop 2 write queued before q1/q2 flush -> flush of q2 consumes pending cleanly
    const queuedStop2 = markSelfWrittenQuery(preFlushRender, q2);
    const flushedStop2 = resolveScheduleWorkspaceKey(queuedStop2, 'ooty', q2);
    expect(flushedStop2.key).toBe(initial.key);
    expect(flushedStop2.pendingQueries).toEqual([]);

    // Repeated re-render at q2 preserves key idempotently
    expect(resolveScheduleWorkspaceKey(flushedStop2, 'ooty', q2).key).toBe(initial.key);

    // Undo back to q0 queues and resolves cleanly without remounting
    const queuedUndo = markSelfWrittenQuery(flushedStop2, q0);
    const afterUndoRender = resolveScheduleWorkspaceKey(queuedUndo, 'ooty', q0);
    expect(afterUndoRender.key).toBe(initial.key);
  });

  it('allocates a new key and clears pendingQueries when an external URL query change arrives', () => {
    const q0 = 'v=1&mode=group&dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30&pace=balanced&budget=6000';
    const q1 = `${q0}&stops=maddur-tiffanys`;
    const qPending = `${q0}&stops=maddur-tiffanys%2Cshivalli-channapatna`;
    const qSavedTrip = 'v=1&mode=solo&dep=2026-12-26T08%3A00&ret=2026-12-27T20%3A30&pace=relaxed&budget=10000';

    const initial = resolveScheduleWorkspaceKey(null, 'ooty', q0);
    const syncedAtQ1 = resolveScheduleWorkspaceKey(markSelfWrittenQuery(initial, q1), 'ooty', q1);
    const withPendingWrite = markSelfWrittenQuery(syncedAtQ1, qPending);
    const external = resolveScheduleWorkspaceKey(withPendingWrite, 'ooty', qSavedTrip);

    expect(external.key).toBe(`ooty?${qSavedTrip}`);
    expect(external.key).not.toBe(syncedAtQ1.key);
    expect(external.pendingQueries).toEqual([]);
  });

  it('allocates a new key when the destination changes even if the query string matches', () => {
    const sharedQuery = 'v=1&mode=group&dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30&pace=balanced&budget=6000';
    const ootyState = resolveScheduleWorkspaceKey(null, 'ooty', sharedQuery);
    const synced = markSelfWrittenQuery(ootyState, sharedQuery);
    const mysuruState = resolveScheduleWorkspaceKey(synced, 'mysuru', sharedQuery);

    expect(mysuruState.key).toBe(`mysuru?${sharedQuery}`);
    expect(mysuruState.key).not.toBe(ootyState.key);
    expect(mysuruState.destId).toBe('mysuru');
    expect(mysuruState.pendingQueries).toEqual([]);
  });
});
