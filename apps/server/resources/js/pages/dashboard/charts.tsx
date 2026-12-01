import { t, useLocale } from '@/lib/i18n';
import { useState } from 'react';
import { formatCount, formatPeso } from '@/lib/format';
import type { SupervisorResult, TerminalResult } from './types';

/** Spec palette: navy, teal, gold, lavender, peach, green, blue, plus a neutral. */
export const CHART_COLORS = [
    'var(--chart-series-1, #1a1990)',
    'var(--chart-series-2, #0f9b8e)',
    'var(--chart-series-3, #d4a017)',
    'var(--chart-series-4, #9b8fe0)',
    'var(--chart-series-5, #f2a07b)',
    'var(--chart-series-6, #2e9e5b)',
    'var(--chart-series-7, #3b82f6)',
    'var(--chart-series-8, #8a8ca3)',
];

function amount(value: string | null): number {
    return value === null ? 0 : Number(value);
}

function compactPeso(value: number): string {
    if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `₱${Math.round(value / 1_000)}K`;

    return `₱${Math.round(value)}`;
}

type Slice = { key: string; label: string; value: number; display: string };

type Callout = {
    slice: Slice;
    dotX: number;
    dotY: number;
    elbowX: number;
    elbowY: number;
    lineEndX: number;
    labelY: number;
    isLeft: boolean;
    pct: string;
};

function resolveSideY(
    items: Callout[],
    minY: number,
    maxY: number,
    minGap: number,
): void {
    items.sort((a, b) => a.elbowY - b.elbowY);
    for (let i = 1; i < items.length; i++) {
        if (items[i].labelY - items[i - 1].labelY < minGap) {
            items[i].labelY = items[i - 1].labelY + minGap;
        }
    }
    if (items.length > 0 && items[items.length - 1].labelY > maxY) {
        const overflow = items[items.length - 1].labelY - maxY;
        items[items.length - 1].labelY -= overflow;
        for (let i = items.length - 2; i >= 0; i--) {
            if (items[i + 1].labelY - items[i].labelY < minGap) {
                items[i].labelY = items[i + 1].labelY - minGap;
            }
        }
    }
    if (items.length > 0 && items[0].labelY < minY) {
        const underflow = minY - items[0].labelY;
        items[0].labelY += underflow;
        for (let i = 1; i < items.length; i++) {
            if (items[i].labelY - items[i - 1].labelY < minGap) {
                items[i].labelY = items[i - 1].labelY + minGap;
            }
        }
    }
}

function slicePath(
    cx: number,
    cy: number,
    r: number,
    startAngle: number,
    endAngle: number,
): string {
    const x1 = cx + Math.cos(startAngle) * r;
    const y1 = cy + Math.sin(startAngle) * r;
    const x2 = cx + Math.cos(endAngle) * r;
    const y2 = cy + Math.sin(endAngle) * r;
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

    return `M ${cx},${cy} L ${x1},${y1} A ${r},${r} 0 ${largeArc},1 ${x2},${y2} Z`;
}

/** A pie chart with dot-and-elbow callout leader lines and a breakdown legend. */
export function DonutChart({
    slices,
    ariaLabel,
    empty,
}: {
    slices: Slice[];
    totalLabel?: string;
    ariaLabel: string;
    empty: string;
}) {
    useLocale();
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);
    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    if (total === 0) {
        return <p className="py-3 text-sm text-muted-foreground">{empty}</p>;
    }
    const activeSlice =
        hoveredKey !== null
            ? (slices.find((s) => s.key === hoveredKey) ?? null)
            : null;

    const cx = 190;
    const cy = 105;
    const r = 64;
    const dotR = r * 0.72;
    const elbowR = r + 14;
    const leftEndX = cx - r - 28;
    const rightEndX = cx + r + 28;

    const nonZero = slices.filter((s) => s.value > 0);
    let currentAngle = -Math.PI / 2;
    const paths: { slice: Slice; color: string; d: string | null }[] = [];
    const callouts: Callout[] = [];

    slices.forEach((slice, index) => {
        const color = CHART_COLORS[index % CHART_COLORS.length];
        if (slice.value <= 0) return;

        const sweep = (slice.value / total) * Math.PI * 2;
        const startAngle = currentAngle;
        const endAngle = currentAngle + sweep;
        const midAngle = startAngle + sweep / 2;
        currentAngle = endAngle;

        paths.push({
            slice,
            color,
            d:
                nonZero.length === 1
                    ? null
                    : slicePath(cx, cy, r, startAngle, endAngle),
        });

        const isLeft = Math.cos(midAngle) < -0.02;
        const elbowX = cx + Math.cos(midAngle) * elbowR;
        const elbowY = cy + Math.sin(midAngle) * elbowR;

        callouts.push({
            slice,
            dotX: cx + Math.cos(midAngle) * dotR,
            dotY: cy + Math.sin(midAngle) * dotR,
            elbowX,
            elbowY,
            lineEndX: isLeft ? leftEndX : rightEndX,
            labelY: elbowY,
            isLeft,
            pct: ((slice.value / total) * 100).toFixed(1),
        });
    });

    const leftCallouts = callouts.filter((c) => c.isLeft);
    const rightCallouts = callouts.filter((c) => !c.isLeft);
    resolveSideY(leftCallouts, 18, 192, 24);
    resolveSideY(rightCallouts, 18, 192, 24);

    return (
        <div className="space-y-3">
            <div className="relative">
                <svg
                    viewBox="0 0 380 210"
                    className="mx-auto h-auto w-full max-w-[340px]"
                    role="img"
                    aria-label={t(ariaLabel)}
                    onMouseLeave={() => setHoveredKey(null)}
                >
                    <g className="chart-pie">
                        {paths.map(({ slice, color, d }) => {
                            const dimmed =
                                hoveredKey !== null && hoveredKey !== slice.key;
                            return d === null ? (
                                <circle
                                    key={slice.key}
                                    cx={cx}
                                    cy={cy}
                                    r={r}
                                    fill={color}
                                    stroke="#ffffff"
                                    strokeWidth="1.5"
                                    opacity={dimmed ? 0.45 : 1}
                                    className="cursor-pointer transition-opacity"
                                    onMouseEnter={() =>
                                        setHoveredKey(slice.key)
                                    }
                                    onClick={() => setHoveredKey(slice.key)}
                                />
                            ) : (
                                <path
                                    key={slice.key}
                                    d={d}
                                    fill={color}
                                    stroke="#ffffff"
                                    strokeWidth="1.5"
                                    opacity={dimmed ? 0.45 : 1}
                                    className="cursor-pointer transition-opacity"
                                    onMouseEnter={() =>
                                        setHoveredKey(slice.key)
                                    }
                                    onClick={() => setHoveredKey(slice.key)}
                                />
                            );
                        })}
                    </g>
                    {callouts.map((c) => (
                        <g
                            key={`callout-${c.slice.key}`}
                            className="chart-callout"
                            aria-hidden="true"
                        >
                            <polyline
                                points={`${c.dotX},${c.dotY} ${c.elbowX},${c.labelY} ${c.lineEndX},${c.labelY}`}
                                fill="none"
                                stroke="#334155"
                                strokeWidth="1"
                            />
                            <circle
                                cx={c.dotX}
                                cy={c.dotY}
                                r="2.6"
                                fill="#1e293b"
                                stroke="#ffffff"
                                strokeWidth="1.2"
                            />
                            <text
                                x={c.isLeft ? c.lineEndX - 4 : c.lineEndX + 4}
                                y={c.labelY - 1}
                                textAnchor={c.isLeft ? 'end' : 'start'}
                                className="fill-foreground text-[10px] font-bold tabular-nums"
                            >
                                {c.slice.display}
                            </text>
                            <text
                                x={c.isLeft ? c.lineEndX - 4 : c.lineEndX + 4}
                                y={c.labelY + 10}
                                textAnchor={c.isLeft ? 'end' : 'start'}
                                className="fill-muted-foreground text-[9px] tabular-nums"
                            >
                                {c.pct}%
                            </text>
                        </g>
                    ))}
                </svg>
                {activeSlice && (
                    <div className="pointer-events-none absolute top-1 left-1/2 z-10 -translate-x-1/2 rounded-md border bg-card/95 px-2.5 py-1.5 text-[11px] shadow-md backdrop-blur-xs">
                        <div className="font-semibold text-foreground">
                            {t(activeSlice.label)}
                        </div>
                        <div className="text-primary tabular-nums">
                            {activeSlice.display} ·{' '}
                            {((activeSlice.value / total) * 100).toFixed(1)}%
                        </div>
                    </div>
                )}
            </div>
            <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t pt-3 text-xs">
                {slices.map((slice, index) => (
                    <li
                        key={slice.key}
                        className="flex cursor-pointer items-center gap-1.5"
                        onMouseEnter={() => setHoveredKey(slice.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        onClick={() =>
                            setHoveredKey((prev) =>
                                prev === slice.key ? null : slice.key,
                            )
                        }
                    >
                        <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                                background:
                                    CHART_COLORS[index % CHART_COLORS.length],
                            }}
                        />
                        <span className="truncate font-medium">
                            {t(slice.label)}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Share of this week's approved sales by supervisor. */
export function SalesDistributionChart({ rows }: { rows: SupervisorResult[] }) {
    useLocale();
    const total = rows.reduce((sum, row) => sum + amount(row.current), 0);

    return (
        <DonutChart
            slices={rows.map((row) => ({
                key: String(row.supervisor_id ?? 'none'),
                label: row.supervisor,
                value: amount(row.current),
                display: formatPeso(row.current),
            }))}
            totalLabel={compactPeso(total)}
            ariaLabel="Sales distribution by supervisor"
            empty={t('No approved sales for this week yet.')}
        />
    );
}

/** Share of this week's passengers by vehicle type. */
export function RidershipShareChart({
    rows,
}: {
    rows: { vehicle_type: string; ridership: number }[];
}) {
    useLocale();
    const total = rows.reduce((sum, row) => sum + row.ridership, 0);

    return (
        <DonutChart
            slices={rows.map((row) => ({
                key: row.vehicle_type,
                label: row.vehicle_type,
                value: row.ridership,
                display: formatCount(row.ridership),
            }))}
            totalLabel={formatCount(total)}
            ariaLabel="Ridership by vehicle type"
            empty={t('No approved ridership for this week yet.')}
        />
    );
}

/** Supervisors by approved sales this week, as labelled horizontal bars. */
export function SupervisorRankingChart({ rows }: { rows: SupervisorResult[] }) {
    useLocale();
    const largest = Math.max(1, ...rows.map((row) => amount(row.current)));
    if (rows.length === 0) {
        return (
            <p className="py-3 text-sm text-muted-foreground">
                {t('No approved reports for this week yet.')}
            </p>
        );
    }

    return (
        <ul className="space-y-2 text-xs print:space-y-1.5 print:text-[10px]">
            {rows.map((row, index) => (
                <li key={row.supervisor_id ?? 'none'}>
                    <div className="mb-0.5 flex justify-between gap-2">
                        <span className="min-w-0 truncate">
                            {row.rank}. {row.supervisor}
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                            {formatPeso(row.current)}
                        </span>
                    </div>
                    <div
                        className="h-2 rounded-sm bg-[#eeeeff] dark:bg-muted"
                        aria-hidden="true"
                    >
                        <div
                            className="chart-bar-x h-2 rounded-sm bg-[var(--chart-series-1,#1a1990)]"
                            style={{
                                width: `${(amount(row.current) / largest) * 100}%`,
                                animationDelay: `${index * 45}ms`,
                            }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    );
}

/** Smooth Catmull-Rom-like cubic bezier SVG path through points. */
function smoothLinePath(points: { x: number; y: number }[]): string {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const cx = (p0.x + p1.x) / 2;
        d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
}

/** Approved sales or ridership per reporting week, oldest to newest; supports Bar & smooth Line views. */
export function WeeklySalesTrendChart({
    weeks,
    selectedWeekId,
    defaultMode = 'bar',
}: {
    weeks: {
        week_id: number;
        label: string;
        days: number;
        sales: string;
        ridership: number;
    }[];
    selectedWeekId: number;
    defaultMode?: 'bar' | 'line';
}) {
    useLocale();
    const [mode, setMode] = useState<'bar' | 'line'>(defaultMode);
    const [metric, setMetric] = useState<'sales' | 'ridership'>('sales');
    const [hovered, setHovered] = useState<number | null>(null);
    const values = weeks.map((week) =>
        metric === 'sales' ? amount(week.sales) : week.ridership,
    );
    const largest = Math.max(1, ...values);
    if (
        weeks.every((week) => amount(week.sales) === 0 && week.ridership === 0)
    ) {
        return (
            <p className="py-3 text-sm text-muted-foreground">
                {t('No approved sales in these weeks yet.')}
            </p>
        );
    }

    const width = 360;
    const padLeft = 42;
    const padRight = 10;
    const padTop = 14;
    const height = 150;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop;
    const step = plotWidth / Math.max(1, weeks.length);
    const formatVal = (v: number) =>
        metric === 'sales' ? compactPeso(v) : formatCount(v);
    const points = weeks.map((_, index) => {
        const value = values[index];
        const x =
            weeks.length === 1
                ? padLeft + plotWidth / 2
                : padLeft + (index / (weeks.length - 1)) * plotWidth;
        const y = height - (value / largest) * (plotHeight - 6);
        return { x, y, value };
    });
    const curve = smoothLinePath(points);
    const areaPath =
        points.length > 0
            ? `${curve} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`
            : '';
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const activeIdx = hovered;

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[11px]">
                    <button
                        type="button"
                        onClick={() => setMetric('sales')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${metric === 'sales' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Sales')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMetric('ridership')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${metric === 'ridership' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Ridership')}
                    </button>
                </div>
                <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[11px]">
                    <button
                        type="button"
                        onClick={() => setMode('line')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${mode === 'line' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Line')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('bar')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${mode === 'bar' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Bar')}
                    </button>
                </div>
            </div>
            <div className="relative">
                <svg
                    viewBox={`0 0 ${width} ${height + 28}`}
                    className="max-h-64 w-full print:max-h-48"
                    role="img"
                    aria-label={t('Weekly approved sales trend')}
                    onMouseLeave={() => setHovered(null)}
                >
                    <defs>
                        <linearGradient
                            id="trendAreaGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop
                                offset="0%"
                                stopColor={CHART_COLORS[0]}
                                stopOpacity="0.22"
                            />
                            <stop
                                offset="100%"
                                stopColor={CHART_COLORS[0]}
                                stopOpacity="0.01"
                            />
                        </linearGradient>
                    </defs>
                    {ticks.map((ratio) => {
                        const y = height - ratio * (plotHeight - 6);
                        return (
                            <g key={ratio}>
                                <line
                                    x1={padLeft}
                                    y1={y}
                                    x2={width - padRight}
                                    y2={y}
                                    className="stroke-border/70"
                                    strokeDasharray={
                                        ratio === 0 ? undefined : '2 2'
                                    }
                                />
                                <text
                                    x={padLeft - 5}
                                    y={y + 3}
                                    textAnchor="end"
                                    className="fill-muted-foreground text-[7.5px] tabular-nums"
                                >
                                    {formatVal(largest * ratio)}
                                </text>
                            </g>
                        );
                    })}
                    {mode === 'line' ? (
                        <>
                            <path d={areaPath} fill="url(#trendAreaGrad)" />
                            <path
                                d={curve}
                                fill="none"
                                stroke={CHART_COLORS[0]}
                                strokeWidth="2"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />
                            {weeks.map((week, index) => {
                                const { x, y } = points[index];
                                const selected =
                                    week.week_id === selectedWeekId ||
                                    activeIdx === index;
                                return (
                                    <g
                                        key={week.week_id}
                                        className="cursor-pointer"
                                        onMouseEnter={() => setHovered(index)}
                                        onClick={() => setHovered(index)}
                                    >
                                        <rect
                                            x={x - step / 2}
                                            y={padTop}
                                            width={step}
                                            height={plotHeight}
                                            fill="transparent"
                                        />
                                        <circle
                                            cx={x}
                                            cy={y}
                                            r={selected ? 3.8 : 2.5}
                                            fill={
                                                selected
                                                    ? CHART_COLORS[0]
                                                    : '#ffffff'
                                            }
                                            stroke={CHART_COLORS[0]}
                                            strokeWidth="1.8"
                                        />
                                        <text
                                            x={x}
                                            y={height + 14}
                                            textAnchor="middle"
                                            className="fill-muted-foreground text-[7.5px]"
                                        >
                                            {week.label.split(/[–,]/)[0]}
                                        </text>
                                    </g>
                                );
                            })}
                        </>
                    ) : (
                        weeks.map((week, index) => {
                            const value = values[index];
                            const barHeight =
                                (value / largest) * (plotHeight - 6);
                            const x = padLeft + index * step + step * 0.18;
                            const selected = week.week_id === selectedWeekId;

                            return (
                                <g
                                    key={week.week_id}
                                    className="cursor-pointer"
                                    onMouseEnter={() => setHovered(index)}
                                    onClick={() => setHovered(index)}
                                >
                                    <rect
                                        x={x}
                                        y={height - barHeight}
                                        width={step * 0.64}
                                        height={barHeight}
                                        rx="3"
                                        className="chart-bar-y"
                                        style={{
                                            animationDelay: `${index * 50}ms`,
                                        }}
                                        fill={
                                            selected || activeIdx === index
                                                ? CHART_COLORS[0]
                                                : CHART_COLORS[3]
                                        }
                                        opacity={week.days !== 7 ? 0.55 : 1}
                                    />
                                    <text
                                        x={x + step * 0.32}
                                        y={height + 14}
                                        textAnchor="middle"
                                        className="fill-muted-foreground text-[7.5px]"
                                    >
                                        {week.label.split(/[–,]/)[0]}
                                    </text>
                                </g>
                            );
                        })
                    )}
                </svg>
                {activeIdx !== null && weeks[activeIdx] && (
                    <div
                        className="pointer-events-none absolute top-2 z-10 rounded-md border bg-card/95 px-2.5 py-1.5 text-[11px] shadow-md backdrop-blur-xs"
                        style={{
                            left: `${Math.min(72, Math.max(12, ((mode === 'line' ? points[activeIdx].x : padLeft + activeIdx * step + step * 0.5) / width) * 100))}%`,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        <div className="font-semibold text-foreground">
                            {weeks[activeIdx].label}
                        </div>
                        <div className="text-primary tabular-nums">
                            {metric === 'sales'
                                ? `${t('Sales')}: ${formatPeso(weeks[activeIdx].sales)}`
                                : `${t('Ridership')}: ${formatCount(weeks[activeIdx].ridership)}`}
                        </div>
                    </div>
                )}
            </div>
            <p className="text-xs text-muted-foreground">
                {t(
                    'Approved data only. Switch between Sales / Ridership and Line / Bar views.',
                )}
            </p>
        </div>
    );
}

/** Each terminal's sales this week next to last week's, with interactive tooltip and view filter. */
export function TerminalComparisonChart({ rows }: { rows: TerminalResult[] }) {
    useLocale();
    const [view, setView] = useState<'top10' | 'highest' | 'lowest'>('highest');
    const [hoveredId, setHoveredId] = useState<number | null>(null);
    const counted = [...rows].filter((row) => row.counted);
    if (counted.length === 0) {
        return (
            <p className="py-3 text-sm text-muted-foreground">
                {t('No approved reports for this week yet.')}
            </p>
        );
    }
    const sorted = [...counted].sort((a, b) =>
        view === 'lowest'
            ? amount(a.current) - amount(b.current)
            : amount(b.current) - amount(a.current),
    );
    const visible = view === 'top10' ? sorted.slice(0, 10) : sorted;
    const largest = Math.max(
        1,
        ...visible.flatMap((row) => [
            amount(row.current),
            amount(row.previous),
        ]),
    );
    const activeRow =
        hoveredId !== null
            ? (visible.find((r) => r.terminal_id === hoveredId) ?? null)
            : null;

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="h-2 w-4 rounded bg-[var(--chart-series-1,#1a1990)]"
                        />
                        {t('This week')}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="h-2 w-4 rounded bg-[var(--chart-series-3,#d4a017)]"
                        />
                        {t('Previous week')}
                    </span>
                </div>
                <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[11px] print:hidden">
                    <button
                        type="button"
                        onClick={() => setView('highest')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${view === 'highest' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Highest')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setView('top10')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${view === 'top10' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Top 10')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setView('lowest')}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${view === 'lowest' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {t('Lowest')}
                    </button>
                </div>
            </div>
            <ul
                className="grid grid-cols-1 gap-x-8 gap-y-2 lg:grid-cols-2 print:grid-cols-2 print:gap-y-1.5"
                onMouseLeave={() => setHoveredId(null)}
            >
                {visible.map((row, index) => {
                    const isActive = activeRow?.terminal_id === row.terminal_id;
                    const dimmed =
                        hoveredId !== null && hoveredId !== row.terminal_id;
                    return (
                        <li
                            key={row.terminal_id}
                            className={`relative cursor-pointer rounded-md p-1.5 text-xs transition-all ${
                                isActive
                                    ? 'bg-muted/60 ring-1 ring-primary/25'
                                    : dimmed
                                      ? 'opacity-50'
                                      : 'hover:bg-muted/40'
                            }`}
                            onMouseEnter={() => setHoveredId(row.terminal_id)}
                            onClick={() =>
                                setHoveredId((prev) =>
                                    prev === row.terminal_id
                                        ? null
                                        : row.terminal_id,
                                )
                            }
                        >
                            <div className="mb-1 flex justify-between gap-3">
                                <span className="truncate font-medium">
                                    {row.terminal}
                                </span>
                                <span className="shrink-0 text-muted-foreground tabular-nums">
                                    {formatPeso(row.current)} {t('· prev')}{' '}
                                    {formatPeso(row.previous)}
                                </span>
                            </div>
                            <div className="space-y-0.5" aria-hidden="true">
                                <div
                                    className="chart-bar-x h-2 rounded-full bg-[var(--chart-series-1,#1a1990)]"
                                    style={{
                                        width: `${(amount(row.current) / largest) * 100}%`,
                                        animationDelay: `${Math.min(index, 12) * 30}ms`,
                                    }}
                                />
                                <div
                                    className="chart-bar-x h-1.5 rounded-full bg-[var(--chart-series-3,#d4a017)]"
                                    style={{
                                        width: `${(amount(row.previous) / largest) * 100}%`,
                                        animationDelay: `${Math.min(index, 12) * 30 + 60}ms`,
                                    }}
                                />
                            </div>
                            {isActive && (
                                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded border bg-card px-2 py-1 text-[11px] shadow-xs">
                                    <span className="text-muted-foreground">
                                        {row.supervisor ?? t('Unassigned')}
                                    </span>
                                    <span className="font-medium tabular-nums">
                                        {row.percent_change !== null
                                            ? `${row.percent_change > 0 ? '+' : ''}${row.percent_change}%`
                                            : '—'}
                                    </span>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
