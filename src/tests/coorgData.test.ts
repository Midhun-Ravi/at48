import { describe, expect, it } from 'vitest';
import {
  COORG_ADD_PLACE_DURATION_SPECS,
  COORG_ATTRACTIONS,
  COORG_WEEKDAY_CLOSURES,
  computeCoorgMoodAvailability,
  findCoorgAttractionById,
  findCoorgAttractionByName,
  formatCoorgAddPlaceBreakdown,
  getCoorgSuggestibleItems,
} from '../data/coorgData';
import { computeRoundedPlaceDurationMinutes } from '../data/ootyData';

describe('Coorg v2 curated places data', () => {
  it('contains 8 Coorg places with 6 suggestible and Dubare/Mandalpatti stored-only', () => {
    expect(COORG_ATTRACTIONS).toHaveLength(8);
    const suggestible = COORG_ATTRACTIONS.filter(a => a.suggestible);
    expect(suggestible).toHaveLength(6);
    expect(suggestible.map(a => a.id)).toEqual([
      'coorg-omkareshwara',
      'coorg-namdroling',
      'coorg-nisargadhama',
      'coorg-madikeri-fort',
      'coorg-talakaveri',
      'coorg-bhagamandala',
    ]);

    for (const storedOnlyId of ['coorg-dubare', 'coorg-mandalpatti']) {
      const place = findCoorgAttractionById(storedOnlyId);
      expect(place).toBeDefined();
      expect(place!.suggestible).toBe(false);
    }
    expect(getCoorgSuggestibleItems().map(i => i.attraction.id)).toEqual(
      suggestible.map(a => a.id)
    );
  });

  it('uses approved 12h hours text, Monday closure map, morning-only split temples, and dual conflicting fees without website names', () => {
    for (const attr of COORG_ATTRACTIONS) {
      expect(attr.hours.displayText).not.toMatch(/https?:|\.in\b|\.com\b|\.org\b/i);
      expect(attr.fee.displayText).not.toMatch(/https?:|\.in\b|\.com\b|\.org\b/i);
    }

    expect(COORG_WEEKDAY_CLOSURES['coorg-madikeri-fort']).toEqual([1]);

    const omkareshwara = findCoorgAttractionById('coorg-omkareshwara')!;
    expect(omkareshwara.hours.allDays).toEqual({ openTime: '06:30', closeTime: '12:00' });
    expect(omkareshwara.hours.displayText).toBe(
      'Morning darshan 6:30 am to 12:00 pm daily, seen Dec 2026, check locally'
    );
    expect(omkareshwara.hours.hoursContext).toContain('5:00 pm to 8:00 pm');

    const bhagamandala = findCoorgAttractionById('coorg-bhagamandala')!;
    expect(bhagamandala.hours.allDays).toEqual({ openTime: '06:00', closeTime: '13:30' });
    expect(bhagamandala.hours.displayText).toBe(
      'Morning darshan 6:00 am to 1:30 pm daily, seen Dec 2026, check locally'
    );
    expect(bhagamandala.hours.hoursContext).toContain('3:00 pm to 8:00 pm');

    const nisargadhama = findCoorgAttractionById('coorg-nisargadhama')!;
    expect(nisargadhama.fee.amountINR).toBe(80);
    expect(nisargadhama.fee.displayText).toContain('₹80');
    expect(nisargadhama.fee.displayText).toContain('₹20');

    const fort = findCoorgAttractionById('coorg-madikeri-fort')!;
    expect(fort.fee.amountINR).toBe(20);
    expect(fort.fee.displayText).toContain('₹10 to ₹20');

    const roleSummaryOf = (id: string) =>
      COORG_ADD_PLACE_DURATION_SPECS.find(s => s.attractionId === id)!.roleSummary;
    expect(roleSummaryOf('coorg-madikeri-fort')).toBe(
      'Historic hill fort with a clock tower and a Government Museum'
    );
    expect(roleSummaryOf('coorg-talakaveri')).toBe(
      'Sacred source of the Kaveri river, with a shrine'
    );
  });

  it('computes rounded durations from stay + travel and honest mood availability counts', () => {
    const expectedDurations: Record<string, number> = {
      'coorg-omkareshwara': 60, // 45 + 3 = 48 -> 60
      'coorg-namdroling': 180, // 60 + 120 = 180
      'coorg-nisargadhama': 180, // 90 + 88 = 178 -> 180
      'coorg-madikeri-fort': 75, // 60 + 5 = 65 -> 75
      'coorg-talakaveri': 240, // 60 + 180 = 240
      'coorg-bhagamandala': 180, // 45 + 122 = 167 -> 180
    };

    const items = getCoorgSuggestibleItems();
    for (const item of items) {
      expect(item.durationMinutes).toBe(expectedDurations[item.attraction.id]);
      expect(item.durationMinutes).toBe(
        computeRoundedPlaceDurationMinutes(item.spec.stayMinutes, item.spec.travelMinutes)
      );
      expect(item.breakdownText).toBe(formatCoorgAddPlaceBreakdown(item.spec));
      expect(findCoorgAttractionByName(item.attraction.name)?.id).toBe(item.attraction.id);
    }
    expect(COORG_ADD_PLACE_DURATION_SPECS).toHaveLength(6);

    const moods = computeCoorgMoodAvailability();
    expect(moods.counts).toEqual({
      Calm: 5,
      Together: 6,
      Curious: 6,
      Romantic: 0,
      Excited: 0,
    });
    expect(moods.availableMoods).toEqual(['Calm', 'Together', 'Curious']);
    expect(moods.hiddenMoods).toEqual(['Romantic', 'Excited']);
  });
});
