<?php

namespace App\Modules\Evaluations;

use App\Support\Modules\OperationsModuleServiceProvider;

class EvaluationsServiceProvider extends OperationsModuleServiceProvider
{
    protected function modulePath(): string
    {
        return __DIR__;
    }
}
