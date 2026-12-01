<?php

namespace App\Modules\Reporting\Actions;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use App\Modules\Reporting\Data\ReportPeriod;
use App\Modules\Reporting\Enums\ReportStatus;
use App\Modules\Reporting\Models\ReportingWeek;
use App\Modules\Reporting\Models\WeeklyReport;
use App\Modules\Reporting\Support\Money;
use App\Modules\Reporting\Support\SalesComparison;
use App\Modules\Terminals\Models\Supervisor;
use App\Modules\Terminals\Models\Terminal;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Everything on the executive dashboard for one reporting week: KPIs,
 * supervisor ranking, top and bottom terminals, biggest changes, ridership
 * by vehicle type and the full terminal breakdown.
 *
 * Only Approved reports count, for this week and for the comparison week, so
 * every figure on the page agrees with what management signed off. Work per
 * week is bounded by the number of terminals, and sums run in SQL.
 */
class GetExecutiveDashboard
{
    /** @return array<string, mixed> */
    public function execute(User $viewer, ReportingWeek $week, bool $includeCoverage = false): array
    {
        $previousWeek = $week->previous();

        return $this->build(
            $viewer,
            collect([$week]),
            $previousWeek === null ? collect() : collect([$previousWeek]),
            $previousWeek?->summary(),
            $week,
            $includeCoverage,
        );
    }

    /** @return array<string, mixed> */
    public function executeForPeriod(User $viewer, ReportPeriod $period): array
    {
        return $period->isMonth() && $period->year !== null && $period->month !== null
            ? $this->executeForMonth($viewer, $period->year, $period->month)
            : $this->execute($viewer, $period->lastWeek());
    }

    /** @return array<string, mixed> */
    public function executeForMonth(User $viewer, int $year, int $month, bool $includeCoverage = false): array
    {
        $weeks = ReportingWeek::query()
            ->whereDate('starts_on', '<=', now()->toDateString())
            ->whereYear('starts_on', $year)
            ->whereMonth('starts_on', $month)
            ->orderBy('starts_on')
            ->get();

        $prev = CarbonImmutable::create($year, $month, 1)->subMonth();
        $previousWeeks = ReportingWeek::query()
            ->whereYear('starts_on', $prev->year)
            ->whereMonth('starts_on', $prev->month)
            ->orderBy('starts_on')
            ->get();

        $prevSummary = $previousWeeks->isEmpty() ? null : [
            'id' => 0,
            'label' => $prev->format('F Y'),
            'starts_on' => $prev->startOfMonth()->toDateString(),
            'ends_on' => $prev->endOfMonth()->toDateString(),
            'due_on' => $prev->endOfMonth()->toDateString(),
            'days' => $prev->daysInMonth,
        ];

        return $this->build($viewer, $weeks, $previousWeeks, $prevSummary, $weeks->last(), $includeCoverage);
    }

    /**
     * @param  Collection<int, ReportingWeek>  $weeks
     * @param  Collection<int, ReportingWeek>  $previousWeeks
     * @param  array<string, mixed>|null  $previousSummary
     * @return array<string, mixed>
     */
    private function build(
        User $viewer,
        Collection $weeks,
        Collection $previousWeeks,
        ?array $previousSummary,
        ?ReportingWeek $trendEndWeek,
        bool $includeCoverage,
    ): array {
        $supervisorScope = $viewer->hasRoleOf(Role::Supervisor) ? ($viewer->supervisor->id ?? 0) : null;
        $weekIds = $weeks->pluck('id');
        $previousIds = $previousWeeks->pluck('id');

        $current = $this->approvedSales($weekIds, $supervisorScope);
        $previous = $previousIds->isEmpty() ? [] : $this->approvedSales($previousIds, $supervisorScope);
        $statuses = $includeCoverage || $weekIds->count() === 1
            ? $this->reportStatuses($weekIds, $supervisorScope)
            : [];
        $terminals = $this->terminalRows($weekIds, $current, $previous, $supervisorScope, $statuses);

        $currentTotal = array_sum(array_column($current, 'cents'));
        $previousTotal = $previousIds->isEmpty() || $previous === [] ? null : array_sum(array_column($previous, 'cents'));
        $ridership = $this->ridershipByVehicleType($weekIds, $supervisorScope);
        $progress = $this->progress($weekIds, $supervisorScope);

        return [
            'totals' => [
                'sales' => SalesComparison::compare($currentTotal, $previousTotal),
                'ridership' => array_sum(array_column($ridership, 'ridership')),
                'trips' => array_sum(array_column($ridership, 'trips')),
            ],
            'progress' => $progress,
            'previous_week' => $previousSummary,
            'supervisor_ranking' => $this->supervisorRanking($current, $previous),
            'top_sales' => $this->topTerminals($terminals, highest: true),
            'lowest_sales' => $this->topTerminals($terminals, highest: false),
            'biggest_increases' => $this->biggestChanges($terminals, increases: true),
            'biggest_decreases' => $this->biggestChanges($terminals, increases: false),
            'ridership_by_vehicle_type' => $ridership,
            'terminals' => $terminals,
            'trend' => $trendEndWeek === null ? [] : $this->weeklyTrend($trendEndWeek, $supervisorScope),
            ...($includeCoverage ? [
                'report_coverage' => [
                    'weeks' => $weeks->map(fn (ReportingWeek $week) => $week->summary())->values()->all(),
                    'statuses' => array_intersect_key($statuses, array_flip(array_column($terminals, 'terminal_id'))),
                ],
            ] : []),
        ];
    }

    /**
     * @param  Collection<int, int>  $weekIds
     * @return array<int, array<int, value-of<ReportStatus>>>
     */
    private function reportStatuses(Collection $weekIds, ?int $supervisorScope): array
    {
        $statuses = [];
        $reports = WeeklyReport::query()
            ->whereIn('reporting_week_id', $weekIds)
            ->when($supervisorScope !== null, fn (Builder $query) => $query->whereHas('terminal', fn (Builder $terminal) => $terminal->where('supervisor_id', $supervisorScope)))
            ->get(['terminal_id', 'reporting_week_id', 'status']);

        foreach ($reports as $report) {
            $statuses[$report->terminal_id][$report->reporting_week_id] = $report->status->value;
        }

        return $statuses;
    }

    /**
     * Approved totals per terminal across the given weeks, keyed by terminal id.
     *
     * @param  Collection<int, int>  $weekIds
     * @return array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>
     */
    private function approvedSales(Collection $weekIds, ?int $supervisorScope): array
    {
        if ($weekIds->isEmpty()) {
            return [];
        }

        $rows = [];
        WeeklyReport::query()
            ->whereIn('reporting_week_id', $weekIds)
            ->where('status', ReportStatus::Approved)
            ->when($supervisorScope !== null, fn (Builder $query) => $query->whereHas('terminal', fn (Builder $terminal) => $terminal->where('supervisor_id', $supervisorScope)))
            ->toBase()
            ->orderBy('reporting_week_id')
            ->get(['terminal_id', 'supervisor_id', 'total_sales'])
            ->each(function (object $row) use (&$rows): void {
                $terminalId = (int) $row->terminal_id;
                $cents = Money::toCents((string) $row->total_sales);
                $rows[$terminalId] = [
                    'terminal_id' => $terminalId,
                    'supervisor_id' => $row->supervisor_id === null ? null : (int) $row->supervisor_id,
                    'cents' => ($rows[$terminalId]['cents'] ?? 0) + $cents,
                ];
            });

        return $rows;
    }

    /**
     * @param  Collection<int, int>  $weekIds
     * @param  array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>  $current
     * @param  array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>  $previous
     * @param  array<int, array<int, value-of<ReportStatus>>>  $statuses
     * @return list<array<string, mixed>>
     */
    private function terminalRows(Collection $weekIds, array $current, array $previous, ?int $supervisorScope, array $statuses): array
    {
        $terminals = Terminal::query()
            ->with('supervisor:id,name')
            ->where(fn (Builder $query) => $query->whereNull('archived_at')->orWhereIn('id', array_keys($current)))
            ->when($supervisorScope !== null, fn (Builder $query) => $query->where('supervisor_id', $supervisorScope))
            ->orderBy('name')
            ->get(['id', 'name', 'supervisor_id']);

        $supervisorNames = $this->supervisorNames(array_merge($current, $previous));

        $rows = [];
        foreach ($terminals as $terminal) {
            $now = $current[$terminal->id] ?? null;
            $before = $previous[$terminal->id] ?? null;
            $supervisorId = $now['supervisor_id'] ?? $terminal->supervisor_id;
            $status = $weekIds->count() === 1
                ? ($statuses[$terminal->id][$weekIds->first()] ?? null)
                : ($now !== null ? ReportStatus::Approved->value : null);

            $rows[] = [
                'terminal_id' => $terminal->id,
                'terminal' => $terminal->name,
                'supervisor_id' => $supervisorId,
                'supervisor' => $supervisorNames[$supervisorId] ?? $terminal->supervisor?->name,
                'status' => $status,
                'counted' => $now !== null,
                'sales_cents' => $now['cents'] ?? null,
                ...($now === null
                    ? ['current' => null, 'previous' => $before === null ? null : Money::fromCents($before['cents']), 'variance' => null, 'percent_change' => null, 'direction' => 'none']
                    : SalesComparison::compare($now['cents'], $before['cents'] ?? null)),
            ];
        }

        // Rank among terminals with approved sales this week, highest first.
        $ranked = array_filter($rows, fn (array $row) => $row['counted']);
        usort($ranked, fn (array $a, array $b) => $b['sales_cents'] <=> $a['sales_cents'] ?: strcmp($a['terminal'], $b['terminal']));
        $ranks = [];
        foreach ($ranked as $position => $row) {
            $ranks[$row['terminal_id']] = $position + 1;
        }

        return array_map(fn (array $row) => [...$row, 'rank' => $ranks[$row['terminal_id']] ?? null], $rows);
    }

    /**
     * @param  array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>  $current
     * @param  array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>  $previous
     * @return list<array<string, mixed>>
     */
    private function supervisorRanking(array $current, array $previous): array
    {
        $groups = [];
        foreach ($current as $row) {
            $id = $row['supervisor_id'] ?? 0;
            $groups[$id] ??= ['current' => 0, 'matched_current' => 0, 'matched_previous' => null, 'terminals' => 0];
            $groups[$id]['current'] += $row['cents'];
            $groups[$id]['terminals']++;
            if (isset($previous[$row['terminal_id']])) {
                $groups[$id]['matched_current'] += $row['cents'];
                $groups[$id]['matched_previous'] = ($groups[$id]['matched_previous'] ?? 0) + $previous[$row['terminal_id']]['cents'];
            }
        }

        $names = $this->supervisorNames($current);
        $ranking = [];
        foreach ($groups as $id => $group) {
            $ranking[] = [
                'supervisor_id' => $id === 0 ? null : $id,
                'supervisor' => $names[$id] ?? 'Unassigned',
                'reporting_terminals' => $group['terminals'],
                'sales_cents' => $group['current'],
                ...SalesComparison::compare($group['matched_current'], $group['matched_previous']),
                'current' => Money::fromCents($group['current']),
            ];
        }
        usort($ranking, fn (array $a, array $b) => $b['sales_cents'] <=> $a['sales_cents'] ?: strcmp($a['supervisor'], $b['supervisor']));

        return array_map(fn (array $row, int $index) => [...$row, 'rank' => $index + 1], $ranking, array_keys($ranking));
    }

    /**
     * @param  list<array<string, mixed>>  $terminals
     * @return list<array<string, mixed>>
     */
    private function topTerminals(array $terminals, bool $highest): array
    {
        $counted = array_values(array_filter($terminals, fn (array $row) => $row['counted']));
        usort($counted, fn (array $a, array $b) => ($highest ? $b['sales_cents'] <=> $a['sales_cents'] : $a['sales_cents'] <=> $b['sales_cents']) ?: strcmp($a['terminal'], $b['terminal']));

        return array_slice($counted, 0, 3);
    }

    /**
     * Only terminals with approved, non-zero sales in both weeks have a percentage to rank.
     *
     * @param  list<array<string, mixed>>  $terminals
     * @return list<array<string, mixed>>
     */
    private function biggestChanges(array $terminals, bool $increases): array
    {
        $changed = array_values(array_filter($terminals, fn (array $row) => $row['percent_change'] !== null
            && ($increases ? $row['percent_change'] > 0 : $row['percent_change'] < 0)));
        usort($changed, fn (array $a, array $b) => $increases ? $b['percent_change'] <=> $a['percent_change'] : $a['percent_change'] <=> $b['percent_change']);

        return array_slice($changed, 0, 3);
    }

    /**
     * @param  Collection<int, int>  $weekIds
     * @return list<array{vehicle_type: string, ridership: int, trips: int}>
     */
    private function ridershipByVehicleType(Collection $weekIds, ?int $supervisorScope): array
    {
        if ($weekIds->isEmpty()) {
            return [];
        }

        return array_values(DB::table('ridership_lines')
            ->join('weekly_reports', 'weekly_reports.id', '=', 'ridership_lines.weekly_report_id')
            ->join('vehicle_types', 'vehicle_types.id', '=', 'ridership_lines.vehicle_type_id')
            ->whereIn('weekly_reports.reporting_week_id', $weekIds)
            ->where('weekly_reports.status', ReportStatus::Approved->value)
            ->when($supervisorScope !== null, fn ($query) => $query
                ->join('terminals', 'terminals.id', '=', 'weekly_reports.terminal_id')
                ->where('terminals.supervisor_id', $supervisorScope))
            ->groupBy('vehicle_types.id', 'vehicle_types.name', 'vehicle_types.sort_order')
            ->orderByDesc(DB::raw('sum(ridership_lines.ridership)'))
            ->orderBy('vehicle_types.sort_order')
            ->get([
                'vehicle_types.name',
                DB::raw('sum(ridership_lines.ridership) as ridership'),
                DB::raw('sum(ridership_lines.trips) as trips'),
            ])
            ->map(fn (object $row) => ['vehicle_type' => (string) $row->name, 'ridership' => (int) $row->ridership, 'trips' => (int) $row->trips])
            ->all());
    }

    /**
     * Approved sales and ridership for the selected week and the seven weeks
     * before it, oldest first, in one grouped query.
     *
     * @return list<array{week_id: int, label: string, days: int, sales: string, ridership: int}>
     */
    private function weeklyTrend(ReportingWeek $week, ?int $supervisorScope): array
    {
        $weeks = ReportingWeek::query()
            ->whereDate('starts_on', '<=', $week->starts_on)
            ->orderByDesc('starts_on')->limit(8)->get()->reverse()->values();

        $totals = DB::table('weekly_reports')
            ->whereIn('reporting_week_id', $weeks->pluck('id'))
            ->where('weekly_reports.status', ReportStatus::Approved->value)
            ->when($supervisorScope !== null, fn ($query) => $query
                ->join('terminals', 'terminals.id', '=', 'weekly_reports.terminal_id')
                ->where('terminals.supervisor_id', $supervisorScope))
            ->groupBy('reporting_week_id')
            ->get(['reporting_week_id', DB::raw('sum(total_sales) as sales'), DB::raw('sum(total_ridership) as ridership')])
            ->keyBy('reporting_week_id');

        return array_values($weeks->map(function (ReportingWeek $item) use ($totals): array {
            $row = $totals->get($item->id);

            return [
                'week_id' => $item->id,
                'label' => $item->label(),
                'days' => $item->dayCount(),
                'sales' => Money::fromCents(Money::toCents((string) ($row->sales ?? '0'))),
                'ridership' => (int) ($row->ridership ?? 0),
            ];
        })->all());
    }

    /**
     * @param  Collection<int, int>  $weekIds
     * @return array{terminals: int, approved: int, waiting: int, in_progress: int, not_started: int}
     */
    private function progress(Collection $weekIds, ?int $supervisorScope): array
    {
        $terminals = Terminal::query()->active()
            ->when($supervisorScope !== null, fn (Builder $query) => $query->where('supervisor_id', $supervisorScope))
            ->count();
        $slots = $terminals * max(1, $weekIds->count());
        $byStatus = $weekIds->isEmpty()
            ? collect()
            : WeeklyReport::query()->whereIn('reporting_week_id', $weekIds)
                ->when($supervisorScope !== null, fn (Builder $query) => $query->whereHas('terminal', fn (Builder $terminal) => $terminal->where('supervisor_id', $supervisorScope)))
                ->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');
        $count = fn (ReportStatus $status): int => (int) ($byStatus[$status->value] ?? 0);

        return [
            'terminals' => $slots,
            'approved' => $count(ReportStatus::Approved),
            'waiting' => $count(ReportStatus::Submitted),
            'in_progress' => $count(ReportStatus::Draft) + $count(ReportStatus::Returned),
            'not_started' => max(0, $slots - (int) $byStatus->sum()),
        ];
    }

    /**
     * @param  array<int, array{terminal_id: int, supervisor_id: int|null, cents: int}>  $rows
     * @return array<int, string>
     */
    private function supervisorNames(array $rows): array
    {
        $ids = array_values(array_filter(array_unique(array_column($rows, 'supervisor_id'))));

        return $ids === [] ? [] : Supervisor::query()->whereIn('id', $ids)->pluck('name', 'id')->all();
    }
}
