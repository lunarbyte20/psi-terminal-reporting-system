<?php

namespace App\Support\Modules;

/** Restricts every route in an operational module to its eligible roles. */
abstract class OperationsModuleServiceProvider extends ModuleServiceProvider
{
    protected const MODULE_MIDDLEWARE = ['can:access-operations'];
}
