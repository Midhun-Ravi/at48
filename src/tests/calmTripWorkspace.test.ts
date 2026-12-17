import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { evaluateFeasibility } from '../engine/scheduler';
import { getDestination } from '../data/destinations';
import { getMoveCandidates } from '../engine/moveActivity';
import { evaluateVisitScheduling } from '../engine/timelineEditing';
import type { UserConstraints } from '../types';

describe('@48 Page 3 Calm Trip Workspace Redesign (/schedule/:id)', () => {
  const readSrc = (relPath: string) =>
    fs.readFileSync(path.resolve(__dirname, '..', relPath), 'utf8');

  it('1. verifies Header layout has destination, dates, travelers, pace and editable trip summary', () => {
    const headerSrc = readSrc('components/trip/TripHeader.tsx');
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');

    // Header structure
    expect(headerSrc).not.toContain('Step 3 · Trip Workspace');
    expect(headerSrc).toContain('← Results');
    expect(headerSrc).toMatch(/<Pencil[^>]*\/>(?:(?!<\/Link>)[\s\S]){0,120}Edit dates & limits|Edit dates & limits(?:(?!<\/Link>)[\s\S]){0,120}<Pencil\b/);
    expect(headerSrc).toContain('formatReadableDateTime12h(departureDateTime)');
    expect(headerSrc).toContain('partySize');
    expect(scheduleSrc).toContain('partySize={currentInputs.partySize}');
  });

  it('2. verifies verdict indicator inside sheet with return spare margin, blockers, and Make Fit action', () => {
    const verdictSrc = readSrc('components/trip/TripVerdictBanner.tsx');
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');

    // Non-sticky verdict strip inside TripBottomSheet (replaces old mobile sticky banner)
    expect(verdictSrc).not.toContain('sticky top-16 z-30');
    expect(verdictSrc).toContain('`+${formatDuration(r.returnDeadlineMarginMinutes)} spare`');
    expect(verdictSrc).toContain('`${formatDuration(Math.abs(r.returnDeadlineMarginMinutes))} past your return time`');
    expect(verdictSrc).toContain('Blocker Violation');
    expect(verdictSrc).toMatch(/leftIcon=\{<ArrowLeftRight\b(?:(?!<\/TactileButton>)[\s\S]){0,220}Move Activity \/ Make Fit|<ArrowLeftRight[^>]*\/>(?:(?!<\/(?:button|TactileButton)>)[\s\S]){0,120}Move Activity \/ Make Fit/);
    expect(scheduleSrc).toContain('Review & share →');
  });

  it('3. verifies 2-column desktop layout with sticky Leaflet map and mobile draggable bottom sheet', () => {
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');
    const sheetSrc = readSrc('components/trip/TripBottomSheet.tsx');

    // Unified DOM renders desktop 2-column grid + sticky map and mobile bottom sheet (no Map/Hide toggle)
    expect(scheduleSrc).toContain('lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch');
    expect(sheetSrc).toContain('lg:col-span-7');
    expect(scheduleSrc).toContain('lg:col-span-5 lg:sticky');
    expect(scheduleSrc).toContain('TripBottomSheet');
    expect(scheduleSrc).toContain('TripMap');
    expect(scheduleSrc).not.toContain('Show Map');
    expect(scheduleSrc).not.toContain('Hide Map');
  });

  it('4. verifies progressive disclosure for Pitstops and Delay Scenarios', () => {
    const drawersSrc = readSrc('components/trip/TripPitstopsAndDriveDrawers.tsx');

    // Collapsible pitstops drawer
    expect(drawersSrc).toContain('Verified Highway Pitstops');
    expect(drawersSrc).toContain('isPitstopsOpen');
    expect(drawersSrc).toContain('Dietary Preference:');

    // Collapsible delay scenarios drawer
    expect(drawersSrc).toContain('What if the drive takes longer?');
    expect(drawersSrc).toContain('isDelayScenarioOpen');
    expect(drawersSrc).toContain('Extra travel allowance:');
  });

  it('5. verifies timeline actions (Edit, Move, Remove, Use This Time, Review/Adjust, Undo)', () => {
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');
    const timelineSrc = readSrc('components/trip/TripTimelineDayList.tsx');

    // Action buttons in timeline
    expect(scheduleSrc).toContain('handleOpenVisitEditorForActivity');
    expect(scheduleSrc).toContain('handleOpenMoveModal');
    expect(timelineSrc).toContain('Use This Time');
    expect(timelineSrc).toContain('Review / Adjust');
    expect(scheduleSrc).toContain('handleUndo');
    expect(scheduleSrc).toContain('Action undone. Schedule restored to previous state.');
  });

  it('6. verifies deterministic feasibility calculations with activity move and visit scheduling', () => {
    const mysuru = getDestination('mysuru')!;
    expect(mysuru).toBeDefined();

    const testConstraints: UserConstraints = {
      departureDateTime: '2026-10-17T06:00',
      returnDeadlineDateTime: '2026-10-18T22:00',
      partySize: 2,
      perPersonBudgetINR: 8000,
      pace: 'balanced',
      simulateDelayMinutes: 0,
      drivingAdjustmentMinutes: 0,
      disabledActivityIds: [],
    };

    const initialResult = evaluateFeasibility(mysuru, testConstraints);
    expect(initialResult.rating).toBe('Comfortable');
    expect(initialResult.returnDeadlineMarginMinutes).toBeGreaterThan(0);

    // Candidates for move
    const candidates = getMoveCandidates(mysuru, testConstraints, initialResult);
    expect(candidates.length).toBeGreaterThan(0);

    // Visit scheduling simulation using an actual free slot
    const freeSlot = initialResult.timeline.find(t => t.category === 'FREE')!;
    expect(freeSlot).toBeDefined();

    const preview = evaluateVisitScheduling(
      {
        name: 'Personal Evening Buffer',
        day: freeSlot.day,
        visitStartTime: freeSlot.startTime.slice(11),
        durationMinutes: 30,
        transferMinutes: 0,
        costPerPersonINR: 0,
        isRestBuffer: true,
      },
      mysuru,
      testConstraints
    );

    expect(preview.isValid).toBe(true);
    expect(preview.proposedConstraints.customActivities?.length).toBe(1);
  });
  it('7. lets invitation viewers create an editable copy without modifying the original guest link', () => {
    const verdictSrc = readSrc('components/trip/TripVerdictBanner.tsx');
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');
    expect(verdictSrc).toContain('Edit My Own Copy');
    expect(scheduleSrc).toContain("params.delete('guest')");
    expect(scheduleSrc).toContain("params.delete('org')");
    expect(scheduleSrc).toContain('setCurrentInputs(editableInputs)');
    expect(verdictSrc).toContain('Shared trip preview');
  });

});
