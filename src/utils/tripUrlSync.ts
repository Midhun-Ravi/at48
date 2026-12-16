import type { UserConstraints } from '../types';

export interface WorkspaceKeyState {
  key: string;
  destId: string;
  observedQuery: string;
  pendingQueries: readonly string[];
}

/**
 * Resolves ScheduleWorkspace's React `key` so self-initiated `setSearchParams(..., { replace: true })`
 * query writes keep the component mounted (preserving Undo history and local UI state), even when
 * parent `App` state re-renders before React Router flushes the updated query string or multiple
 * edits queue in sequence. External URL navigations and destination changes allocate a fresh key.
 */
export function resolveScheduleWorkspaceKey(
  prev: WorkspaceKeyState | null,
  destId: string,
  currentQuery: string
): WorkspaceKeyState {
  if (!prev || prev.destId !== destId) {
    return {
      key: `${destId}?${currentQuery}`,
      destId,
      observedQuery: currentQuery,
      pendingQueries: [],
    };
  }

  if (currentQuery === prev.observedQuery) {
    return prev;
  }

  const pendingIdx = prev.pendingQueries.indexOf(currentQuery);
  if (pendingIdx !== -1) {
    return {
      key: prev.key,
      destId,
      observedQuery: currentQuery,
      pendingQueries: prev.pendingQueries.slice(pendingIdx + 1),
    };
  }

  return {
    key: `${destId}?${currentQuery}`,
    destId,
    observedQuery: currentQuery,
    pendingQueries: [],
  };
}

/** Queues a query string written by ScheduleWorkspace itself before calling replace navigation. */
export function markSelfWrittenQuery(
  prev: WorkspaceKeyState,
  writtenQuery: string
): WorkspaceKeyState {
  return {
    ...prev,
    pendingQueries: [...prev.pendingQueries, writtenQuery],
  };
}

/** Applies one-way driving allowance consistently across global and per-destination fields. */
export function applyTripDrivingAdjustment(
  prev: UserConstraints,
  destId: string,
  minutes: number
): UserConstraints {
  const next = Math.max(-60, Math.min(120, minutes));
  return {
    ...prev,
    drivingAdjustmentMinutes: next,
    destinationAdjustments: {
      ...(prev.destinationAdjustments ?? {}),
      [destId]: next,
    },
  };
}
