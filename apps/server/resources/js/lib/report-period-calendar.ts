import type { ReportingWeek } from '@/types';

export function monthOffset(month: string, offset: number): string {
    const [year, number] = month.split('-').map(Number);
    return new Date(Date.UTC(year, number - 1 + offset, 1))
        .toISOString()
        .slice(0, 7);
}

function calendarRows(month: string) {
    const first = new Date(`${month}-01T00:00:00Z`);
    const last = new Date(`${monthOffset(month, 1)}-01T00:00:00Z`);
    const leading = (first.getUTCDay() + 6) % 7;
    const size = Math.ceil(
        (leading +
            Math.round((last.getTime() - first.getTime()) / 86_400_000)) /
            7,
    );
    return Array.from({ length: size }, (_, row) =>
        Array.from({ length: 7 }, (_, column) => {
            const date = new Date(first);
            date.setUTCDate(row * 7 + column - leading + 1);
            return { date, iso: date.toISOString().slice(0, 10) };
        }),
    );
}

function calendarCells(
    row: ReturnType<typeof calendarRows>[number],
    weeks: ReportingWeek[],
) {
    const cells = [];
    for (let column = 0; column < row.length;) {
        const day = row[column];
        const week = weeks.find(
            (option) =>
                option.starts_on <= day.iso && day.iso <= option.ends_on,
        );
        const days = week
            ? row.slice(column).filter((part) => part.iso <= week.ends_on)
            : [day];
        cells.push({ week, days });
        column += days.length;
    }
    return cells;
}

export function reportPeriodCalendar(month: string, weeks: ReportingWeek[]) {
    const rows = calendarRows(month);
    const monthWeeks = weeks.filter((week) => week.starts_on.startsWith(month));
    return {
        headings: rows[0],
        cells: rows.flatMap((row) => calendarCells(row, monthWeeks)),
    };
}
