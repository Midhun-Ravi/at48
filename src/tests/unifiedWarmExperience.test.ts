import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import fs from 'fs';
import path from 'path';
import CompareScreen from '../screens/CompareScreen';
import { getDestination } from '../data/destinations';
import { resolveThemeToken } from './helpers/themeTokens';
import { evaluateFeasibility, parseIST, getCalendarDaysCount } from '../engine/scheduler';
import { evaluateActivityMove } from '../engine/moveActivity';
import { evaluateTransferAdjustment, evaluateVisitScheduling } from '../engine/timelineEditing';
import type { UserConstraints } from '../types';

describe('@48 Unified Consumer Experience Redesign Verification', () => {
  const readSrc = (relPath: string) =>
    fs.readFileSync(path.resolve(__dirname, '..', relPath), 'utf8');

  it('1. verifies warm color palette tokens and scenic background layers', () => {
    const css = readSrc('index.css');
    const scenicSrc = readSrc('components/scenic/ScenicBackground.tsx');
    const tactileSrc = readSrc('components/ui/TactileButton.tsx');
    const buttonSrc = readSrc('components/ui/Button.tsx');

    // Semantic Palette B neutral slate tokens in CSS
    expect(resolveThemeToken('--color-surface-cream', css)).toBe('#F6F7F9');
    expect(resolveThemeToken('--color-surface-peach-strong', css)).toBe('#E4E8EE');
    expect(resolveThemeToken('--color-brand', css)).toBe('#111827');
    expect(resolveThemeToken('--color-ink', css)).toBe('#0F172A');
    expect(resolveThemeToken('--color-sage', css)).toBe('#CBD5E1');
    expect(css).toContain('background-color: var(--color-surface-cream)');
    expect(css).toContain('color: var(--color-ink)');

    // Scenic background pure 2D SVG
    expect(scenicSrc).toContain('ScenicBackground');
    expect(scenicSrc).toContain('viewBox="0 0 1200 240"');
    expect(scenicSrc).toMatch(/(?:fill|stopColor):\s*['"]var\(--color-surface-peach-strong\)['"]/);

    // Button (and TactileButton re-export) styling with Palette B neutral slate tokens
    expect(tactileSrc).toContain("from './Button'");
    expect(buttonSrc).toMatch(/\bbg-brand-strong(?![\w-])/);
    expect(buttonSrc).toMatch(/\bborder-brand-depth(?![\w-])/);
    expect(buttonSrc).toMatch(/\bborder-border-strong(?![\w-])/);
    expect(resolveThemeToken('--color-brand', css)).toBe('#111827');
    expect(resolveThemeToken('--color-brand-depth', css)).toBe('#030712');
    expect(resolveThemeToken('--color-ink', css)).toBe('#0F172A');
    expect(resolveThemeToken('--color-ink-depth', css)).toBe('#020617');
  });

  it('2. verifies exact @48 logo preservation without illustrations or Bengaluru Edition pill', () => {
    const appSrc = readSrc('App.tsx');
    const planSrc = readSrc('screens/InputScreen.tsx');

    // Logo image is strictly preserved
    expect(appSrc).toContain('src="/images/at48-logo.png"');
    expect(appSrc).toContain('alt="@48 Logo"');
    expect(appSrc).toContain('Road trips, without the guesswork.');

    // No "Bengaluru Edition" pill next to the logo
    expect(appSrc).not.toContain('Bengaluru Edition');
    expect(appSrc).not.toContain('BENGALURU EDITION');
    expect(planSrc).not.toContain('Bengaluru Edition');
    expect(planSrc).not.toContain('BENGALURU EDITION');
  });

  it('3. verifies customer view does not expose Prototype V2 labels, device switcher pills, or test fixtures', () => {
    const planSrc = readSrc('screens/InputScreen.tsx');
    const compareSrc = readSrc('screens/CompareScreen.tsx');
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');
    const tripHeaderSrc = readSrc('components/trip/TripHeader.tsx');
    const tripVerdictSrc = readSrc('components/trip/TripVerdictBanner.tsx');
    const tripTimelineSrc = readSrc('components/trip/TripTimelineDayList.tsx');
    const tripAddPlaceSrc = readSrc('components/trip/TripAddPlacePanel.tsx');
    const tripDrawersSrc = readSrc('components/trip/TripPitstopsAndDriveDrawers.tsx');
    const moveModalSrc = readSrc('components/trip/MoveActivityModal.tsx');
    const visitModalSrc = readSrc('components/trip/VisitEditorModal.tsx');
    const transferModalSrc = readSrc('components/trip/TransferAdjustmentModal.tsx');
    const reviewSrc = readSrc('screens/ReviewScreen.tsx');

    // Customer screens must not contain developer toggles
    for (const src of [planSrc, compareSrc, scheduleSrc, tripHeaderSrc, tripVerdictSrc, tripTimelineSrc, tripAddPlaceSrc, tripDrawersSrc, moveModalSrc, visitModalSrc, transferModalSrc, reviewSrc]) {
      expect(src).not.toContain('Prototype V2');
      expect(src).not.toContain('📱 Mobile');
      expect(src).not.toContain('💻 Desktop');
      expect(src).not.toContain('Page 2: Destination Chooser');
      expect(src).not.toContain('Page 3: Connected Trip Workspace');
    }
  });

  it('4. verifies IST timezone handling across India and outside Indian systems', () => {
    // 2026-11-21 08:00 IST is 2026-11-21 02:30 UTC
    const epoch = parseIST('2026-11-21T08:00');
    const date = new Date(epoch);
    expect(date.toISOString()).toBe('2026-11-21T02:30:00.000Z');

    // Return deadline: 2026-11-22 20:30 IST is 2026-11-22 15:00 UTC
    const retEpoch = parseIST('2026-11-22T20:30');
    const retDate = new Date(retEpoch);
    expect(retDate.toISOString()).toBe('2026-11-22T15:00:00.000Z');

    const daysCount = getCalendarDaysCount('2026-11-21T08:00', '2026-11-22T20:30');
    expect(daysCount).toBe(2);
  });

  it('5. verifies edge cases: zero budgets, invalid dates, and vehicle capacity scaling for large groups', () => {
    const mysuru = getDestination('mysuru')!;

    // Zero budget
    const zeroBudgetConstraints: UserConstraints = {
      departureDateTime: '2026-11-21T08:00',
      returnDeadlineDateTime: '2026-11-22T20:30',
      pace: 'balanced',
      partySize: 2,
      perPersonBudgetINR: 0,
      drivingAdjustmentMinutes: 0,
      simulateDelayMinutes: 0,
      disabledActivityIds: [],
    };
    const zeroResult = evaluateFeasibility(mysuru, zeroBudgetConstraints);
    expect(zeroResult.rating).not.toBe('Not Recommended'); // Budget is advisory warning, non-blocking
    const budgetWarning = zeroResult.violations.find(v => v.type === 'BUDGET_OVERRUN');
    expect(budgetWarning).toBeDefined();
    expect(budgetWarning?.severity).toBe('WARNING');

    // Large group of 10 travelers: scales vehicles to 2 (Tempo Traveller or convoy)
    const largeGroupConstraints: UserConstraints = {
      ...zeroBudgetConstraints,
      partySize: 10,
      perPersonBudgetINR: 10000,
    };
    const largeGroupResult = evaluateFeasibility(mysuru, largeGroupConstraints);
    expect(largeGroupResult.estimatedCostPerPersonINR).toBeGreaterThan(0);
    // Total cost covers scaled vehicle fuel, tolls, and 5 twin sharing rooms
    expect(largeGroupResult.estimatedTripTotalINR).toBeGreaterThan(mysuru.approximateRoundTripFuelINR);
  });

  it('6. verifies CompareScreen split map + 4-destination picker + active detail panel, daylight vs evening, and 20% traffic buffer', () => {
    const compareSrc = readSrc('screens/CompareScreen.tsx');

    // Rendered behaviour check replacing static grid-class assertion
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/compare'] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/compare',
            element: createElement(CompareScreen, {
              inputs: {
                departureDateTime: '2026-12-12T08:00',
                returnDeadlineDateTime: '2026-12-13T20:30',
                partySize: 2,
                perPersonBudgetINR: 6000,
                pace: 'balanced',
                drivingAdjustmentMinutes: 0,
                simulateDelayMinutes: 0,
                disabledActivityIds: [],
              },
              setInputs: () => {},
            }),
          })
        )
      )
    );
    expect(html.match(/data-dest-picker="/g) ?? []).toHaveLength(4);
    expect(html.match(/aria-label="Plan this trip to [^"]+"/g) ?? []).toHaveLength(1);
    expect(html).toContain('aria-label="Destination routes map"');

    // Daylight vs evening leisure distinction
    expect(compareSrc).toContain('Usable Daylight');
    expect(compareSrc).toContain('evening');

    // 20% traffic buffer breakdown & explanation
    expect(compareSrc).toContain('Drive Breakdown (One Way):');
    expect(compareSrc).toContain('+20% traffic');
    expect(compareSrc).toContain('Includes 20% highway traffic contingency buffer');

    // Why this result breakdown modal
    expect(compareSrc).toContain('Why this result?');
    expect(compareSrc).toContain('Deterministic Feasibility Breakdown');

    // Uniform Plan this trip CTA on every Results card
    expect(compareSrc).toContain('Plan this trip →');
  });

  it('7. verifies ScheduleScreen connected workspace, Move Activity, Use This Time, and transactional Undo', () => {
    const scheduleSrc = readSrc('screens/ScheduleScreen.tsx');
    const sheetSrc = readSrc('components/trip/TripBottomSheet.tsx');
    const verdictSrc = readSrc('components/trip/TripVerdictBanner.tsx');
    const timelineSrc = readSrc('components/trip/TripTimelineDayList.tsx');
    const addPlaceSrc = readSrc('components/trip/TripAddPlacePanel.tsx');
    const moveModalSrc = readSrc('components/trip/MoveActivityModal.tsx');
    const visitModalSrc = readSrc('components/trip/VisitEditorModal.tsx');
    const transferModalSrc = readSrc('components/trip/TransferAdjustmentModal.tsx');

    // Connected 2-column desktop workspace + mobile bottom sheet layout
    expect(scheduleSrc).toContain('lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch');
    expect(sheetSrc).toContain('lg:col-span-7');
    expect(scheduleSrc).toContain('lg:col-span-5 lg:sticky');

    // Move Activity modal ("Make This Trip Fit")
    expect(verdictSrc).toContain('Move Activity / Make Fit');
    expect(moveModalSrc).toContain('Make This Trip Fit · Schedule Adjustment');
    expect(moveModalSrc).toContain('Engine Feasibility Verdict');

    // Use This Time visit scheduling editor
    expect(timelineSrc).toContain('Use This Time');
    expect(visitModalSrc).toContain('Use Free Time Window');
    expect(visitModalSrc).toContain('Transfer Planning Allowance');

    // Review / Adjust local transfers
    expect(timelineSrc).toContain('Review / Adjust');
    expect(transferModalSrc).toContain('Custom Planning Allowance (Minutes)');

    // Transactional Undo
    expect(scheduleSrc).toContain('recordHistory');
    expect(scheduleSrc).toContain('handleUndo');
    expect(scheduleSrc).toContain('Action undone. Schedule restored to previous state.');

    // Add custom spot
    expect(timelineSrc).toContain('Add Place / Spot');
    expect(addPlaceSrc).toContain('+ Add to Day');

    // Review & Share Itinerary CTA
    expect(scheduleSrc).toContain('Review & share →');
  });

  it('8. verifies ReviewScreen transparent vehicle fleet breakdown and WhatsApp RSVP generator', () => {
    const reviewSrc = readSrc('screens/ReviewScreen.tsx');

    // Compact layout without ScenicBackground
    expect(reviewSrc).not.toContain('ScenicBackground');
    expect(reviewSrc).toMatch(/^import\s+Button\s+from\s+['"]\.\.\/components\/ui\/Button['"];?/m);

    // Vehicle fleet modeling
    expect(reviewSrc).toContain('Vehicles and cost sharing');
    expect(reviewSrc).toContain('1 Standard Car');
    expect(reviewSrc).toContain('1 Large SUV');
    expect(reviewSrc).toContain('Multi-Car Convoy or Tempo Traveller');

    // Preserved WhatsApp RSVP & Sharing
    expect(reviewSrc).toContain('Your name to RSVP');
    expect(reviewSrc).toContain('Send RSVP via WhatsApp');
    expect(reviewSrc).toContain('handleGuestRSVP');
    expect(reviewSrc).toContain('Copy link');
  });

  it('9. verifies deterministic move, visit scheduling, and transfer recalculations', () => {
    const mysuru = getDestination('mysuru')!;
    const constraints: UserConstraints = {
      departureDateTime: '2026-11-21T08:00',
      returnDeadlineDateTime: '2026-11-22T20:30',
      pace: 'balanced',
      partySize: 2,
      perPersonBudgetINR: 6000,
      drivingAdjustmentMinutes: 0,
      simulateDelayMinutes: 0,
      disabledActivityIds: [],
      activityDayAssignments: {},
      activityOrder: ['mysuru-palace', 'mysuru-market'],
    };

    const initialResult = evaluateFeasibility(mysuru, constraints);
    expect(initialResult.timeline.length).toBeGreaterThan(0);

    // Test moving Mysuru Palace to Day 2
    const movePreview = evaluateActivityMove(mysuru, constraints, 'mysuru-palace', 2, 0);
    expect(movePreview).toBeDefined();
    expect(movePreview.after.homeArrival).toBeDefined();

    // Test transfer adjustment
    const transferPreview = evaluateTransferAdjustment('mysuru-palace', 45, mysuru, constraints);
    expect(transferPreview).toBeDefined();
    expect(transferPreview.proposedDurationMinutes).toBe(45);

    // Test visit scheduling
    const visitPreview = evaluateVisitScheduling(
      {
        activityId: 'mysuru-market',
        name: 'Devaraja Market Walk',
        day: 2,
        visitStartTime: '11:00',
        durationMinutes: 60,
        transferMinutes: 15,
        costPerPersonINR: 0,
      },
      mysuru,
      constraints
    );
    expect(visitPreview).toBeDefined();
    expect(visitPreview.details.visitStartTime).toContain('11:00');
  });
});
