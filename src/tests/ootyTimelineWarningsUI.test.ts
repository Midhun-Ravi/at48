import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));
vi.mock('../components/ui/Modal', () => ({
  default: ({ open, children }: { open: boolean; children: unknown }) => (open ? children : null),
}));

import { getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import { evaluateVisitScheduling } from '../engine/timelineEditing';
import OotyCuratedPlacePicker from '../components/trip/OotyCuratedPlacePicker';
import TripTimelineDayList from '../components/trip/TripTimelineDayList';
import VisitEditorModal from '../components/trip/VisitEditorModal';
import ReviewScreen from '../screens/ReviewScreen';
import ScheduleScreen from '../screens/ScheduleScreen';
import type { UserConstraints } from '../types';
import { buildShareableParams } from '../utils/tripShare';

function makeBaseConstraints(overrides?: Partial<UserConstraints>): UserConstraints {
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: '2026-12-14T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 20000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    ...overrides,
  };
}

function renderSchedule(destId: string, constraints: UserConstraints): string {
  const params = buildShareableParams(destId, constraints);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/schedule/${destId}?${params.toString()}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/schedule/:id',
          element: createElement(ScheduleScreen, {
            inputs: constraints,
            setInputs: () => {},
          }),
        })
      )
    )
  ).replace(/&#x27;/g, "'");
}

function renderReview(destId: string, constraints: UserConstraints): string {
  const params = buildShareableParams(destId, constraints);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/review/${destId}?${params.toString()}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/review/:id',
          element: createElement(ReviewScreen, {
            inputs: constraints,
            setInputs: () => {},
          }),
        })
      )
    )
  ).replace(/&#x27;/g, "'");
}

function extractTimelineListHtml(scheduleHtml: string): string {
  const match = scheduleHtml.match(/<div data-timeline-list[^>]*>([\s\S]*?)<\/fieldset>/);
  return match ? match[1] : scheduleHtml;
}

describe('Ooty timeline opening-hours soft warnings & default stop nearby food/fuel UI (Commit 3)', () => {
  it('renders 5 km nearby food/fuel on default Botanical & Doddabetta stops, keeps check-locally muted (never amber), and passes 12h guard', () => {
    const constraints = makeBaseConstraints();
    // Schedule screen defaults activeDay to Day 1; check Review & Day 2 via Review or Day 2 stop scheduling
    const scheduleHtml = renderSchedule('ooty', constraints);
    const reviewHtml = renderReview('ooty', constraints);

    // Strip HTML to verify no 24-hour times or AM/PM/IST anywhere in default 3-day Ooty Trip
    const schedulePlain = scheduleHtml
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ');
    expect(schedulePlain).not.toMatch(/\b(?:AM|PM|IST)\b/);
    expect(schedulePlain).not.toMatch(/(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/);

    // Check Route and planned places accordion has Botanical & Doddabetta hours + 5 km nearby food/fuel
    const accordionStart = reviewHtml.indexOf('Route and planned places');
    expect(accordionStart).toBeGreaterThan(-1);
    const accordionHtml = reviewHtml.slice(accordionStart);

    expect(accordionHtml).toContain('Usually 8:00 am to 6:30 pm, seen Dec 2026, check locally');
    expect(accordionHtml).toContain("Willy's Coffee Pub (7 min)");
    expect(accordionHtml).toContain('Usually 8:00 am to 5:00 pm, seen Dec 2026, check locally');
    expect(accordionHtml).toContain('No food or fuel listed nearby');

    // Review "Planned stops" shows muted check-locally for Doddabetta, and NEVER amber (text-verdict-tight)
    const plannedStopsSection = reviewHtml.slice(reviewHtml.indexOf('Planned stops'), accordionStart);
    expect(plannedStopsSection).toContain(
      '<p class="type-label leading-relaxed pl-3 text-muted">Hours not confirmed: Google lists 8:00 am to 5:00 pm, while travel blogs say 7:00 am to 6:00 pm (seen Dec 2026, check locally)</p>'
    );
    expect(plannedStopsSection).not.toContain('text-verdict-tight');

    // No live-timing warnings inside Route and planned places accordion
    expect(accordionHtml).not.toContain('Hours not confirmed:');
    expect(accordionHtml).not.toContain('May be closed or near closing.');
  });

  it('shows muted check-locally + nearby on Day 1 custom Doddabetta timeline card without amber, and amber warning without duplicate hours when Rose Garden nears closing', () => {
    const day1Mixed = makeBaseConstraints({
      departureDateTime: '2026-12-12T08:00',
      returnDeadlineDateTime: '2026-12-14T20:30',
      customActivities: [
        {
          id: 'custom_1',
          day: 1,
          name: 'Doddabetta Peak Viewpoint',
          durationMinutes: 90,
          costPerPersonINR: 0,
          transferMinutes: 0,
          slotStart: '2026-12-12T17:15',
        },
        {
          id: 'custom_2',
          day: 1,
          name: 'Government Rose Garden',
          durationMinutes: 75,
          costPerPersonINR: 100,
          transferMinutes: 0,
          slotStart: '2026-12-12T17:15',
        },
      ],
    });

    // Real default 3-day Ooty Day 2 in TripTimelineDayList: BOTH default Botanical & default Doddabetta
    // render their 5 km nearby lines; Doddabetta renders muted Hours unconfirmed & ZERO amber (text-verdict-tight)
    const ootyDest = getDestination('ooty')!;
    const baseThreeDay = makeBaseConstraints();
    const threeDayResult = evaluateFeasibility(ootyDest, baseThreeDay);
    const day2TimelineHtml = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ootyDest,
        currentInputs: baseThreeDay,
        result: threeDayResult,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: () => {},
        onSelectTab: () => {},
        onOpenVisitEditorForActivity: () => {},
        onOpenVisitEditorForFreeTime: () => {},
        onOpenMoveModal: () => {},
        onRemoveCustomActivity: () => {},
        onToggleActivity: () => {},
        onOpenTransferModal: () => {},
      })
    ).replace(/&#x27;/g, "'");
    expect(day2TimelineHtml).toContain('Government Botanical Garden');
    expect(day2TimelineHtml).toContain("Willy's Coffee Pub (7 min)");
    expect(day2TimelineHtml).toContain('Doddabetta Peak Viewpoint');
    expect(day2TimelineHtml).toContain('No food or fuel listed nearby');
    expect(day2TimelineHtml).toContain(
      '<p class="text-muted">Hours not confirmed: Google lists 8:00 am to 5:00 pm, while travel blogs say 7:00 am to 6:00 pm (seen Dec 2026, check locally)</p>'
    );
    expect(day2TimelineHtml).not.toContain('Usually 8:00 am to 5:00 pm, seen Dec 2026, check locally');
    expect(day2TimelineHtml).not.toContain('text-verdict-tight');

    // Rose Garden at 5:15-6:30 pm (ends within 30m / at closing 6:30 pm) -> amber warning + no duplicate hours line
    const roseLate = makeBaseConstraints({
      customActivities: [day1Mixed.customActivities![1]],
    });
    const roseHtml = extractTimelineListHtml(renderSchedule('ooty', roseLate));
    expect(roseHtml).toContain('<p class="text-verdict-tight font-semibold">');
    expect(roseHtml).toContain(
      'May be closed or near closing. Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally'
    );
    const hoursMatches = roseHtml.match(/Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally/g) ?? [];
    expect(hoursMatches).toHaveLength(1);

    // Review page Planned stops renders Rose Garden's amber warning while keeping Route accordion clean
    const roseReviewHtml = renderReview('ooty', roseLate);
    const plannedStops = roseReviewHtml.slice(
      roseReviewHtml.indexOf('Planned stops'),
      roseReviewHtml.indexOf('Route and planned places')
    );
    expect(plannedStops).toContain('text-verdict-tight font-semibold');
    expect(plannedStops).toContain('May be closed or near closing. Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally');
  });

  it('shows Needle Rock muted Arrive before 5:00 pm on early visit, amber at/after 5:00 pm, and renders VisitEditorModal + Picker icons cleanly', () => {
    const ootyDest = getDestination('ooty')!;
    const needleEarlyConstraints = makeBaseConstraints({
      customActivities: [
        {
          id: 'custom_nr_early',
          day: 2,
          name: 'Needle Rock View Point',
          durationMinutes: 45,
          costPerPersonINR: 0,
          transferMinutes: 0,
          slotStart: '2026-12-13T14:00',
        },
      ],
    });
    const earlyDay2Result = evaluateFeasibility(ootyDest, needleEarlyConstraints);
    const earlyTimelineHtml = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: ootyDest,
        currentInputs: needleEarlyConstraints,
        result: earlyDay2Result,
        availableDays: [1, 2, 3],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: () => {},
        onSelectTab: () => {},
        onOpenVisitEditorForActivity: () => {},
        onOpenVisitEditorForFreeTime: () => {},
        onOpenMoveModal: () => {},
        onRemoveCustomActivity: () => {},
        onToggleActivity: () => {},
        onOpenTransferModal: () => {},
      })
    ).replace(/&#x27;/g, "'");
    expect(earlyTimelineHtml).toContain(
      '<p class="text-muted">Arrive before 5:00 pm (seen Dec 2026, check locally)</p>'
    );
    expect(earlyTimelineHtml).not.toContain('text-verdict-tight');

    const needleLate = makeBaseConstraints({
      customActivities: [
        {
          id: 'custom_nr1',
          day: 1,
          name: 'Needle Rock View Point',
          durationMinutes: 45,
          costPerPersonINR: 0,
          transferMinutes: 0,
          slotStart: '2026-12-12T17:15', // after 5:00 pm -> amber warning
        },
      ],
    });
    const lateTimelineHtml = extractTimelineListHtml(renderSchedule('ooty', needleLate));
    expect(lateTimelineHtml).toContain('<p class="text-verdict-tight font-semibold">');
    expect(lateTimelineHtml).toContain('Arrive before 5:00 pm (seen Dec 2026, check locally)');
    expect(lateTimelineHtml).toContain(
      'May be closed or near closing. Usually 7:00 am to 5:00 pm, seen Dec 2026, check locally'
    );

    const livePreview = evaluateVisitScheduling(
      {
        name: 'Government Rose Garden',
        day: 2,
        visitStartTime: '17:30',
        durationMinutes: 75,
        transferMinutes: 15,
      },
      ootyDest,
      makeBaseConstraints()
    );

    const modalHtml = renderToStaticMarkup(
      createElement(VisitEditorModal, {
        open: true,
        editorMode: 'edit_visit',
        dest: ootyDest,
        selectedFreeWindowInfo: null,
        editorActivityType: 'custom',
        setEditorActivityType: () => {},
        editorActivityId: '',
        setEditorActivityId: () => {},
        editorName: 'Government Rose Garden',
        setEditorName: () => {},
        editorVisitStartTime: '17:30',
        setEditorVisitStartTime: () => {},
        editorDurationMinutes: 75,
        setEditorDurationMinutes: () => {},
        editorTransferMinutes: 15,
        setEditorTransferMinutes: () => {},
        visitSchedulingPreview: livePreview,
        onClose: () => {},
        onConfirm: () => {},
      })
    );
    expect(modalHtml).toContain('text-verdict-tight font-semibold');
    expect(modalHtml).toContain('May be closed or near closing. Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally');
    // Deduped inside modal too
    const modalHoursMatches =
      modalHtml.match(/Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally/g) ?? [];
    expect(modalHoursMatches).toHaveLength(1);

    // Picker hours row now carries an aligned Clock svg before hours displayText
    const pickerHtml = renderToStaticMarkup(
      createElement(OotyCuratedPlacePicker, {
        currentActiveDay: 2,
        maxFreeWindowMinutes: 120,
        existingCustomActivities: [],
        onAddCuratedStop: () => {},
      })
    );
    expect(pickerHtml).toMatch(
      /<p><svg[^>]*>[\s\S]*?<\/svg>Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally<\/p>/
    );
  });

  it('keeps Mysuru, Coorg, and Nandi Hills completely isolated from Ooty warnings and nearby notes', () => {
    for (const destId of ['mysuru', 'coorg-madikeri', 'nandi-hills']) {
      const c = makeBaseConstraints({ departureDateTime: '2026-12-12T08:00', returnDeadlineDateTime: '2026-12-13T20:30' });
      const schedHtml = renderSchedule(destId, c);
      const revHtml = renderReview(destId, c);
      for (const html of [schedHtml, revHtml]) {
        expect(html).not.toContain('May be closed or near closing.');
        expect(html).not.toContain('May not be open yet.');
        expect(html).not.toContain('Sunday hours end earlier.');
        expect(html).not.toContain('Hours unconfirmed:');
        expect(html).not.toContain('Check access rules before you go');
        expect(html).not.toContain('Food &amp; fuel within 5 km:');
        expect(html).not.toContain('No food or fuel listed nearby');
      }
    }
  });
});
