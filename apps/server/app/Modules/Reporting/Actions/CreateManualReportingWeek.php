<?php

namespace App\Modules\Reporting\Actions;

use App\Modules\Reporting\Models\ReportingWeek;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Manually creates a single custom reporting week when the Operations Admin
 * needs a specific date range instead of generating an entire month.
 */
class CreateManualReportingWeek
{
    public function execute(CarbonImmutable $startsOn, CarbonImmutable $endsOn, ?CarbonImmutable $dueOn = null): ReportingWeek
    {
        return DB::transaction(function () use ($startsOn, $endsOn, $dueOn): ReportingWeek {
            $overlap = ReportingWeek::query()
                ->whereDate('starts_on', '<=', $endsOn->toDateString())
                ->whereDate('ends_on', '>=', $startsOn->toDateString())
                ->lockForUpdate()
                ->first();

            if ($overlap !== null) {
                throw ValidationException::withMessages([
                    'starts_on' => __('These dates overlap an existing reporting week (:week).', ['week' => $overlap->label()]),
                ]);
            }

            return ReportingWeek::query()->create([
                'starts_on' => $startsOn->toDateString(),
                'ends_on' => $endsOn->toDateString(),
                'due_on' => ($dueOn ?? $endsOn->addDay())->toDateString(),
            ]);
        });
    }
}
