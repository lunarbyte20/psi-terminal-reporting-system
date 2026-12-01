<?php

namespace App\Modules\Accounts;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Gate;

class AccountsServiceProvider extends ModuleServiceProvider
{
    public function boot(): void
    {
        parent::boot();

        // System access is separate from operational administration.
        Gate::define('manage-system-access', fn (User $user): bool => $user->hasRoleOf(Role::SuperAdmin));
        Gate::define('manage-accounts', fn (User $user): bool => $user->hasRoleOf(Role::SuperAdmin, Role::Admin, Role::AccountingAdmin));
        Gate::define('administer', fn (User $user): bool => $user->hasRoleOf(Role::Admin));

        // Admin and management (CEO, GM, COO) see every terminal's figures.
        Gate::define('view-all-terminals', fn (User $user): bool => $user->hasRoleOf(Role::Admin) || $user->primaryRole()?->isManagement() === true);
        Gate::define('access-operations', fn (User $user): bool => $user->hasRoleOf(Role::Supervisor) || Gate::forUser($user)->allows('view-all-terminals'));
        Gate::define('view-system-workspace', fn (User $user): bool => $user->hasRoleOf(Role::SuperAdmin, Role::AccountingAdmin, Role::AccountingStaff));
    }

    protected function modulePath(): string
    {
        return __DIR__;
    }
}
