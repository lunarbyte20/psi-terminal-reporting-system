import { t, useLocale } from '@/lib/i18n';
import { Form } from '@inertiajs/react';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fieldAria, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MonthCoverage } from './types';

type PreviewWeek = {
    key: string;
    label: string;
    dueLabel: string;
    days: number;
};

const SHORT_MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];

/** Mirrors ReportingCalendar::weeksInMonth (Monday–Sunday, cut at month end). */
function previewWeeksInMonth(monthValue: string): PreviewWeek[] {
    const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
    if (!match) {
        return [];
    }
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) {
        return [];
    }

    const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 0));
    let start = new Date(Date.UTC(year, monthIndex, 1));
    const weeks: PreviewWeek[] = [];

    while (start <= monthEnd) {
        const dayOfWeek = start.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
        const daysToSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
        const sunday = new Date(start.getTime() + daysToSunday * 86_400_000);
        const end = sunday < monthEnd ? sunday : monthEnd;

        const endDow = end.getUTCDay();
        const daysToNextMonday = endDow === 0 ? 1 : 8 - endDow;
        const due = new Date(end.getTime() + daysToNextMonday * 86_400_000);

        const startDay = start.getUTCDate();
        const endDay = end.getUTCDate();
        const monthShort = SHORT_MONTHS[monthIndex];
        const label =
            startDay === endDay
                ? `${monthShort} ${startDay}, ${year}`
                : `${monthShort} ${startDay}–${endDay}, ${year}`;
        const dueLabel = `${SHORT_MONTHS[due.getUTCMonth()]} ${due.getUTCDate()}`;
        const days = endDay - startDay + 1;

        weeks.push({
            key: `${year}-${monthIndex + 1}-${startDay}`,
            label,
            dueLabel,
            days,
        });

        start = new Date(end.getTime() + 86_400_000);
    }

    return weeks;
}

/**
 * Shows whether this month's and next month's weeks exist (the nightly job
 * normally creates them) and lets the Admin add a missing month or a single
 * custom reporting week manually.
 */
export function MonthCoveragePanel({
    coverage,
    defaultMonth,
}: {
    coverage: MonthCoverage[];
    defaultMonth: string;
}) {
    useLocale();
    const [mode, setMode] = useState<'month' | 'manual'>('month');
    const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
    const previewWeeks = useMemo(
        () => previewWeeksInMonth(selectedMonth),
        [selectedMonth],
    );

    return (
        <section className="space-y-4 rounded-xl border bg-card p-5 sm:p-6">
            <div>
                <h2 className="text-base font-semibold">{t('Weeks set up')}</h2>
                <p className="text-sm text-muted-foreground">
                    {t(
                        'Created automatically every night for this month and next.',
                    )}
                </p>
            </div>
            <ul className="space-y-2">
                {coverage.map((month) => (
                    <li
                        key={month.month}
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
                    >
                        <span className="flex items-center gap-2 text-sm font-medium">
                            {month.weeks > 0 ? (
                                <CheckCircle2
                                    aria-hidden="true"
                                    className="size-4 text-emerald-600"
                                />
                            ) : (
                                <CircleAlert
                                    aria-hidden="true"
                                    className="size-4 text-status-warning-fg"
                                />
                            )}
                            {t(month.label)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {month.weeks > 0
                                ? `${month.weeks} ${month.weeks === 1 ? 'week' : 'weeks'}`
                                : t('Not set up yet')}
                        </span>
                    </li>
                ))}
            </ul>

            <div className="space-y-3 border-t pt-4">
                <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
                    <button
                        type="button"
                        onClick={() => setMode('month')}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${mode === 'month' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Add whole month')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('manual')}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${mode === 'manual' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Add single week')}
                    </button>
                </div>

                {mode === 'month' ? (
                    <>
                        <Form
                            action="/admin/reporting-weeks"
                            method="post"
                            className="flex flex-wrap items-end gap-2"
                            options={{ preserveScroll: true }}
                        >
                            {({ errors, processing }) => (
                                <>
                                    <FormField
                                        id="month"
                                        label={t('Add a month by hand')}
                                        error={errors.month}
                                        className="min-w-44 flex-1"
                                    >
                                        <Input
                                            {...fieldAria('month', {
                                                required: true,
                                                error: errors.month,
                                            })}
                                            name="month"
                                            type="month"
                                            value={selectedMonth}
                                            onChange={(e) =>
                                                setSelectedMonth(e.target.value)
                                            }
                                        />
                                    </FormField>
                                    <Button type="submit" disabled={processing}>
                                        {processing
                                            ? t('Adding…')
                                            : t('Add weeks')}
                                    </Button>
                                </>
                            )}
                        </Form>
                        {previewWeeks.length > 0 && (
                            <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                                <p className="mb-2 font-medium text-foreground">
                                    {t('Preview of weeks to add')} (
                                    {previewWeeks.length})
                                </p>
                                <ul className="space-y-1">
                                    {previewWeeks.map((week) => (
                                        <li
                                            key={week.key}
                                            className="flex items-center justify-between gap-2 text-muted-foreground"
                                        >
                                            <span className="font-medium text-foreground">
                                                {week.label}
                                            </span>
                                            <span className="tabular-nums">
                                                {week.days}d · {t('Due')}{' '}
                                                {week.dueLabel}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground">
                            {t('Adding a month twice changes nothing.')}
                        </p>
                    </>
                ) : (
                    <>
                        <Form
                            action="/admin/reporting-weeks/manual"
                            method="post"
                            className="space-y-3"
                            options={{ preserveScroll: true }}
                            resetOnSuccess
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <FormField
                                            id="starts_on"
                                            label={t('Start date')}
                                            required
                                            error={errors.starts_on}
                                        >
                                            <Input
                                                {...fieldAria('starts_on', {
                                                    required: true,
                                                    error: errors.starts_on,
                                                })}
                                                name="starts_on"
                                                type="date"
                                            />
                                        </FormField>
                                        <FormField
                                            id="ends_on"
                                            label={t('End date')}
                                            required
                                            error={errors.ends_on}
                                        >
                                            <Input
                                                {...fieldAria('ends_on', {
                                                    required: true,
                                                    error: errors.ends_on,
                                                })}
                                                name="ends_on"
                                                type="date"
                                            />
                                        </FormField>
                                    </div>
                                    <div className="flex flex-wrap items-end gap-2">
                                        <FormField
                                            id="due_on"
                                            label={t('Due date')}
                                            hint={t(
                                                'Optional — defaults to the day after the end date.',
                                            )}
                                            error={errors.due_on}
                                            className="min-w-44 flex-1"
                                        >
                                            <Input
                                                {...fieldAria('due_on', {
                                                    error: errors.due_on,
                                                })}
                                                name="due_on"
                                                type="date"
                                            />
                                        </FormField>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing
                                                ? t('Adding…')
                                                : t('Add week')}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </>
                )}
            </div>
        </section>
    );
}
