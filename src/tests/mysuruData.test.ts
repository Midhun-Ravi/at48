import { describe, expect, it } from 'vitest';
import {
  MYSURU_ADD_PLACE_DURATION_SPECS,
  MYSURU_ATTRACTIONS,
  MYSURU_WEEKDAY_CLOSURES,
  computeMysuruMoodAvailability,
  findMysuruAttractionById,
  getMysuruSuggestibleItems,
} from '../data/mysuruData';
import { computeRoundedPlaceDurationMinutes } from '../data/ootyData';
import { getDestination } from '../data/destinations';

describe('Mysuru v2 structured data rules', () => {
  it('stores 10 places with 7 suggestible High/Medium places and keeps Lalitha Mahal, Daria Daulat & Brindavan stored-only', () => {
    expect(MYSURU_ATTRACTIONS).toHaveLength(10);
    const suggestible = getMysuruSuggestibleItems();
    expect(suggestible).toHaveLength(7);

    const suggestibleIds = suggestible.map(i => i.attraction.id);
    expect(suggestibleIds).not.toContain('mysuru-lalitha-mahal');
    expect(suggestibleIds).not.toContain('mysuru-daria-daulat');
    expect(suggestibleIds).not.toContain('mysuru-brindavan-gardens');

    const lalitha = findMysuruAttractionById('mysuru-lalitha-mahal')!;
    const daria = findMysuruAttractionById('mysuru-daria-daulat')!;
    const brindavan = findMysuruAttractionById('mysuru-brindavan-gardens')!;
    expect(lalitha.suggestible).toBe(false);
    expect(lalitha.confidence).toBe('Low');
    expect(daria.suggestible).toBe(false);
    expect(daria.confidence).toBe('Low');
    expect(brindavan.suggestible).toBe(false);

    // Existing destinations.ts Mysuru activities remain untouched (Palace & Market only)
    const mysuruDest = getDestination('mysuru')!;
    expect(mysuruDest.activities.map(a => a.id)).toEqual(['mysuru-palace', 'mysuru-market']);
  });

  it('models narrowest agreed windows on conflicting hours and split morning windows for temples', () => {
    const jaganmohan = findMysuruAttractionById('mysuru-jaganmohan-palace')!;
    expect(jaganmohan.hours.allDays).toEqual({ openTime: '10:00', closeTime: '17:00' });
    expect(jaganmohan.hours.checkLocally).toBe(true);
    expect(jaganmohan.hours.hoursContext).toContain('older district tourism page');
    expect(jaganmohan.hours.displayText).toBe(
      'Usually 10:00 am to 5:00 pm daily, seen Dec 2026, check locally'
    );

    const railMuseum = findMysuruAttractionById('mysuru-rail-museum')!;
    expect(railMuseum.hours.allDays).toEqual({ openTime: '10:00', closeTime: '17:30' });
    expect(railMuseum.hours.checkLocally).toBe(true);
    expect(railMuseum.hours.hoursContext).toContain('older district tourism page');

    // St. Philomena's split Sunday window skips 8:00 am / 9:00 am / 10:30 am parish Masses
    const philomena = findMysuruAttractionById('mysuru-st-philomenas')!;
    expect(philomena.hours.days).toBe('split');
    expect(philomena.hours.monSat).toEqual({ openTime: '08:00', closeTime: '18:00' });
    expect(philomena.hours.sunday).toEqual({ openTime: '11:30', closeTime: '17:30' });
    expect(philomena.hours.displayText).toBe(
      'Usually Mon-Sat 8:00 am to 6:00 pm, Sun 11:30 am to 5:30 pm (between Masses), seen Dec 2026, check locally'
    );

    // Split-day temples modelled as morning window only with afternoon darshan in context note
    const chamundi = findMysuruAttractionById('mysuru-chamundi-hill')!;
    expect(chamundi.hours.allDays).toEqual({ openTime: '07:30', closeTime: '13:30' });
    expect(chamundi.hours.hoursContext).toContain('afternoon and evening darshan');
    expect(chamundi.hours.displayText).toBe(
      'Morning darshan 7:30 am to 1:30 pm daily, seen Dec 2026, check locally'
    );

    const srirangapatna = findMysuruAttractionById('mysuru-srirangapatna-temple')!;
    expect(srirangapatna.hours.allDays).toEqual({ openTime: '07:30', closeTime: '13:00' });
    expect(srirangapatna.hours.hoursContext).toContain('4:00 pm to 8:00 pm per Karnataka Tourism');
    expect(srirangapatna.hours.displayText).toBe(
      'Morning darshan 7:30 am to 1:00 pm daily, seen Dec 2026, check locally'
    );
  });

  it('uses the higher recent fee for budget specs and mentions both figures in conflicting fee text', () => {
    const specsById = new Map(MYSURU_ADD_PLACE_DURATION_SPECS.map(s => [s.attractionId, s]));

    expect(specsById.get('mysuru-zoo')?.costPerPersonINR).toBe(120);
    expect(findMysuruAttractionById('mysuru-zoo')?.fee.displayText).toBe(
      '₹120 adult, ₹60 child (official zoo site)'
    );

    expect(specsById.get('mysuru-karanji-lake')?.costPerPersonINR).toBe(60);
    expect(findMysuruAttractionById('mysuru-karanji-lake')?.fee.displayText).toBe(
      '₹60 adult, ₹30 child (official zoo site); boating fee not confirmed'
    );

    expect(specsById.get('mysuru-jaganmohan-palace')?.costPerPersonINR).toBe(75);
    expect(findMysuruAttractionById('mysuru-jaganmohan-palace')?.fee.displayText).toBe(
      '₹75 adult listed recently, older district page lists ₹20; check at gate'
    );

    expect(specsById.get('mysuru-rail-museum')?.costPerPersonINR).toBe(50);
    expect(findMysuruAttractionById('mysuru-rail-museum')?.fee.displayText).toBe(
      '₹50 adult listed recently, older district page lists ₹20; check at gate'
    );

    expect(specsById.get('mysuru-brindavan-gardens')?.costPerPersonINR).toBe(100);
    expect(findMysuruAttractionById('mysuru-brindavan-gardens')?.fee.displayText).toBe(
      '₹100 adult reported recently, Karnataka Tourism lists ₹50; check at gate'
    );
  });

  it('models out-of-town round trips, Chamundi 16m travel, Tuesday closures, and honest moods', () => {
    const items = new Map(getMysuruSuggestibleItems().map(i => [i.attraction.id, i]));

    // Chamundi Hill: 90m stay + 16m travel (106m) -> rounded up to next 15 min = 120m (16m = 13m OSRM + 20%)
    expect(items.get('mysuru-chamundi-hill')?.spec.travelMinutes).toBe(16);
    expect(items.get('mysuru-chamundi-hill')?.durationMinutes).toBe(120);

    // Brindavan Gardens (stored-only spec): 120m stay + 80m round trip (200m) -> rounded up to next 15 min = 210m (80m = max(31, 40) * 2)
    const brindavanSpec = MYSURU_ADD_PLACE_DURATION_SPECS.find(
      s => s.attractionId === 'mysuru-brindavan-gardens'
    )!;
    expect(brindavanSpec.kind).toBe('round-trip');
    expect(brindavanSpec.travelMinutes).toBe(80);
    expect(
      computeRoundedPlaceDurationMinutes(brindavanSpec.stayMinutes, brindavanSpec.travelMinutes)
    ).toBe(210);
    expect(brindavanSpec.farNote).toBe(
      'Out of town · about 40 min drive from Palace (Karnataka Tourism estimate)'
    );

    // Srirangapatna Temple: 60m stay + 46m round trip (106m) -> rounded up to next 15 min = 120m (46m = 19m OSRM * 1.2 * 2)
    const sriranga = items.get('mysuru-srirangapatna-temple')!;
    expect(sriranga.spec.kind).toBe('round-trip');
    expect(sriranga.spec.travelMinutes).toBe(46);
    expect(sriranga.durationMinutes).toBe(120);

    // Tuesday closures mapped cleanly in MYSURU_WEEKDAY_CLOSURES
    expect(MYSURU_WEEKDAY_CLOSURES['mysuru-zoo']).toEqual([2]);
    expect(MYSURU_WEEKDAY_CLOSURES['mysuru-karanji-lake']).toEqual([2]);
    expect(MYSURU_WEEKDAY_CLOSURES['mysuru-rail-museum']).toEqual([2]);

    // Karanji Lake drops Romantic & any pedal-boat claim; Excited stays 0 (hidden)
    const karanji = findMysuruAttractionById('mysuru-karanji-lake')!;
    expect(karanji.moodTags).toEqual(['Calm', 'Together', 'Curious']);
    expect(items.get('mysuru-karanji-lake')?.spec.roleSummary).not.toMatch(/boat/i);

    const moods = computeMysuruMoodAvailability();
    expect(moods.counts.Excited).toBe(0);
    expect(moods.hiddenMoods).toContain('Excited');
    expect(moods.counts.Romantic).toBe(1);
    expect(moods.hiddenMoods).toContain('Romantic');
    expect(moods.availableMoods).toEqual(['Calm', 'Together', 'Curious']);
  });
});
