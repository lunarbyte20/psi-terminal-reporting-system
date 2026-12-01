<?php

namespace App\Modules\Accounts\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController
{
    public function __invoke(): Response
    {
        return Inertia::render('accounts/workspace');
    }
}
