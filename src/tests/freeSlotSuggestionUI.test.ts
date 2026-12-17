import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS, getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import type { CustomPlannedActivity, UserConstraints } from '../types';
import { formatDuration } from '../utils/formatters';
import {
  buildOotyFreeSlotSuggestions,
  OOTY_EVENING_CLOSED_EMPTY_LINE,
  type FreeSlotSuggestion,
} from '../utils/freeTimeSuggestions';
import { buildShareableParams } from '../utils/tripShare';
import { resolveThemeToken } from './helpers/themeTokens';

vi.mock('../components/TripMap', () => ({
  default: () => null,
}));

import FreeSlotSuggestionCard from '../components/trip/FreeSlotSuggestionCard';
import OotyCuratedPlacePicker from '../components/trip/OotyCuratedPlacePicker';
import TripTimelineDayList from '../components/trip/TripTimelineDayList';
import ReviewScreen from '../screens/ReviewScreen';
import ScheduleScreen from '../screens/ScheduleScreen';

function makeInputs(
  departureDateTime: string,
  returnDeadlineDateTime: string,
  overrides: Partial<UserConstraints> = {}
): UserConstraints {
  return {
    departureDateTime,
    returnDeadlineDateTime,
    pace: 'balanced',
    perPersonBudgetINR: 8000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    ...overrides,
  };
}

function collectElements(
  node: ReactNode,
  predicate: (el: ReactElement<Record<string, unknown>>) => boolean,
  out: ReactElement<Record<string, unknown>>[] = []
): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, predicate, out);
    return out;
  }
  if (!isValidElement(node)) return out;
  const el = node as ReactElement<Record<string, unknown>>;
  if (predicate(el)) {
    out.push(el);
  }
  if (el.props?.children !== undefined) {
    collectElements(el.props.children as ReactNode, predicate, out);
  }
  return out;
}

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (isValidElement(node)) {
    const el = node as ReactElement<Record<string, unknown>>;
    return extractNodeText(el.props?.children as ReactNode);
  }
  return '';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map(v => {
    const srgb = v / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function noop(): void {
  // Test callback stub
}

function renderScheduleRoute(
  destId: string,
  inputs: UserConstraints,
  extraQuery = ''
): string {
  const query = buildShareableParams(destId, inputs).toString();
  const search = extraQuery ? `${query}&${extraQuery}` : query;
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/schedule/${destId}?${search}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/schedule/:id',
          element: createElement(ScheduleScreen, { inputs, setInputs: noop }),
        })
      )
    )
  );
}

function renderReviewRoute(destId: string, inputs: UserConstraints): string {
  const query = buildShareableParams(destId, inputs).toString();
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/review/${destId}?${query}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/review/:id',
          element: createElement(ReviewScreen, { inputs, setInputs: noop }),
        })
      )
    )
  );
}

describe('Ooty inline free-slot suggestion UI (Stage 2)', () => {
  const ooty = getDestination('ooty')!;
  const threeDayInputs = makeInputs('2026-12-26T08:00', '2026-12-28T20:30');
  const twoDayInputs = makeInputs('2026-12-26T08:00', '2026-12-27T20:30');

  it('renders a distinct dashed Suggested card with >= 44px controls, aria-describedby, and no new aria-label on 3-day Ooty Day 2', () => {
    const result = evaluateFeasibility(ooty, threeDayInputs);
    const day2Slots = result.timeline.filter(t => t.day === 2 && t.category === 'FREE');
    const plans = buildOotyFreeSlotSuggestions({
      destinationId: ooty.id,
      departureDateTime: threeDayInputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2Slots,
      customActivities: [],
      activityOutcomes: result.activityOutcomes,
    });
    const firstSuggestedSlot = day2Slots.find(slot => plans[slot.id]?.suggestion);
    expect(firstSuggestedSlot).toBeDefined();
    const expectedSuggestion = plans[firstSuggestedSlot!.id].suggestion!;

    const html = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ooty,
        currentInputs: threeDayInputs,
        result,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => 'custom_test_1',
        isGuestView: false,
      })
    );

    const decodedHtml = html.replace(/&amp;/g, '&');
    expect(html).toContain(`data-free-suggestion-card="${expectedSuggestion.attractionId}"`);
    expect(decodedHtml).toContain('Suggested');
    expect(decodedHtml).toContain(expectedSuggestion.name);
    expect(decodedHtml).toContain(expectedSuggestion.roleSummary);
    expect(decodedHtml).toContain(formatDuration(expectedSuggestion.durationMinutes));
    expect(decodedHtml).toContain(expectedSuggestion.breakdownText);
    expect(decodedHtml).toContain(expectedSuggestion.hoursText);
    expect(decodedHtml).toContain('Add to Day 2');
    expect(decodedHtml).toContain('Swap');
    expect(decodedHtml).toContain('Use This Time');
    expect(decodedHtml).not.toContain('₹0');
    expect(html.match(/data-free-empty-reason/g) ?? []).toHaveLength(1);
    expect(html.split(OOTY_EVENING_CLOSED_EMPTY_LINE).length - 1).toBe(1);

    // Card markup specifically uses dashed border, white surface, min-h-[44px] buttons, aria-describedby, and zero new aria-label
    const cardHtml = renderToStaticMarkup(
      createElement(FreeSlotSuggestionCard, {
        slotId: firstSuggestedSlot!.id,
        suggestion: expectedSuggestion,
        canSwap: true,
        onAdd: noop,
        onSwap: noop,
      })
    );
    const expectedHeadingId = `suggestion-name-${firstSuggestedSlot!.id}`;
    expect(cardHtml).toContain('border-dashed');
    expect(cardHtml).toContain('bg-white');
    expect(cardHtml).toContain(`id="${expectedHeadingId}"`);
    expect(cardHtml).toContain(`aria-describedby="${expectedHeadingId}"`);
    expect(cardHtml).not.toContain('aria-label=');
    const minHeight44Matches = cardHtml.match(/min-h-\[44px\]/g) ?? [];
    expect(minHeight44Matches).toHaveLength(2);
  });

  it('shows no Suggested cards on 2-day Ooty Day 1 evening and prints the calm evening empty line exactly once', () => {
    const html = renderScheduleRoute('ooty', twoDayInputs);
    expect(html).not.toContain('Trip Link Could Not Be Loaded');
    expect(html).toContain('Ooty');
    expect(html).not.toContain('data-free-suggestion-card=');
    expect(html.match(/data-free-empty-reason/g) ?? []).toHaveLength(1);
    expect(html.split(OOTY_EVENING_CLOSED_EMPTY_LINE).length - 1).toBe(1);
    expect(html.match(/Use This Time/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps Ooty evening copy isolated from all non-Ooty destinations and hides suggestions when unsupported', () => {
    for (const dest of DESTINATIONS) {
      if (dest.id === 'ooty') continue;
      const routeHtml = renderScheduleRoute(dest.id, threeDayInputs);
      expect(routeHtml).not.toContain('Trip Link Could Not Be Loaded');
      expect(routeHtml).toContain(dest.name);
      expect(routeHtml).not.toContain('data-free-empty-reason');
      expect(routeHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);

      const res = evaluateFeasibility(dest, threeDayInputs);
      const day2Html = renderToStaticMarkup(
        createElement(TripTimelineDayList, {
          dest,
          currentInputs: threeDayInputs,
          result: res,
          availableDays: [1, 2, 3],
          activeDay: 2,
          currentActiveDay: 2,
          activeTab: 'schedule',
          onSelectDay: noop,
          onSelectTab: noop,
          onOpenVisitEditorForActivity: noop,
          onOpenVisitEditorForFreeTime: noop,
          onOpenMoveModal: noop,
          onRemoveCustomActivity: noop,
          onToggleActivity: noop,
          onOpenTransferModal: noop,
          onAcceptCuratedSuggestion: () => undefined,
          isGuestView: false,
        })
      );
      expect(day2Html).not.toContain('data-free-empty-reason');
      expect(day2Html).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);
    }

    const unsupportedDay2Html = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: { ...ooty, id: 'unsupported-dest' },
        currentInputs: threeDayInputs,
        result: evaluateFeasibility(ooty, threeDayInputs),
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => undefined,
        isGuestView: false,
      })
    );
    expect(unsupportedDay2Html).not.toContain('data-free-suggestion-card=');
    expect(unsupportedDay2Html).not.toContain('data-free-empty-reason');
  });

  it('hides suggestions and evening empty copy in guest=1 mode and on Review/Share', () => {
    const guestRouteHtml = renderScheduleRoute('ooty', twoDayInputs, 'guest=1');
    expect(guestRouteHtml).not.toContain('Trip Link Could Not Be Loaded');
    expect(guestRouteHtml).toContain('Ooty');
    expect(guestRouteHtml).not.toContain('data-free-suggestion-card=');
    expect(guestRouteHtml).not.toContain('data-free-empty-reason');
    expect(guestRouteHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);

    const res3 = evaluateFeasibility(ooty, threeDayInputs);
    const guestDay2Html = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ooty,
        currentInputs: threeDayInputs,
        result: res3,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => undefined,
        isGuestView: true,
      })
    );
    expect(guestDay2Html).not.toContain('data-free-suggestion-card=');
    expect(guestDay2Html).not.toContain('data-free-empty-reason');

    const reviewHtml = renderReviewRoute('ooty', threeDayInputs);
    expect(reviewHtml).not.toContain('Trip Link Could Not Be Loaded');
    expect(reviewHtml).toContain('Ooty');
    expect(reviewHtml).not.toContain('data-free-suggestion-card=');
    expect(reviewHtml).not.toContain('data-free-empty-reason');
    expect(reviewHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);
  });

  it('clicking Add to Day 2 on the suggestion card matches the Ooty curated place picker stop payload and updates state without duplicating the suggestion', () => {
    const res = evaluateFeasibility(ooty, threeDayInputs);
    const day2Slots = res.timeline.filter(t => t.day === 2 && t.category === 'FREE');
    const plans = buildOotyFreeSlotSuggestions({
      destinationId: ooty.id,
      departureDateTime: threeDayInputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2Slots,
      customActivities: [],
      activityOutcomes: res.activityOutcomes,
    });
    const firstSlot = day2Slots.find(slot => plans[slot.id]?.suggestion);
    expect(firstSlot).toBeDefined();
    const suggestion = plans[firstSlot!.id].suggestion!;

    let addedFromSuggestion: FreeSlotSuggestion | null = null;
    let swappedSlotId: string | null = null;
    const suggestionTree = FreeSlotSuggestionCard({
      slotId: firstSlot!.id,
      suggestion,
      canSwap: plans[firstSlot!.id].candidates.length > 1,
      onAdd: s => {
        addedFromSuggestion = s;
      },
      onSwap: sid => {
        swappedSlotId = sid;
      },
    });
    const suggestionButtons = collectElements(
      suggestionTree,
      el => el.type === 'button' && extractNodeText(el).includes('Add to Day 2')
    );
    expect(suggestionButtons).toHaveLength(1);
    (suggestionButtons[0].props.onClick as () => void)();
    expect(addedFromSuggestion).not.toBeNull();

    const swapButtons = collectElements(
      suggestionTree,
      el => el.type === 'button' && extractNodeText(el).includes('Swap')
    );
    if (plans[firstSlot!.id].candidates.length > 1) {
      expect(swapButtons).toHaveLength(1);
      (swapButtons[0].props.onClick as () => void)();
      expect(swappedSlotId).toBe(firstSlot!.id);
    }

    let addedFromPicker: { name: string; durationMinutes: number; costPerPersonINR: number } | null = null;
    const pickerTree = OotyCuratedPlacePicker({
      currentActiveDay: 2,
      maxFreeWindowMinutes: 400,
      existingCustomActivities: [],
      onAddCuratedStop: stop => {
        addedFromPicker = stop;
      },
    });
    const matchingPickerCards = collectElements(
      pickerTree,
      el => el.key === suggestion.attractionId
    );
    expect(matchingPickerCards).toHaveLength(1);
    const pickerButtons = collectElements(
      matchingPickerCards[0],
      el => el.type === 'button' && extractNodeText(el).includes('Add to Day 2')
    );
    expect(pickerButtons).toHaveLength(1);
    (pickerButtons[0].props.onClick as () => void)();
    expect(addedFromPicker).not.toBeNull();

    // Parity between one-tap FreeSlotSuggestionCard Add and existing OotyCuratedPlacePicker Add
    expect({
      name: addedFromSuggestion!.name,
      durationMinutes: addedFromSuggestion!.durationMinutes,
      costPerPersonINR: addedFromSuggestion!.costPerPersonINR,
    }).toEqual(addedFromPicker);

    // Feed accepted stop through evaluateFeasibility (same payload handleAddCuratedOotyStop builds)
    const acceptedCustomStop: CustomPlannedActivity = {
      id: 'custom_accepted_suggestion_1',
      name: addedFromSuggestion!.name,
      day: 2,
      durationMinutes: addedFromSuggestion!.durationMinutes,
      costPerPersonINR: addedFromSuggestion!.costPerPersonINR,
      transferMinutes: 0,
      slotStart: addedFromSuggestion!.slotStart,
    };
    const afterAddInputs = makeInputs('2026-12-26T08:00', '2026-12-28T20:30', {
      customActivities: [acceptedCustomStop],
    });
    const afterAddResult = evaluateFeasibility(ooty, afterAddInputs);

    const afterAddHtml = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ooty,
        currentInputs: afterAddInputs,
        result: afterAddResult,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => acceptedCustomStop.id,
        isGuestView: false,
      })
    );

    // Accepted stop renders as a focusable timeline stop card and no longer appears as the same suggestion
    expect(afterAddHtml).toContain(`data-timeline-stop="${acceptedCustomStop.id}"`);
    expect(afterAddHtml).toContain('tabindex="-1"');
    expect(afterAddHtml).toContain(acceptedCustomStop.name);
    expect(afterAddHtml).not.toContain(`data-free-suggestion-card="${suggestion.attractionId}"`);

    // When the added custom stop is removed, the stop row disappears and the suggestion returns
    const afterUndoResult = evaluateFeasibility(ooty, threeDayInputs);
    const afterUndoHtml = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ooty,
        currentInputs: threeDayInputs,
        result: afterUndoResult,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => 'custom_restored',
        isGuestView: false,
      })
    );
    expect(afterUndoHtml).not.toContain(`data-timeline-stop="${acceptedCustomStop.id}"`);
    expect(afterUndoHtml).toContain(`data-free-suggestion-card="${suggestion.attractionId}"`);
  });

  it('meets WCAG AA (>= 4.5:1) contrast for all FreeSlotSuggestionCard text/surface pairs', () => {
    const ink = resolveThemeToken('--color-ink');
    const muted = resolveThemeToken('--color-muted');
    const white = resolveThemeToken('--color-surface-card');
    const sage = resolveThemeToken('--color-surface-sage');
    const peach = resolveThemeToken('--color-surface-peach');
    const brandStrong = resolveThemeToken('--color-brand-strong');

    expect(contrastRatio(ink, white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(muted, white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(ink, sage)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(white, brandStrong)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(ink, peach)).toBeGreaterThanOrEqual(4.5);
  });
});
