import { reportStatusLabel } from '@/components/report-status-badge';
import { Panel } from '@/components/page-header';
import { formatDate } from '@/lib/format';
import { t, useLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ReportStatus } from '@/types';
import type { ReportCoverage, TerminalResult } from './types';

const statusClasses = {
    approved: 'border-emerald-700 bg-emerald-500 dark:border-emerald-400',
    submitted:
        'border-amber-700 bg-amber-300 dark:border-amber-300 dark:bg-amber-800',
    draft: 'border-blue-600 bg-blue-200 dark:border-blue-300 dark:bg-blue-800',
    returned:
        'border-orange-700 bg-orange-200 dark:border-orange-300 dark:bg-orange-900',
    not_started:
        'border-rose-500 bg-rose-100 dark:border-rose-400 dark:bg-rose-950',
} satisfies Record<ReportStatus | 'not_started', string>;

const statusMarks = {
    approved: '✓',
    submitted: '◷',
    draft: '•',
    returned: '↩',
    not_started: '–',
} satisfies Record<keyof typeof statusClasses, string>;

function coverageLabel(status: ReportStatus | 'not_started') {
    return status === 'not_started'
        ? t('No report')
        : reportStatusLabel(status);
}

export function ReportCoverageGrid({
    rows,
    coverage,
}: {
    rows: TerminalResult[];
    coverage: ReportCoverage;
}) {
    useLocale();
    const { weeks, statuses } = coverage;

    return (
        <Panel
            title={t('Report coverage')}
            description={t(
                'Each square is one reporting week. The count shows saved reports, including drafts.',
            )}
        >
            {rows.length === 0 || weeks.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t('No report coverage for this period.')}
                </p>
            ) : (
                <>
                    <div
                        className="max-h-64 overflow-auto rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none print:max-h-none"
                        role="region"
                        aria-label={t('Report coverage')}
                        tabIndex={0}
                    >
                        <table className="w-max min-w-full border-separate border-spacing-0 text-sm sm:min-w-0">
                            <thead className="sticky top-0 z-20 bg-card">
                                <tr className="text-xs text-muted-foreground">
                                    <th
                                        scope="col"
                                        className="sticky left-0 z-10 bg-card py-1 pr-4 text-left font-medium"
                                    >
                                        {t('Terminal')}
                                    </th>
                                    {weeks.map((week) => (
                                        <th
                                            key={week.id}
                                            scope="col"
                                            className="px-1.5 pb-1 text-center font-medium whitespace-nowrap"
                                            title={week.label}
                                        >
                                            {Number(week.starts_on.slice(8))}
                                            {week.starts_on !== week.ends_on &&
                                                `–${Number(week.ends_on.slice(8))}`}
                                            <span className="sr-only">
                                                {' '}
                                                {week.label}
                                            </span>
                                        </th>
                                    ))}
                                    <th
                                        scope="col"
                                        className="py-1 pl-3 text-center font-medium"
                                    >
                                        {t('Saved')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => {
                                    const saved =
                                        statuses[row.terminal_id] ?? {};
                                    return (
                                        <tr key={row.terminal_id}>
                                            <th
                                                scope="row"
                                                className="sticky left-0 z-10 max-w-38 bg-card py-0.5 pr-4 text-left text-xs leading-tight font-medium sm:max-w-64 sm:text-sm"
                                            >
                                                {row.terminal}
                                            </th>
                                            {weeks.map((week) => {
                                                const status =
                                                    saved[week.id] ??
                                                    'not_started';
                                                const label =
                                                    coverageLabel(status);
                                                return (
                                                    <td
                                                        key={week.id}
                                                        className="px-1.5 py-0.5 text-center"
                                                        title={`${formatDate(week.starts_on)} · ${label}`}
                                                    >
                                                        <span
                                                            className={cn(
                                                                'mx-auto grid size-5 place-items-center rounded-md border text-xs leading-none font-bold text-slate-950 dark:text-slate-50',
                                                                statusClasses[
                                                                    status
                                                                ],
                                                            )}
                                                            aria-hidden="true"
                                                        >
                                                            {
                                                                statusMarks[
                                                                    status
                                                                ]
                                                            }
                                                        </span>
                                                        <span className="sr-only">
                                                            {label}
                                                        </span>
                                                    </td>
                                                );
                                            })}
                                            <td className="py-0.5 pl-3 text-center text-xs tabular-nums">
                                                {Object.keys(saved).length}/
                                                {weeks.length}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        {(
                            Object.keys(
                                statusClasses,
                            ) as (keyof typeof statusClasses)[]
                        ).map((status) => (
                            <li
                                key={status}
                                className="flex items-center gap-1.5"
                            >
                                <span
                                    className={cn(
                                        'grid size-4 place-items-center rounded-sm border text-[10px] leading-none font-bold text-slate-950 dark:text-slate-50',
                                        statusClasses[status],
                                    )}
                                    aria-hidden="true"
                                >
                                    {statusMarks[status]}
                                </span>
                                {coverageLabel(status)}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Panel>
    );
}
