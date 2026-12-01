<?php

namespace App\Modules\Accounts\Actions;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Gate;
use Spatie\Permission\Models\Role as RoleModel;

class AuthorizeSystemAccessChange
{
    /** Call inside the account mutation's transaction. */
    public function execute(User $actor, ?Role $targetRole = null, ?User $targetUser = null): void
    {
        // Serialize privileged account changes so a demoted or disabled actor
        // cannot finish a request that passed the route gate before the change.
        RoleModel::query()
            ->where('name', Role::SuperAdmin->value)
            ->where('guard_name', 'web')
            ->lockForUpdate()
            ->firstOrFail();

        $current = $actor->fresh();
        if ($current === null || ! $current->isActive() || ! $current->hasVerifiedEmail() || $current->must_change_password) {
            throw new AuthorizationException('This action is unauthorized.');
        }
        Gate::forUser($current)->authorize('manage-accounts');

        $allowed = Role::manageableBy($current);
        if ($targetRole !== null && ! in_array($targetRole, $allowed, true)) {
            throw new AuthorizationException('This action is unauthorized.');
        }
        if ($targetUser !== null) {
            $existingRole = $targetUser->fresh()?->primaryRole();
            if ($existingRole === null || ! in_array($existingRole, $allowed, true)) {
                throw new AuthorizationException('This action is unauthorized.');
            }
        }
    }
}
