import { t, useLocale } from '@/lib/i18n';
import { useMemo, useState } from 'react';
import {
    ReportStatusBadge,
    reportStatusLabel,
} from '@/components/report-status-badge';
import { SearchableSelect } from '@/components/searchable-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatPeso } from '@/lib/format';
import type { ReportStatus } from '@/types';
import { ChangeText } from './change-text';
import {
    nextTableSort,
    SortableTableHeader,
    type TableSort,
} from './sortable-table-header';
import type { ReportCoverage, TerminalResult } from './types';

type Column =
    | 'rank'
    | 'terminal'
    | 'supervisor'
    | 'current'
    | 'previous'
    | 'variance'
    | 'percent_change';

const sortOptions = [
    { value: 'sequence', label: 'Supervisor sequence', sort: null },
    {
        value: 'highest',
        label: 'Highest sales',
        sort: { column: 'current', descending: true },
    },
    {
        value: 'lowest',
        label: 'Lowest sales',
        sort: { column: 'current', descending: false },
    },
    {
        value: 'name',
        label: 'Terminal A–Z',
        sort: { column: 'terminal', descending: false },
    },
] satisfies { value: string; label: string; sort: TableSort<Column> | null }[];

const reportStatuses = [
    'approved',
    'submitted',
    'draft',
    'returned',
    'not_started',
] as const satisfies readonly (ReportStatus | 'not_started')[];

const headings: { column: Column; label: string; numeric?: boolean }[] = [
    { column: 'rank', label: 'Rank' },
    { column: 'terminal', label: 'Terminal' },
    { column: 'supervisor', label: 'Supervisor' },
    { column: 'current', label: 'Current sales', numeric: true },
    { column: 'previous', label: 'Previous sales', numeric: true },
    { column: 'variance', label: 'Variance', numeric: true },
    { column: 'percent_change', label: '% change', numeric: true },
];

const ALL = 'all';

function compareColumn(
    a: TerminalResult,
    b: TerminalResult,
    sort: TableSort<Column>,
): number {
    const left = a[sort.column];
    const right = b[sort.column];
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;

    const difference =
        sort.column === 'terminal' || sort.column === 'supervisor'
            ? String(left).localeCompare(String(right))
            : Number(left) - Number(right);

    return sort.descending ? -difference : difference;
}

/**
 * Every terminal for the week. The list is one row per terminal (a few dozen),
 * so sorting and filtering happen in the browser without another request.
 */
export function TerminalBreakdown({
    rows,
    coverage,
}: {
    rows: TerminalResult[];
    coverage?: ReportCoverage;
}) {
    useLocale();
    const [sort, setSort] = useState<TableSort<Column> | null>(null);
    const [supervisor, setSupervisor] = useState(ALL);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState(ALL);

    const supervisors = useMemo(
        () => [
            ...new Map(
                rows.map((row) => [String(row.supervisor_id), row.supervisor]),
            ),
        ],
        [rows],
    );

    const selectedSort =
        sortOptions.find(
            (option) =>
                option.sort?.column === sort?.column &&
                option.sort?.descending === sort?.descending,
        )?.value ?? 'column';

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return rows
            .filter(
                (row) =>
                    (supervisor === ALL ||
                        String(row.supervisor_id) === supervisor) &&
                    (term === '' ||
                        row.terminal.toLowerCase().includes(term)) &&
                    (status === ALL ||
                        (coverage
                            ? coverage.weeks.some(
                                  (week) =>
                                      (coverage.statuses[row.terminal_id]?.[
                                          week.id
                                      ] ?? 'not_started') === status,
                              )
                            : (row.status ?? 'not_started') === status)),
            )
            .sort(
                (a, b) =>
                    (sort ? compareColumn(a, b, sort) : 0) ||
                    (a.supervisor_id ?? Infinity) -
                        (b.supervisor_id ?? Infinity) ||
                    a.terminal_id - b.terminal_id,
            );
    }, [rows, sort, supervisor, search, status, coverage]);

    function reportSummary(row: TerminalResult) {
        if (!coverage) return <ReportStatusBadge status={row.status} />;
        const statuses = Object.values(
            coverage.statuses[row.terminal_id] ?? {},
        );
        if (statuses.length === 0) return <ReportStatusBadge status={null} />;

        return t(':approved of :weeks approved', {
            approved: statuses.filter((value) => value === 'approved').length,
            weeks: coverage.weeks.length,
        });
    }

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-end sm:gap-3 print:hidden">
                <div className="w-full space-y-1.5 sm:max-w-xs sm:flex-1">
                    <Label htmlFor="breakdown-search" className="text-xs">
                        {t('Search terminal')}
                    </Label>
                    <Input
                        id="breakdown-search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        maxLength={100}
                    />
                </div>
                {(supervisors.length > 1 || supervisor !== ALL) && (
                    <div className="w-full space-y-1.5 sm:w-48">
                        <Label
                            htmlFor="breakdown-supervisor"
                            className="text-xs"
                        >
                            {t('Supervisor')}
                        </Label>
                        <SearchableSelect
                            id="breakdown-supervisor"
                            value={supervisor}
                            onChange={setSupervisor}
                            options={[
                                { value: ALL, label: t('All supervisors') },
                                ...supervisors.map(([id, name]) => ({
                                    value: id,
                                    label: name ?? t('Unassigned'),
                                })),
                            ]}
                            searchPlaceholder="Search supervisors"
                        />
                    </div>
                )}
                <div className="w-full space-y-1.5 sm:w-48">
                    <Label htmlFor="breakdown-status" className="text-xs">
                        {coverage
                            ? t('Report status by week')
                            : t('Report status')}
                    </Label>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger id="breakdown-status" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>
                                {t('All statuses')}
                            </SelectItem>
                            {reportStatuses.map((value) => (
                                <SelectItem key={value} value={value}>
                                    {value === 'not_started'
                                        ? t('No report')
                                        : reportStatusLabel(value)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="w-full space-y-1.5 sm:w-48">
                    <Label htmlFor="breakdown-sort" className="text-xs">
                        {t('Sort by')}
                    </Label>
                    <Select
                        value={selectedSort}
                        onValueChange={(value) =>
                            setSort(
                                sortOptions.find(
                                    (option) => option.value === value,
                                )?.sort ?? null,
                            )
                        }
                    >
                        <SelectTrigger id="breakdown-sort" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {selectedSort === 'column' && (
                                <SelectItem value="column" disabled>
                                    {t('Column sort')}
                                </SelectItem>
                            )}
                            {sortOptions.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                >
                                    {t(option.label)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                {(search !== '' || supervisor !== ALL || status !== ALL) && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                            setSearch('');
                            setSupervisor(ALL);
                            setStatus(ALL);
                        }}
                    >
                        {t('Clear filters')}
                    </Button>
                )}
            </div>

            {/* Phones: one card per terminal instead of an eight-column table. */}
            <ul className="space-y-2 sm:hidden print:hidden">
                {visible.map((row) => (
                    <li key={row.terminal_id} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">
                                    {row.rank !== null && (
                                        <span className="mr-1.5 text-primary">
                                            #{row.rank}
                                        </span>
                                    )}
                                    {row.terminal}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {row.supervisor ?? t('Unassigned')}
                                </p>
                            </div>
                            <span className="shrink-0 text-xs">
                                {reportSummary(row)}
                            </span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-2 text-xs">
                            <div>
                                <p className="text-sm font-semibold tabular-nums">
                                    {formatPeso(row.current)}
                                </p>
                                <p className="text-muted-foreground">
                                    {t('prev')}
                                    {formatPeso(row.previous)}
                                </p>
                            </div>
                            {row.counted && (
                                <ChangeText
                                    direction={row.direction}
                                    variance={row.variance}
                                    percent={row.percent_change}
                                />
                            )}
                        </div>
                    </li>
                ))}
            </ul>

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
                                        sort?.column === column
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
                            <th
                                scope="col"
                                className="px-2.5 py-2.5 text-left text-xs font-semibold"
                            >
                                {t('Report')}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map((row) => (
                            <tr
                                key={row.terminal_id}
                                className="border-b last:border-0"
                            >
                                <td className="px-2.5 py-2.5 font-bold text-primary">
                                    {row.rank ?? '—'}
                                </td>
                                <td className="px-2.5 py-2.5 font-semibold">
                                    {row.terminal}
                                </td>
                                <td className="px-2.5 py-2.5">
                                    {row.supervisor ?? t('Unassigned')}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {formatPeso(row.current)}
                                </td>
                                <td className="px-2.5 py-2.5 text-right tabular-nums">
                                    {formatPeso(row.previous)}
                                </td>
                                <td className="px-2.5 py-2.5 text-right">
                                    {row.counted ? (
                                        <ChangeText
                                            direction={row.direction}
                                            variance={row.variance}
                                            percent={null}
                                            show="peso"
                                        />
                                    ) : (
                                        '—'
                                    )}
                                </td>
                                <td className="px-2.5 py-2.5 text-right">
                                    {row.counted ? (
                                        <ChangeText
                                            direction={row.direction}
                                            variance={null}
                                            percent={row.percent_change}
                                            show="percent"
                                        />
                                    ) : (
                                        '—'
                                    )}
                                </td>
                                <td className="px-2.5 py-2.5">
                                    {reportSummary(row)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {visible.length === 0 && (
                <p className="py-4 text-sm text-muted-foreground">
                    {t('No terminals match these filters.')}
                </p>
            )}
        </div>
    );
}
