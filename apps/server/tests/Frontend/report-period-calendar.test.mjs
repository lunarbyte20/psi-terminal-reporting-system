import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportPeriodCalendar } from '../../resources/js/lib/report-period-calendar.ts';

await test('a month boundary yields one selectable span per saved reporting week', () => {
    const weeks = [
        { id: 1, starts_on: '2026-09-28', ends_on: '2026-09-30' },
        { id: 2, starts_on: '2026-10-01', ends_on: '2026-10-04' },
        { id: 3, starts_on: '2026-10-05', ends_on: '2026-10-11' },
        { id: 4, starts_on: '2026-10-26', ends_on: '2026-10-31' },
        { id: 5, starts_on: '2026-11-01', ends_on: '2026-11-01' },
    ];
    const { cells, headings } = reportPeriodCalendar('2026-10', weeks);

    assert.equal(headings[0].date.getUTCDay(), 1);
    assert.deepEqual(
        cells
            .filter((cell) => cell.week)
            .map(({ week, days }) => [
                week.id,
                days[0].iso,
                days.at(-1).iso,
                days.length,
            ]),
        [
            [2, '2026-10-01', '2026-10-04', 4],
            [3, '2026-10-05', '2026-10-11', 7],
            [4, '2026-10-26', '2026-10-31', 6],
        ],
    );
    assert.ok(
        cells.some(({ week, days }) => !week && days[0].iso === '2026-10-12'),
    );

    const november = reportPeriodCalendar('2026-11', [weeks[4]]);
    assert.deepEqual(
        november.cells
            .filter((cell) => cell.week)
            .map(({ days }) => days.map(({ iso }) => iso)),
        [['2026-11-01']],
    );
});

await test('the monthly preview has no selectable day or week spans', () => {
    const { cells } = reportPeriodCalendar('2028-02', []);
    assert.equal(
        cells.filter(({ days }) => days[0].iso.startsWith('2028-02')).length,
        29,
    );
    assert.ok(cells.every(({ week, days }) => !week && days.length === 1));
});
