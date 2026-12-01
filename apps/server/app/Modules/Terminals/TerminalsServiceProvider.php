<?php

namespace App\Modules\Terminals;

use App\Support\Modules\OperationsModuleServiceProvider;

class TerminalsServiceProvider extends OperationsModuleServiceProvider
{
    protected function modulePath(): string
    {
        return __DIR__;
    }
}
