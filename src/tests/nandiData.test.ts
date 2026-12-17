import { describe, expect, it } from 'vitest';
import {
  NANDI_ADD_PLACE_DURATION_SPECS,
  NANDI_ATTRACTIONS,
  computeNandiMoodAvailability,
  findNandiAttractionById,
  findNandiAttractionByName,
  formatNandiAddPlaceBreakdown,
  getNandiSuggestibleItems,
} from '../data/nandiData';
import { computeRoundedPlaceDurationMinutes } from '../data/ootyData';

describe('Nandi Hills v2 curated places data', () => {
  it('contains 6 Nandi places with 3 suggestible summit sights and 3 stored-only entries', () => {
    expect(NANDI_ATTRACTIONS).toHaveLength(6);
    const suggestible = NANDI_ATTRACTIONS.filter(a => a.suggestible);
    expect(suggestible).toHaveLength(3);
    expect(suggestible.map(a => a.id)).toEqual([
      'nandi-tipu-drop',
      'nandi-fort-ruins',
      'nandi-amruth-sarovar',
    ]);

    for (const storedOnlyId of [
      'nandi-yoga-nandeeshwara',
      'nandi-nehru-nilaya',
      'nandi-muddenahalli',
    ]) {
      const place = findNandiAttractionById(storedOnlyId);
      expect(place).toBeDefined();
      expect(place!.suggestible).toBe(false);
    }
    expect(getNandiSuggestibleItems().map(i => i.attraction.id)).toEqual(
      suggestible.map(a => a.id)
    );
  });

  it("sets Medium confidence for Tipu's Drop (inherits gate hours) and avoids website names", () => {
    for (const attr of NANDI_ATTRACTIONS) {
      expect(attr.hours.displayText).not.toMatch(/https?:|\.in\b|\.com\b|\.org\b/i);
      expect(attr.fee.displayText).not.toMatch(/https?:|\.in\b|\.com\b|\.org\b/i);
    }

    const tipuDrop = findNandiAttractionById('nandi-tipu-drop')!;
    expect(tipuDrop.confidence).toBe('Medium');
    expect(tipuDrop.hours.checkLocally).toBe(true);
    expect(tipuDrop.hours.displayText).toBe(
      'Usually 6:00 am to 6:00 pm daily (hill gate hours), seen Dec 2026, check locally'
    );
    expect(tipuDrop.fee.displayText).toBe('Included with Nandi Hills entry');

    const fortRuins = findNandiAttractionById('nandi-fort-ruins')!;
    expect(fortRuins.hours.displayText).toBe(
      'Usually 6:00 am to 6:00 pm daily (fort grounds), seen Dec 2026, check locally'
    );
    expect(fortRuins.hours.hoursContext).toBe('lodge interior access is unconfirmed');

    const roleSummaryOf = (id: string) =>
      NANDI_ADD_PLACE_DURATION_SPECS.find(s => s.attractionId === id)!.roleSummary;
    expect(roleSummaryOf('nandi-fort-ruins')).toBe(
      "Hilltop fort walls, arches and the remains of Tipu's summer lodge"
    );
    expect(roleSummaryOf('nandi-amruth-sarovar')).toBe('Old spring-fed reservoir on Nandi Hills');
  });

  it('computes rounded durations and honest mood availability counts', () => {
    const expectedDurations: Record<string, number> = {
      'nandi-tipu-drop': 45, // 30 + 5 = 35 -> 45
      'nandi-fort-ruins': 60, // 45 + 5 = 50 -> 60
      'nandi-amruth-sarovar': 45, // 30 + 5 = 35 -> 45
    };

    const items = getNandiSuggestibleItems();
    for (const item of items) {
      expect(item.durationMinutes).toBe(expectedDurations[item.attraction.id]);
      expect(item.durationMinutes).toBe(
        computeRoundedPlaceDurationMinutes(item.spec.stayMinutes, item.spec.travelMinutes)
      );
      expect(item.breakdownText).toBe(formatNandiAddPlaceBreakdown(item.spec));
      expect(findNandiAttractionByName(item.attraction.name)?.id).toBe(item.attraction.id);
    }
    expect(NANDI_ADD_PLACE_DURATION_SPECS).toHaveLength(3);

    const moods = computeNandiMoodAvailability();
    expect(moods.counts).toEqual({
      Calm: 1,
      Together: 3,
      Curious: 3,
      Romantic: 0,
      Excited: 0,
    });
    expect(moods.availableMoods).toEqual(['Together', 'Curious']);
    expect(moods.hiddenMoods).toEqual(['Calm', 'Romantic', 'Excited']);
  });
});
