import { router } from '@inertiajs/react';
import {
    CalendarDays,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { formatDays } from '@/lib/format';
import { t, useLocale } from '@/lib/i18n';
import {
    monthOffset,
    reportPeriodCalendar,
} from '@/lib/report-period-calendar';
import { cn } from '@/lib/utils';
import type { Option, ReportingWeek } from '@/types';

type Period = 'week' | 'month';
type Selection =
    | { kind: 'week'; week: ReportingWeek }
    | { kind: 'month'; month: string };

type PickerProps = {
    selection: Selection;
    weeks?: ReportingWeek[];
    months?: Option[];
    today?: string;
    preserveState?: boolean;
} & (
    | {
          action: string;
          query?: Record<string, string | number>;
          onWeekSelect?: never;
      }
    | {
          action?: never;
          query?: never;
          onWeekSelect: (week: ReportingWeek) => void;
      }
);

export function ReportPeriodPicker({
    selection,
    weeks,
    months,
    today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Manila',
    }).format(new Date()),
    preserveState = false,
    action,
    query,
    onWeekSelect,
}: PickerProps) {
    const locale = useLocale();
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<Period>(selection.kind);
    const activeMonth =
        selection.kind === 'week'
            ? selection.week.starts_on.slice(0, 7)
            : selection.month;
    const [cursor, setCursor] = useState(activeMonth);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const availableMonths = [
        ...new Set(
            months?.map((month) => month.value) ??
                weeks?.map((week) => week.starts_on.slice(0, 7)) ??
                [],
        ),
    ].sort();
    const previousMonth = availableMonths
        .filter((month) => month < cursor)
        .at(-1);
    const nextMonth = availableMonths.find((month) => month > cursor);
    const cursorYear = Number(cursor.slice(0, 4));
    const availableYears = [
        ...new Set(availableMonths.map((month) => Number(month.slice(0, 4)))),
    ].sort((a, b) => a - b);
    const previousYear = availableYears
        .filter((year) => year < cursorYear)
        .at(-1);
    const nextYear = availableYears.find((year) => year > cursorYear);
    const shortMonthFormat = new Intl.DateTimeFormat(locale, {
        month: 'short',
        timeZone: 'UTC',
    });
    const calendar = reportPeriodCalendar(
        cursor,
        mode === 'week' ? (weeks ?? []) : [],
    );
    const monthFormat = new Intl.DateTimeFormat(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
    const monthLabel = (month: string) =>
        monthFormat.format(new Date(`${month}-01T00:00:00Z`));
    const weekday = new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        timeZone: 'UTC',
    });
    const dateFormat = new Intl.DateTimeFormat(locale, {
        dateStyle: 'full',
        timeZone: 'UTC',
    });
    const currentMonth = today.slice(0, 7);
    const latestWeek = weeks?.[0];
    const previousWeek = weeks?.[1];

    function select(next: Selection) {
        if (next.kind === 'week' && onWeekSelect) {
            onWeekSelect(next.week);
            setOpen(false);
            return;
        }
        if (!action) return;
        setFailed(false);
        router.get(
            action,
            {
                ...query,
                ...(weeks && months ? { period: next.kind } : {}),
                ...(next.kind === 'week'
                    ? { week: next.week.id }
                    : { month: next.month }),
            },
            {
                preserveScroll: true,
                preserveState,
                onStart: () => setLoading(true),
                onSuccess: () => setOpen(false),
                onError: () => setFailed(true),
                onHttpException: () => {
                    setFailed(true);
                    return false;
                },
                onNetworkError: () => {
                    setFailed(true);
                    return false;
                },
                onFinish: () => setLoading(false),
            },
        );
    }

    const shortcuts: { label: string; target: Selection | undefined }[] = [];
    if (weeks) {
        shortcuts.push(
            {
                label: t('Latest reporting week'),
                target: latestWeek && { kind: 'week', week: latestWeek },
            },
            {
                label: t('Previous reporting week'),
                target: previousWeek && { kind: 'week', week: previousWeek },
            },
        );
    }
    if (months) {
        const lastCalendarMonth = monthOffset(currentMonth, -1);
        shortcuts.push(
            {
                label: t('This month'),
                target: availableMonths.includes(currentMonth)
                    ? { kind: 'month', month: currentMonth }
                    : undefined,
            },
            {
                label: t('Last month'),
                target: availableMonths.includes(lastCalendarMonth)
                    ? { kind: 'month', month: lastCalendarMonth }
                    : undefined,
            },
        );
    }

    function isSelected(target: Selection | undefined) {
        return target?.kind === 'week'
            ? selection.kind === 'week' && selection.week.id === target.week.id
            : selection.kind === 'month' && target?.month === selection.month;
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    setMode(selection.kind);
                    setCursor(activeMonth);
                    setFailed(false);
                }
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    className="h-9 w-full max-w-full justify-between px-2.5 text-xs sm:w-auto sm:px-3 sm:text-sm"
                    disabled={availableMonths.length === 0}
                >
                    <CalendarDays aria-hidden="true" />
                    <span className="truncate">
                        {selection.kind === 'week'
                            ? selection.week.label
                            : monthLabel(selection.month)}
                    </span>
                    <ChevronDown aria-hidden="true" />
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto bg-popover p-0 text-popover-foreground sm:max-w-2xl">
                <div className="border-b px-4 py-3.5">
                    <DialogTitle>{t('Reporting period')}</DialogTitle>
                    <DialogDescription className="sr-only">
                        {mode === 'week'
                            ? t('Choose a complete reporting week.')
                            : t('Choose a calendar month.')}
                    </DialogDescription>
                </div>
                <div
                    className="grid sm:grid-cols-[12rem_minmax(0,1fr)]"
                    aria-busy={loading}
                >
                    <div className="grid grid-cols-2 content-start gap-1 border-b p-2 sm:grid-cols-1 sm:border-r sm:border-b-0 sm:p-3">
                        {shortcuts.map(({ label, target }) => (
                            <Button
                                key={label}
                                type="button"
                                variant="ghost"
                                className="h-auto min-h-9 justify-start px-2 text-left text-xs whitespace-normal aria-pressed:bg-amber-100 aria-pressed:text-amber-950 sm:px-3 sm:text-sm dark:aria-pressed:bg-amber-900/50 dark:aria-pressed:text-amber-100"
                                disabled={!target || loading}
                                aria-pressed={isSelected(target)}
                                onClick={() => target && select(target)}
                            >
                                {label}
                            </Button>
                        ))}
                    </div>
                    <div className="space-y-3 p-3 sm:p-4">
                        {weeks && months && (
                            <div className="flex gap-1 rounded-xl bg-muted p-1">
                                {(['week', 'month'] as const).map((option) => (
                                    <Button
                                        key={option}
                                        type="button"
                                        size="sm"
                                        variant={
                                            option === mode
                                                ? 'secondary'
                                                : 'ghost'
                                        }
                                        className={cn(
                                            'flex-1',
                                            option === mode &&
                                                'bg-background shadow-xs',
                                        )}
                                        aria-pressed={option === mode}
                                        onClick={() => setMode(option)}
                                    >
                                        {option === 'week'
                                            ? t('Week')
                                            : t('Month')}
                                    </Button>
                                ))}
                            </div>
                        )}
                        {mode === 'month' ? (
                            <>
                                <div className="flex items-center justify-between">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={t('Previous year')}
                                        disabled={previousYear === undefined}
                                        onClick={() =>
                                            previousYear !== undefined &&
                                            setCursor(
                                                `${previousYear}-${cursor.slice(5, 7)}`,
                                            )
                                        }
                                    >
                                        <ChevronLeft aria-hidden="true" />
                                    </Button>
                                    <p
                                        className="text-sm font-semibold tabular-nums"
                                        aria-live="polite"
                                    >
                                        {cursorYear}
                                    </p>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={t('Next year')}
                                        disabled={nextYear === undefined}
                                        onClick={() =>
                                            nextYear !== undefined &&
                                            setCursor(
                                                `${nextYear}-${cursor.slice(5, 7)}`,
                                            )
                                        }
                                    >
                                        <ChevronRight aria-hidden="true" />
                                    </Button>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    {Array.from(
                                        { length: 12 },
                                        (_, index) => index + 1,
                                    ).map((monthNumber) => {
                                        const ym = `${cursorYear}-${String(monthNumber).padStart(2, '0')}`;
                                        const available =
                                            availableMonths.includes(ym);
                                        const selected = isSelected({
                                            kind: 'month',
                                            month: ym,
                                        });
                                        const label = shortMonthFormat.format(
                                            new Date(`${ym}-01T00:00:00Z`),
                                        );

                                        return (
                                            <button
                                                key={ym}
                                                type="button"
                                                disabled={!available || loading}
                                                aria-label={monthLabel(ym)}
                                                aria-pressed={selected}
                                                onClick={() =>
                                                    select({
                                                        kind: 'month',
                                                        month: ym,
                                                    })
                                                }
                                                className={cn(
                                                    'h-11 rounded-lg border text-sm font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                                    selected
                                                        ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                                                        : available
                                                          ? 'border-border bg-primary/5 text-foreground hover:border-primary/40 hover:bg-primary/15'
                                                          : 'cursor-not-allowed border-transparent text-muted-foreground opacity-40',
                                                )}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {t(
                                        'Monthly totals include reporting weeks that have started.',
                                    )}
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-between">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={t('Previous month')}
                                        disabled={!previousMonth}
                                        onClick={() =>
                                            previousMonth &&
                                            setCursor(previousMonth)
                                        }
                                    >
                                        <ChevronLeft aria-hidden="true" />
                                    </Button>
                                    <p
                                        className="text-sm font-semibold capitalize"
                                        aria-live="polite"
                                    >
                                        {monthLabel(cursor)}
                                    </p>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={t('Next month')}
                                        disabled={!nextMonth}
                                        onClick={() =>
                                            nextMonth && setCursor(nextMonth)
                                        }
                                    >
                                        <ChevronRight aria-hidden="true" />
                                    </Button>
                                </div>
                                <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
                                    {calendar.headings.map(({ date, iso }) => (
                                        <span
                                            key={iso}
                                            className="pb-1 text-muted-foreground"
                                        >
                                            {weekday.format(date)}
                                        </span>
                                    ))}
                                    {calendar.cells.map(({ week, days }) => {
                                        const first = days[0];
                                        if (week) {
                                            const selected = isSelected({
                                                kind: 'week',
                                                week,
                                            });
                                            return (
                                                <button
                                                    key={first.iso}
                                                    type="button"
                                                    style={{
                                                        gridColumn: `span ${days.length}`,
                                                        gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
                                                    }}
                                                    className={cn(
                                                        'grid min-h-11 items-center rounded-lg bg-primary/10 tabular-nums hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                                        selected &&
                                                            'bg-primary text-primary-foreground hover:bg-primary/90',
                                                    )}
                                                    aria-label={`${week.label} · ${formatDays(week.days)}`}
                                                    aria-pressed={selected}
                                                    disabled={loading}
                                                    onClick={() =>
                                                        select({
                                                            kind: 'week',
                                                            week,
                                                        })
                                                    }
                                                >
                                                    {days.map(
                                                        ({ date, iso }) => (
                                                            <span
                                                                key={iso}
                                                                aria-hidden="true"
                                                            >
                                                                {date.getUTCDate()}
                                                            </span>
                                                        ),
                                                    )}
                                                </button>
                                            );
                                        }
                                        return (
                                            <span
                                                key={first.iso}
                                                className="grid min-h-11 place-items-center rounded-lg text-muted-foreground tabular-nums"
                                                aria-label={dateFormat.format(
                                                    first.date,
                                                )}
                                                aria-current={
                                                    first.iso === today
                                                        ? 'date'
                                                        : undefined
                                                }
                                            >
                                                {first.date.getUTCDate()}
                                            </span>
                                        );
                                    })}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {t('Select a highlighted reporting week.')}
                                </p>
                            </>
                        )}
                        {loading && (
                            <p
                                role="status"
                                className="text-xs text-muted-foreground"
                            >
                                {t('Loading reporting period…')}
                            </p>
                        )}
                        {failed && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {t(
                                    'Could not load the reporting period. Try again.',
                                )}
                            </p>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
