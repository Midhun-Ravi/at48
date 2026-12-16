import { describe, expect, it } from 'vitest';
import { getDestination } from '../data/destinations';
import {
  findOotyAttractionById,
  findOotyAttractionByName,
  getOotyCuratedAddAreas,
} from '../data/ootyData';
import { evaluateFeasibility, parseIST } from '../engine/scheduler';
import type { CustomPlannedActivity, UserConstraints } from '../types';
import {
  buildOotyFreeSlotSuggestions,
  OOTY_EVENING_CLOSED_EMPTY_LINE,
} from '../utils/freeTimeSuggestions';
import { evaluateOotyHoursWarning, getWeekdayFromDateISO } from '../utils/ootyHoursWarnings';
import { buildShareableParams, parseShareableTrip } from '../utils/tripShare';

function makeOotyInputs(overrides?: Partial<UserConstraints>): UserConstraints {
  return {
    departureDateTime: '2026-12-26T08:00',
    returnDeadlineDateTime: '2026-12-27T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    selectedPitstopIds: [],
    organizerName: '',
    planningMode: 'group',
    destinationAdjustments: {},
    ...overrides,
  };
}

function addDaysISO(dateISO: string, offset: number): string {
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset, 12, 0, 0)).toISOString().slice(0, 10);
}

function clockAfterMinutes(startHHMM: string, mins: number): string {
  const [hh, mm] = startHHMM.split(':').map(Number);
  const total = hh * 60 + mm + mins;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

describe('Ooty Free-Time Slot Suggestions (Option 1, Stage 1)', () => {
  it('returns zero suggestions on 2-day Ooty Day 1 evening blocks and sets the closed-evening explanation line', () => {
    const ooty = getDestination('ooty')!;
    const inputs = makeOotyInputs();
    const result = evaluateFeasibility(ooty, inputs);
    const day1FreeSlots = result.timeline.filter(t => t.day === 1 && t.category === 'FREE');

    expect(day1FreeSlots).toHaveLength(2);

    const plans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: inputs.departureDateTime,
      day: 1,
      dayFreeSlots: day1FreeSlots,
      customActivities: inputs.customActivities,
      activityOutcomes: result.activityOutcomes,
    });

    for (const slot of day1FreeSlots) {
      expect(plans[slot.id].suggestion).toBeNull();
      expect(plans[slot.id].candidates).toHaveLength(0);
      expect(plans[slot.id].emptyReason).toBe(OOTY_EVENING_CLOSED_EMPTY_LINE);
    }

    // Short Day 2 morning 27-min gap before departure also has no suggestion, without the evening-closed message
    const day2FreeSlots = result.timeline.filter(t => t.day === 2 && t.category === 'FREE');
    const day2Plans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: inputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2FreeSlots,
      customActivities: inputs.customActivities,
      activityOutcomes: result.activityOutcomes,
    });
    expect(day2Plans[day2FreeSlots[0].id].suggestion).toBeNull();
    expect(day2Plans[day2FreeSlots[0].id].emptyReason).toBeNull();
  });

  it('suggests cleanly open ("none") stops fitting a 3-day Ooty Day 2 daytime block and swaps cleanly across valid candidates', () => {
    const ooty = getDestination('ooty')!;
    const inputs = makeOotyInputs({
      returnDeadlineDateTime: '2026-12-28T20:30',
    });
    const result = evaluateFeasibility(ooty, inputs);
    const day2FreeSlots = result.timeline.filter(t => t.day === 2 && t.category === 'FREE');
    const daytimeSlot = day2FreeSlots.find(s => s.startTime.slice(11, 16) < '18:15')!;
    const eveningSlot = day2FreeSlots.find(s => s.startTime.slice(11, 16) >= '18:15')!;

    expect(daytimeSlot).toBeDefined();
    expect(eveningSlot).toBeDefined();

    const plans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: inputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2FreeSlots,
      customActivities: inputs.customActivities,
      activityOutcomes: result.activityOutcomes,
    });

    const daytimePlan = plans[daytimeSlot.id];
    expect(daytimePlan.suggestion).not.toBeNull();
    expect(daytimePlan.emptyReason).toBeNull();
    expect(daytimePlan.candidates.length).toBeGreaterThan(1);

    const slotMins = Math.round(
      (parseIST(daytimeSlot.endTime) - parseIST(daytimeSlot.startTime)) / 60_000
    );
    const weekday = getWeekdayFromDateISO(addDaysISO(inputs.departureDateTime, 1));
    const startHHMM = daytimeSlot.startTime.slice(11, 16);

    for (const candidate of daytimePlan.candidates) {
      expect(candidate.durationMinutes).toBeLessThanOrEqual(slotMins);
      const attr = findOotyAttractionById(candidate.attractionId)!;
      const assessment = evaluateOotyHoursWarning(
        attr,
        startHHMM,
        clockAfterMinutes(startHHMM, candidate.durationMinutes),
        weekday
      );
      expect(assessment.status).toBe('none');
    }

    // Evening block on Day 2 stays empty with evening-closed copy
    expect(plans[eveningSlot.id].suggestion).toBeNull();
    expect(plans[eveningSlot.id].emptyReason).toBe(OOTY_EVENING_CLOSED_EMPTY_LINE);

    // Swap cycles cleanly through valid candidates
    const swapped = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: inputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2FreeSlots,
      customActivities: inputs.customActivities,
      activityOutcomes: result.activityOutcomes,
      swapOffsets: { [daytimeSlot.id]: 1 },
    });
    expect(swapped[daytimeSlot.id].suggestion!.attractionId).toBe(
      daytimePlan.candidates[1].attractionId
    );
    const wrapped = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: inputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2FreeSlots,
      customActivities: inputs.customActivities,
      activityOutcomes: result.activityOutcomes,
      swapOffsets: { [daytimeSlot.id]: daytimePlan.candidates.length },
    });
    expect(wrapped[daytimeSlot.id].suggestion!.attractionId).toBe(
      daytimePlan.candidates[0].attractionId
    );
  });

  it('excludes already-added and already-scheduled stops and prevents duplicates across blocks on the same day', () => {
    const syntheticSlots = [
      {
        id: 'free-d2-am',
        day: 2,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-27T10:00',
        endTime: '2026-12-27T12:30',
        isCustom: false,
        isRestBuffer: false,
      },
      {
        id: 'free-d2-pm',
        day: 2,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-27T13:15',
        endTime: '2026-12-27T16:30',
        isCustom: false,
        isRestBuffer: false,
      },
    ];

    const firstPlans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: syntheticSlots,
      activityOutcomes: [
        { activityId: 'ooty-botanical', status: 'day2' },
        { activityId: 'ooty-doddabetta', status: 'day2' },
      ],
    });
    const amPick = firstPlans['free-d2-am'].suggestion!;
    const pmPick = firstPlans['free-d2-pm'].suggestion!;
    expect(amPick).not.toBeNull();
    expect(pmPick).not.toBeNull();
    expect(amPick.attractionId).not.toBe(pmPick.attractionId);

    // Control run on the same slots without exclusions: verify both target IDs exist and appear as candidates
    const excludedIds = ['ooty-boat-house', 'ooty-rose-garden'] as const;
    for (const id of excludedIds) {
      expect(findOotyAttractionById(id)).toBeDefined();
    }
    const controlPlans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: syntheticSlots,
    });
    const controlCandidateIds = [
      ...controlPlans['free-d2-am'].candidates.map(c => c.attractionId),
      ...controlPlans['free-d2-pm'].candidates.map(c => c.attractionId),
    ];
    for (const id of excludedIds) {
      expect(controlCandidateIds).toContain(id);
    }

    // Exclude an already-scheduled Boat House outcome & an already-added custom Rose Garden
    const filteredPlans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: syntheticSlots,
      activityOutcomes: [
        { activityId: 'ooty-boat-house', status: 'day2' },
      ],
      customActivities: [
        {
          id: 'custom_1',
          day: 2,
          name: 'Government Rose Garden',
          durationMinutes: 75,
          transferMinutes: 0,
          costPerPersonINR: 100,
          slotStart: '2026-12-27T10:00',
        },
      ],
    });
    const allCandidateIds = [
      ...filteredPlans['free-d2-am'].candidates.map(c => c.attractionId),
      ...filteredPlans['free-d2-pm'].candidates.map(c => c.attractionId),
    ];
    expect(allCandidateIds).not.toContain('ooty-boat-house');
    expect(allCandidateIds).not.toContain('ooty-rose-garden');
  });

  it('never suggests any stop whose hours status is near-closing, after-closing, before-opening, sunday-split, arrive-before, or access-unconfirmed', () => {
    const edgeSlots = [
      // 7:00-8:30 am: Boat House / Tea Factory / Church are before-opening; Rose Garden opens at 7:00
      {
        id: 'early-mon',
        day: 3,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-28T07:00',
        endTime: '2026-12-28T08:30',
        isCustom: false,
        isRestBuffer: false,
      },
      // 4:30-6:00 pm Mon: Tea Factory (60m) ends 5:30 pm (near-closing <= 30m before 6:00 pm!); Rose Garden (75m) ends 5:45 pm (45m margin -> 'none')
      {
        id: 'late-mon',
        day: 3,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-28T16:30',
        endTime: '2026-12-28T18:00',
        isCustom: false,
        isRestBuffer: false,
      },
      // Sun 2:00-5:00 pm: St. Stephen's Church closes 2:30 pm Sun ('sunday-split'), Avalanche is 'access-unconfirmed'
      {
        id: 'sun-afternoon',
        day: 2,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-27T14:00',
        endTime: '2026-12-27T17:00',
        isCustom: false,
        isRestBuffer: false,
      },
      // Full Sun day 9:30 am - 5:00 pm: Avalanche must remain excluded ('access-unconfirmed')
      {
        id: 'full-sun',
        day: 2,
        category: 'FREE' as const,
        label: 'Daytime free time',
        startTime: '2026-12-27T09:30',
        endTime: '2026-12-27T17:00',
        isCustom: false,
        isRestBuffer: false,
      },
    ];

    const earlyPlan = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 3,
      dayFreeSlots: [edgeSlots[0]],
    });
    expect(earlyPlan['early-mon'].candidates.map(c => c.attractionId)).toEqual(['ooty-rose-garden']);

    const latePlan = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 3,
      dayFreeSlots: [edgeSlots[1]],
    });
    expect(latePlan['late-mon'].candidates.map(c => c.attractionId)).not.toContain('ooty-tea-factory');
    expect(latePlan['late-mon'].candidates.map(c => c.attractionId)).not.toContain('ooty-pine-forest');
    expect(latePlan['late-mon'].candidates.map(c => c.attractionId)).toContain('ooty-rose-garden');

    const sunAfternoonPlan = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: [edgeSlots[2]],
    });
    expect(sunAfternoonPlan['sun-afternoon'].candidates.map(c => c.attractionId)).not.toContain(
      'ooty-st-stephens-church'
    );

    const fullSunPlan = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: [edgeSlots[3]],
    });
    const fullSunIds = fullSunPlan['full-sun'].candidates.map(c => c.attractionId);
    expect(fullSunIds).not.toContain('ooty-avalanche');
  });

  it('round-trips an accepted suggestion identically through real tripShare URL build and parse', () => {
    const ooty = getDestination('ooty')!;
    const baseInputs = makeOotyInputs({
      returnDeadlineDateTime: '2026-12-28T20:30',
    });
    const baseline = evaluateFeasibility(ooty, baseInputs);
    const day2FreeSlots = baseline.timeline.filter(t => t.day === 2 && t.category === 'FREE');
    const daytimeSlot = day2FreeSlots.find(s => s.startTime.slice(11, 16) < '18:15')!;

    const plans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: baseInputs.departureDateTime,
      day: 2,
      dayFreeSlots: day2FreeSlots,
      activityOutcomes: baseline.activityOutcomes,
    });
    const suggestion = plans[daytimeSlot.id].suggestion!;
    expect(suggestion).not.toBeNull();

    const acceptedCustom: CustomPlannedActivity = {
      id: 'custom_1',
      name: suggestion.name,
      day: suggestion.day,
      durationMinutes: suggestion.durationMinutes,
      costPerPersonINR: suggestion.costPerPersonINR,
      transferMinutes: 0,
      slotStart: suggestion.slotStart,
    };
    const nextInputs: UserConstraints = {
      ...baseInputs,
      customActivities: [acceptedCustom],
    };

    const params = buildShareableParams('ooty', nextInputs);
    const parsed = parseShareableTrip(params, 'ooty');
    expect(parsed.valid).toBe(true);
    if (!parsed.valid) return;

    const parsedCustoms = parsed.data.inputs.customActivities ?? [];
    expect(parsedCustoms).toHaveLength(1);
    expect(parsedCustoms[0]).toEqual({
      id: 'custom_1',
      day: acceptedCustom.day,
      name: acceptedCustom.name,
      durationMinutes: acceptedCustom.durationMinutes,
      costPerPersonINR: acceptedCustom.costPerPersonINR,
      slotStart: acceptedCustom.slotStart,
    });

    const beforeShareEval = evaluateFeasibility(ooty, nextInputs);
    const afterShareEval = evaluateFeasibility(ooty, parsed.data.inputs);
    expect(afterShareEval.rating).toBe(beforeShareEval.rating);
    expect(afterShareEval.returnDeadlineMarginMinutes).toBe(
      beforeShareEval.returnDeadlineMarginMinutes
    );
    expect(
      afterShareEval.timeline.find(t => t.isCustom && t.label === suggestion.name)
    ).toBeDefined();
    expect(findOotyAttractionByName(parsedCustoms[0].name)?.id).toBe(suggestion.attractionId);
  });

  it('matches costPerPersonINR and durationMinutes from getOotyCuratedAddAreas (shared data source read by OotyCuratedPlacePicker and handleAddCuratedOotyStop)', () => {
    const day2Slot = {
      id: 'parity-d2',
      day: 2,
      category: 'FREE' as const,
      label: 'Daytime free time',
      startTime: '2026-12-27T10:00',
      endTime: '2026-12-27T15:30',
      isCustom: false,
      isRestBuffer: false,
    };
    const plans = buildOotyFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: [day2Slot],
    });
    const curatedById = new Map(
      getOotyCuratedAddAreas()
        .flatMap(g => g.items)
        .map(item => [item.attraction.id, item])
    );

    const candidates = plans[day2Slot.id].candidates;
    expect(candidates.length).toBeGreaterThanOrEqual(4);
    for (const candidate of candidates) {
      const sourceItem = curatedById.get(candidate.attractionId)!;
      expect(sourceItem).toBeDefined();
      expect(candidate.durationMinutes).toBe(sourceItem.durationMinutes);
      expect(candidate.costPerPersonINR).toBe(sourceItem.spec.costPerPersonINR);
      expect(candidate.name).toBe(sourceItem.attraction.name);
      expect(candidate.feeText).toBe(sourceItem.attraction.fee.displayText);
    }

    const rose = candidates.find(c => c.attractionId === 'ooty-rose-garden')!;
    expect(rose.costPerPersonINR).toBe(100);
    expect(rose.durationMinutes).toBe(75);
    const tea = candidates.find(c => c.attractionId === 'ooty-tea-factory')!;
    expect(tea.costPerPersonINR).toBe(20);
    expect(tea.durationMinutes).toBe(60);
  });
});
