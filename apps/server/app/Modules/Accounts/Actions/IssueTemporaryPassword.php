<?php

namespace App\Modules\Accounts\Actions;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use App\Support\Audit\RecordChange;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Replaces a forgotten password with a one-time temporary password and signs
 * the account out everywhere. The password itself is never written to the audit trail.
 */
class IssueTemporaryPassword
{
    public function __construct(private readonly RecordChange $audit, private readonly AuthorizeSystemAccessChange $authorize) {}

    public function execute(User $actor, User $user, ?string $manualPassword = null): string
    {
        return DB::transaction(function () use ($actor, $user, $manualPassword): string {
            $this->authorize->execute($actor, null, $user);
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($user->is($actor)) {
                throw ValidationException::withMessages(['password' => __('Change your own password in Security settings.')]);
            }
            if ($user->primaryRole() === Role::SuperAdmin) {
                throw ValidationException::withMessages(['password' => __('Super Admin passwords cannot be reset from this screen.')]);
            }

            $password = $manualPassword !== null && $manualPassword !== ''
                ? $manualPassword
                : Str::password(14, symbols: false);
            $user->forceFill(['password' => $password, 'must_change_password' => true, 'remember_token' => Str::random(60)])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $this->audit->execute($actor, $user, 'account.password_reset', null, ['must_change_password' => true]);

            return $password;
        });
    }
}
