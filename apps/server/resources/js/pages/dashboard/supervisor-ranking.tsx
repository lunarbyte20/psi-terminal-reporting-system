import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { t, useLocale } from '@/lib/i18n';
import { formatPeso } from '@/lib/format';
import { ChangeText } from './change-text';
import {
    nextTableSort,
    SortableTableHeader,
    type TableSort,
} from './sortable-table-header';
import type { SupervisorResult } from './types';

type Column =
    | 'rank'
    | 'supervisor'
    | 'current'
    | 'previous'
    | 'percent_change'
    | 'reporting_terminals';

const headings: { column: Column; label: string; numeric?: boolean }[] = [
    { column: 'rank', label: '#' },
    { column: 'supervisor', label: 'Supervisor' },
    { column: 'current', label: 'Sales', numeric: true },
    { column: 'previous', label: 'Previous', numeric: true },
    { column: 'percent_change', label: 'Change', numeric: true },
    { column: 'reporting_terminals', label: 'Sites', numeric: true },
];

function compareRows(
    a: SupervisorResult,
    b: SupervisorResult,
    sort: TableSort<Column>,
): number {
    const left = a[sort.column];
    const right = b[sort.column];
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    const difference =
        sort.column === 'supervisor'
            ? String(left).localeCompare(String(right))
            : Number(left) - Number(right);

    return sort.descending ? -difference : difference;
}

export function SupervisorRanking({ rows }: { rows: SupervisorResult[] }) {
    useLocale();
    const inputId = useId();
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<TableSort<Column>>({
        column: 'rank',
        descending: false,
    });
    const visible = rows
        .filter((row) =>
            row.supervisor.toLowerCase().includes(search.trim().toLowerCase()),
        )
        .sort((a, b) => compareRows(a, b, sort) || a.rank - b.rank);

    if (rows.length === 0) {
        return (
            <p className="py-3 text-sm text-muted-foreground">
                {t('No approved reports for this week yet.')}
            </p>
        );
    }

    return (
        <>
            <p className="mb-2 text-xs text-muted-foreground">
                {t(
                    'Changes compare terminals with approved reports in both periods.',
                )}
            </p>
            <div className="mb-3 max-w-xs print:hidden">
                <label htmlFor={inputId} className="sr-only">
                    {t('Search supervisors')}
                </label>
                <Input
                    id={inputId}
                    value={search}
                    maxLength={100}
                    placeholder={t('Search supervisors')}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            {/* Phones: one compact line per supervisor instead of a wide table. */}
            <ol className="divide-y sm:hidden print:hidden">
                {visible.map((row) => (
                    <li
                        key={row.supervisor_id ?? 'none'}
                        className="flex items-center gap-3 py-2.5"
                    >
                        <span
                            aria-hidden="true"
                            className="grid size-7 shrink-0 place-items-center rounded-full bg-[#eeeeff] text-xs font-bold text-primary dark:bg-primary/20"
                        >
                            {row.rank}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                                {row.supervisor}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {row.reporting_terminals}{' '}
                                {t('terminals · prev')}{' '}
                                {formatPeso(row.previous)}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-semibold tabular-nums">
                                {formatPeso(row.current)}
                            </p>
                            <ChangeText
                                className="text-xs"
                                direction={row.direction}
                                variance={null}
                                percent={row.percent_change}
                                show="percent"
                            />
                        </div>
                    </li>
                ))}
            </ol>
            <div className="hidden overflow-x-auto sm:block print:block!">
                <table className="w-full text-xs whitespace-nowrap">
                    <thead className="bg-muted/60 text-muted-foreground">
                        <tr>
                            {headings.map(({ column, label, numeric }) => (
                                <SortableTableHeader
                                    key={column}
                                    label={t(label)}
                                    numeric={numeric}
                                    direction={
                                        sort.column === column
                                            ? sort.descending
                                                ? 'descending'
                                                : 'ascending'
                                            : undefined
                                    }
                                    onSort={() =>
                                        setSort(
                                            nextTableSort(
                                                sort,
                                                column,
                                                numeric ?? false,
                                            ),
                                        )
                                    }
                                />
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map((row) => (
                            <tr
                                key={row.supervisor_id ?? 'none'}
                                className="border-b last:border-0"
                            >
                                <td className="px-2.5 py-2.5 font-bold text-primary">
                                    {row.rank}
                                </td>
                                <td className="px-2.5 py-2.5 font-semibold">
                                    {row.supervisor}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {formatPeso(row.current)}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {formatPeso(row.previous)}
                                </td>
                                <td className="px-2.5 py-2 text-right leading-tight">
                                    <ChangeText
                                        className="block"
                                        direction={row.direction}
                                        variance={row.variance}
                                        percent={null}
                                        show="peso"
                                    />
                                    {row.direction !== 'none' && (
                                        <ChangeText
                                            className="block text-[10px]"
                                            direction={row.direction}
                                            variance={null}
                                            percent={row.percent_change}
                                            show="percent"
                                        />
                                    )}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {row.reporting_terminals}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {visible.length === 0 && (
                <p className="py-3 text-sm text-muted-foreground">
                    {t('No supervisors match this search.')}
                </p>
            )}
        </>
    );
}
