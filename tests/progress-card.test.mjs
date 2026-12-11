import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildMonthlyTestRows,
  buildQuarterlyAssessmentRows,
  buildWeeklyJobRows,
  computeRowTotal,
} from '../src/private/teacher/batch/view-batch/tabs/progress-cards/progressCardHelpers.js';

test('buildWeeklyJobRows assigns sequential Week 1, Week 2, Week 3 across months & formats practicals cleanly', () => {
  const diaryEntries = [
    { date: '2026-08-03', practicalNumbers: ['1'], practicalWork: 'Verify Ohm law' },
    { date: '2026-08-05', practicalNumbers: ['2'], practicalWork: 'Kirchhoff law' },
    { date: '2026-08-12', practicalNumbers: ['p3'], practicalWork: 'Soldering practice' },
    { date: '2026-08-14', practicalNumbers: [], practicalWork: 'Holiday' },
    { date: '2026-09-02', practicalNumbers: ['10', '4'], practicalWork: 'Wiring board' },
  ];

  const rows = buildWeeklyJobRows({
    diaryEntries,
    savedWeeklyRows: [
      { monthYear: 'AUG 2026', weekNo: 'Week 1', grade: 'A', remark: 'Good' },
    ],
    weeklyCustomized: false,
    sessionStartDate: '2026-08-01',
    sessionEndDate: '2027-07-31',
    minRows: 52,
  });

  assert.equal(rows.length, 52);
  assert.equal(rows[0].monthYear, 'AUG 2026');
  assert.equal(rows[0].weekNo, 'Week 1');
  assert.equal(rows[0].jobExercise, 'P1: Verify Ohm law; P2: Kirchhoff law');
  assert.equal(rows[0].grade, 'A');
  assert.equal(rows[0].remark, 'Good');
  assert.equal(rows[1].weekNo, 'Week 2');
  assert.equal(rows[1].jobExercise, 'P3: Soldering practice');
  assert.equal(rows[2].monthYear, 'SEP 2026');
  assert.equal(rows[2].weekNo, 'Week 3');
  assert.equal(rows[2].jobExercise, 'P4, P10: Wiring board');
  assert.equal(rows[51].jobExercise, '');
});

test('buildWeeklyJobRows respects savedWeeklyRows when weeklyCustomized is true', () => {
  const rows = buildWeeklyJobRows({
    diaryEntries: [{ date: '2026-08-03', practicalNumbers: ['1'], practicalWork: 'Old' }],
    savedWeeklyRows: [{ monthYear: 'CUSTOM', weekNo: 'Week 1', jobExercise: 'Manual Row', grade: 'B' }],
    weeklyCustomized: true,
    minRows: 20,
  });

  assert.equal(rows[0].monthYear, 'CUSTOM');
  assert.equal(rows[0].jobExercise, 'Manual Row');
  assert.equal(rows[0].grade, 'B');
});

test('buildMonthlyTestRows builds 12 rows out of 550 with legacy fallback', () => {
  const sessionMonths = [
    'August 2026', 'September 2026', 'October 2026', 'November 2026',
    'December 2026', 'January 2027', 'February 2027', 'March 2027',
    'April 2027', 'May 2027', 'June 2027', 'July 2027',
  ];

  const rows = buildMonthlyTestRows({
    sessionMonths,
    savedMonthlyTests: [
      { srNo: 1, monthKey: 'August 2026', pr: 250, tt: 80, es: 40, wcal: 42, engDrg: 38, remark: 'Good' },
    ],
    legacyMarks: {
      'September 2026': { practical: 240, theory: 75 },
    },
  });

  assert.equal(rows.length, 12);
  assert.equal(rows[0].monthLabel, 'AUGUST');
  assert.equal(rows[0].total, 450);
  assert.equal(rows[0].remark, 'Good');
  assert.equal(rows[1].monthLabel, 'SEPTEMBER');
  assert.equal(rows[1].pr, 240);
  assert.equal(rows[1].tt, 75);
  assert.equal(rows[1].total, 315);
  assert.equal(rows[11].monthLabel, 'JULY');
  assert.equal(computeRowTotal(['', null, undefined]), '');
});

test('buildQuarterlyAssessmentRows aggregates 3-month attendance quarters and sessional totals (150)', () => {
  const sessionMonths = [
    'August 2026', 'September 2026', 'October 2026',
    'November 2026', 'December 2026', 'January 2027',
    'February 2027', 'March 2027', 'April 2027',
    'May 2027', 'June 2027', 'July 2027',
  ];

  const attendanceMap = {
    'Aug 2026': { possibleDays: 20, presentDays: 18 },
    'Sep 2026': { possibleDays: 22, presentDays: 20 },
    'Oct 2026': { possibleDays: 18, presentDays: 16 },
    'Nov 2026': { possibleDays: 20, presentDays: 10 },
  };

  const quarters = buildQuarterlyAssessmentRows({
    sessionMonths,
    attendanceMap,
    savedQuarterly: [
      { prt: 85, tt: 16, wcal: 8, engDrg: 17, remark: 'Regular' },
    ],
    sessionStartDate: '2026-08-18',
    sessionEndDate: '2027-07-15',
  });

  assert.equal(quarters.length, 4);
  assert.equal(quarters[0].quarter, 'Q 1');
  assert.equal(quarters[0].quarterPeriod, '(18 Aug 26 - 31 Oct 26)');
  assert.equal(quarters[0].possibleDays, 60);
  assert.equal(quarters[0].presentDays, 54);
  assert.equal(quarters[0].percentage, '90.0%');
  assert.equal(quarters[0].total, 126);
  assert.equal(quarters[0].remark, 'Regular');

  assert.equal(quarters[1].quarter, 'Q 2');
  assert.equal(quarters[1].quarterPeriod, '(01 Nov 26 - 31 Jan 27)');
  assert.equal(quarters[1].possibleDays, 20);
  assert.equal(quarters[1].presentDays, 10);
  assert.equal(quarters[1].percentage, '50.0%');

  assert.equal(quarters[2].quarterPeriod, '(01 Feb 27 - 30 Apr 27)');
  assert.equal(quarters[3].quarterPeriod, '(01 May 27 - 15 Jul 27)');
});
