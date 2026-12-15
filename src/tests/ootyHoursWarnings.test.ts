import { describe, expect, it } from 'vitest';
import { OOTY_ATTRACTIONS } from '../data/ootyData';
import {
  OOTY_NEAR_CLOSING_MARGIN_MINUTES,
  evaluateOotyHoursWarning,
  getOotyEntryHoursAssessment,
  getWeekdayFromDateISO,
} from '../utils/ootyHoursWarnings';

const byId = new Map(OOTY_ATTRACTIONS.map(a => [a.id, a]));

describe('Ooty opening-hours soft warning helper (Commit 3)', () => {
  it('enforces exact 30-minute inclusive near-closing boundary, after-closing, and before-opening', () => {
    expect(OOTY_NEAR_CLOSING_MARGIN_MINUTES).toBe(30);

    const roseGarden = byId.get('ooty-rose-garden')!; // 07:00-18:30
    // 31 minutes before closing (17:59 vs 18:30) -> none
    const margin31 = evaluateOotyHoursWarning(roseGarden, '16:59', '17:59', 6);
    expect(margin31.status).toBe('none');
    expect(margin31.notices).toEqual([]);
    expect(margin31.embedsFullHoursText).toBe(false);

    // Exactly 30 minutes before closing (18:00 vs 18:30) -> near-closing amber warning
    const margin30 = evaluateOotyHoursWarning(roseGarden, '17:00', '18:00', 6);
    expect(margin30.status).toBe('near-closing');
    expect(margin30.embedsFullHoursText).toBe(true);
    expect(margin30.notices).toEqual([
      {
        code: 'near-closing',
        severity: 'warning',
        text: 'May be closed or near closing. Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally',
      },
    ]);

    // After closing (18:45 vs 18:30) -> after-closing amber warning
    const afterClose = evaluateOotyHoursWarning(roseGarden, '17:30', '18:45', 6);
    expect(afterClose.status).toBe('after-closing');
    expect(afterClose.embedsFullHoursText).toBe(true);
    expect(afterClose.notices[0].severity).toBe('warning');
    expect(afterClose.notices[0].text).toBe(
      'May be closed or near closing. Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally'
    );

    // 30-minute boundary on Doddabetta (08:00-17:00): 16:29 has no closing warning; 16:30 warns
    const doddabetta = byId.get('ooty-doddabetta')!;
    const dod1629 = evaluateOotyHoursWarning(doddabetta, '15:00', '16:29', 6);
    expect(dod1629.status).toBe('check-locally');
    expect(dod1629.notices.some(n => n.severity === 'warning')).toBe(false);

    const dod1630 = evaluateOotyHoursWarning(doddabetta, '15:00', '16:30', 6);
    expect(dod1630.status).toBe('near-closing');
    expect(dod1630.notices[0]).toMatchObject({ code: 'near-closing', severity: 'warning' });

    // Before opening on Botanical Garden (08:00-18:30)
    const botanical = byId.get('ooty-botanical')!;
    const earlyBotanical = evaluateOotyHoursWarning(botanical, '07:30', '09:30', 6);
    expect(earlyBotanical.status).toBe('before-opening');
    expect(earlyBotanical.embedsFullHoursText).toBe(true);
    expect(earlyBotanical.notices).toEqual([
      {
        code: 'before-opening',
        severity: 'warning',
        text: 'May not be open yet. Usually 8:00 am to 6:30 pm, seen Dec 2026, check locally',
      },
    ]);

    const normalBotanical = evaluateOotyHoursWarning(botanical, '08:15', '10:15', 0);
    expect(normalBotanical).toEqual({
      status: 'none',
      notices: [],
      embedsFullHoursText: false,
    });
  });

  it("applies Mon-Sat vs Sunday split hours deterministically from entry date for St. Stephen's Church", () => {
    const church = byId.get('ooty-st-stephens-church')!;

    expect(getWeekdayFromDateISO('2026-12-12')).toBe(6); // Saturday
    expect(getWeekdayFromDateISO('2026-12-13')).toBe(0); // Sunday

    // Saturday 3:00-3:30 pm fits Mon-Sat (9:30 am - 5:30 pm) -> none
    const satAfternoon = getOotyEntryHoursAssessment(
      church,
      '2026-12-12T15:00',
      '2026-12-12T15:30'
    );
    expect(satAfternoon).toEqual({
      status: 'none',
      notices: [],
      embedsFullHoursText: false,
    });

    // Sunday 10:00-10:30 am safely inside Sunday hours (9:00 am - 2:30 pm) -> none
    const sunMorning = getOotyEntryHoursAssessment(
      church,
      '2026-12-13T10:00',
      '2026-12-13T10:30'
    );
    expect(sunMorning).toEqual({
      status: 'none',
      notices: [],
      embedsFullHoursText: false,
    });

    // Sunday 1:29-1:59 pm (31m before 2:30 pm close) -> none; 1:30-2:00 pm (30m before close) -> sunday-split
    const sun1359 = getOotyEntryHoursAssessment(
      church,
      '2026-12-13T13:29',
      '2026-12-13T13:59'
    );
    expect(sun1359.status).toBe('none');

    const sun1400 = getOotyEntryHoursAssessment(
      church,
      '2026-12-13T13:30',
      '2026-12-13T14:00'
    );
    expect(sun1400.status).toBe('sunday-split');
    expect(sun1400.embedsFullHoursText).toBe(true);
    expect(sun1400.notices).toEqual([
      {
        code: 'sunday-split',
        severity: 'warning',
        text: 'Sunday hours end earlier. May be closed or near closing. Usually Mon-Sat 9:30 am to 5:30 pm, Sun 9:00 am to 2:30 pm, seen Dec 2026, check locally',
      },
    ]);

    // Sunday 3:00-3:30 pm -> past 2:30 pm Sunday close -> sunday-split
    const sunAfternoon = getOotyEntryHoursAssessment(
      church,
      '2026-12-13T15:00',
      '2026-12-13T15:30'
    );
    expect(sunAfternoon.status).toBe('sunday-split');
    expect(sunAfternoon.notices[0].severity).toBe('warning');

    // Sunday 8:30-9:00 am -> before 9:00 am Sunday open -> before-opening
    const sunEarly = getOotyEntryHoursAssessment(
      church,
      '2026-12-13T08:30',
      '2026-12-13T09:00'
    );
    expect(sunEarly.status).toBe('before-opening');
    expect(sunEarly.notices[0].severity).toBe('warning');
  });

  it('assigns info vs warning severities for check-locally, Needle Rock arrive-before, and Avalanche access', () => {
    // Doddabetta inside 08:00-17:00 -> check-locally info ONLY (never amber warning, no 24-hour leak)
    const doddabetta = byId.get('ooty-doddabetta')!;
    const dodNormal = evaluateOotyHoursWarning(doddabetta, '11:00', '12:30', 0);
    expect(dodNormal.status).toBe('check-locally');
    expect(dodNormal.embedsFullHoursText).toBe(true);
    expect(dodNormal.notices).toEqual([
      {
        code: 'check-locally',
        severity: 'info',
        text: 'Hours not confirmed: Google lists 8:00 am to 5:00 pm, while travel blogs say 7:00 am to 6:00 pm (seen Dec 2026, check locally)',
      },
    ]);
    expect(dodNormal.notices[0].text).not.toMatch(/\b0\d:\d{2}\b|(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b/);

    // Needle Rock before 5:00 pm -> muted info only; at 5:00 pm -> amber warning
    const needleRock = byId.get('ooty-needle-rock')!;
    const nrMorning = evaluateOotyHoursWarning(needleRock, '10:00', '10:45', 6);
    expect(nrMorning.status).toBe('arrive-before');
    expect(nrMorning.embedsFullHoursText).toBe(false);
    expect(nrMorning.notices).toEqual([
      {
        code: 'arrive-before',
        severity: 'info',
        text: 'Arrive before 5:00 pm (seen Dec 2026, check locally)',
      },
    ]);

    const nrLate = evaluateOotyHoursWarning(needleRock, '17:00', '17:45', 6);
    expect(nrLate.status).toBe('arrive-before');
    expect(nrLate.embedsFullHoursText).toBe(true);
    expect(nrLate.notices).toEqual([
      {
        code: 'arrive-before',
        severity: 'warning',
        text: 'Arrive before 5:00 pm (seen Dec 2026, check locally)',
      },
      {
        code: 'after-closing',
        severity: 'warning',
        text: 'May be closed or near closing. Usually 7:00 am to 5:00 pm, seen Dec 2026, check locally',
      },
    ]);

    // Avalanche Lake -> access-unconfirmed (warning) + check-locally (info)
    const avalanche = byId.get('ooty-avalanche')!;
    const avDay = evaluateOotyHoursWarning(avalanche, '10:00', '15:15', 6);
    expect(avDay.status).toBe('access-unconfirmed');
    expect(avDay.embedsFullHoursText).toBe(true);
    expect(avDay.notices).toEqual([
      {
        code: 'access-unconfirmed',
        severity: 'warning',
        text: 'Check access rules before you go',
      },
      {
        code: 'check-locally',
        severity: 'info',
        text: 'Hours not confirmed: Eco Tourism office lists 9:30 am to 5:00 pm, about 2 km from the lake (seen Dec 2026, check locally)',
      },
    ]);
  });
});
