<?php

namespace App\Modules\Reporting\Actions;

use App\Models\User;
use App\Modules\Reporting\Enums\ReportStatus;
use App\Modules\Reporting\Models\WeeklyReport;
use App\Modules\Terminals\Models\Supervisor;
use App\Modules\Terminals\Models\Terminal;

/**
 * Builds the sibling-terminal encoding queue for the same supervisor and
 * reporting week so Operations Admin can move through all terminals under
 * one supervisor without returning to the weekly board between reports.
 */
class GetSupervisorEncodingQueue
{
    /**
     * @return array{
     *     supervisor: array{id: int, name: string},
     *     week_id: int,
     *     completed_count: int,
     *     total_count: int,
     *     terminals: list<array{
     *         terminal_id: int,
     *         terminal_name: string,
     *         report_id: int|null,
     *         status: string|null,
     *         is_current: bool
     *     }>,
     *     next_unencoded: array{
     *         terminal_id: int,
     *         terminal_name: string,
     *         report_id: int|null,
     *         status: string|null
     *     }|null
     * }|null
     */
    public function execute(User $actor, WeeklyReport $report): ?array
    {
        $isAdmin = $actor->can('administer');
        $isOwnSupervisor = ! $isAdmin
            && $report->supervisor_id !== null
            && $actor->supervisor?->id === $report->supervisor_id;

        if ((! $isAdmin && ! $isOwnSupervisor) || $report->supervisor_id === null) {
            return null;
        }

        $supervisor = Supervisor::query()->find($report->supervisor_id, ['id', 'name']);
        if ($supervisor === null) {
            return null;
        }

        $terminals = Terminal::query()
            ->active()
            ->where('supervisor_id', $supervisor->id)
            ->orderBy('id')
            ->limit(100)
            ->get(['id', 'name']);

        if ($terminals->isEmpty()) {
            return null;
        }

        $reportsByTerminal = WeeklyReport::query()
            ->where('reporting_week_id', $report->reporting_week_id)
            ->whereIn('terminal_id', $terminals->pluck('id'))
            ->get(['id', 'terminal_id', 'status'])
            ->keyBy('terminal_id');

        $items = [];
        $completedCount = 0;
        $currentIndex = -1;

        foreach ($terminals as $index => $terminal) {
            /** @var WeeklyReport|null $existing */
            $existing = $reportsByTerminal->get($terminal->id);
            $status = $existing?->status;
            $isDone = $isAdmin
                ? $status === ReportStatus::Approved
                : in_array($status, [ReportStatus::Submitted, ReportStatus::Approved], true);
            if ($isDone) {
                $completedCount++;
            }
            $isCurrent = $terminal->id === $report->terminal_id;
            if ($isCurrent) {
                $currentIndex = $index;
            }

            $items[] = [
                'terminal_id' => $terminal->id,
                'terminal_name' => $terminal->name,
                'report_id' => $existing?->id,
                'status' => $status?->value,
                'is_current' => $isCurrent,
            ];
        }

        $orderedCandidates = $currentIndex >= 0
            ? [...array_slice($items, $currentIndex + 1), ...array_slice($items, 0, $currentIndex)]
            : $items;

        $nextUnencoded = null;
        foreach ($orderedCandidates as $candidate) {
            if ($candidate['is_current']) {
                continue;
            }
            if ($candidate['status'] === null || in_array($candidate['status'], [ReportStatus::Draft->value, ReportStatus::Returned->value], true)) {
                $nextUnencoded = [
                    'terminal_id' => $candidate['terminal_id'],
                    'terminal_name' => $candidate['terminal_name'],
                    'report_id' => $candidate['report_id'],
                    'status' => $candidate['status'],
                ];
                break;
            }
        }

        return [
            'supervisor' => ['id' => $supervisor->id, 'name' => $supervisor->name],
            'week_id' => $report->reporting_week_id,
            'completed_count' => $completedCount,
            'total_count' => $terminals->count(),
            'terminals' => $items,
            'next_unencoded' => $nextUnencoded,
        ];
    }
}
