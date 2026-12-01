<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use Illuminate\Console\Command;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Spatie\Permission\Models\Role as RoleModel;

/**
 * Creates the first account for an admin role through a private terminal prompt, so no email or
 * password for a real person is ever stored in the repository.
 */
class BootstrapAdmin extends Command
{
    protected $signature = 'psi:bootstrap-admin {--super-admin : Create the first Super Admin account}';

    protected $description = 'Create the first Operations Admin or Super Admin through a private terminal prompt';

    public function handle(): int
    {
        $role = $this->option('super-admin') ? Role::SuperAdmin : Role::Admin;
        if (User::role($role->value)->exists()) {
            $this->error("A {$role->label()} account already exists.");

            return self::FAILURE;
        }

        $name = trim((string) $this->ask('Full name'));
        $email = mb_strtolower(trim((string) $this->ask('Email address')));
        $password = $this->secret('Password (hidden)');
        $confirmation = $this->secret('Confirm password (hidden)');

        $validation = Validator::make([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'password_confirmation' => $confirmation,
        ], [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->letters()->numbers()->symbols()],
        ]);

        if ($validation->fails()) {
            foreach ($validation->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        try {
            $created = DB::transaction(function () use ($name, $email, $password, $role): bool {
                $assignment = RoleModel::query()->where('name', $role->value)->where('guard_name', 'web')
                    ->lockForUpdate()->firstOrFail();
                if (User::role($assignment)->exists()) {
                    return false;
                }

                $user = User::query()->create(['name' => $name, 'email' => $email, 'password' => $password]);
                $user->forceFill(['email_verified_at' => now()])->save();
                $user->assignRole($assignment);
                activity('User')->performedOn($user)
                    ->withProperties(['before' => null, 'after' => ['role' => $role->value]])
                    ->log('account.bootstrapped');

                return true;
            });
        } catch (UniqueConstraintViolationException) {
            $this->error('An account already uses that email address.');

            return self::FAILURE;
        }

        if (! $created) {
            $this->error("A {$role->label()} account already exists.");

            return self::FAILURE;
        }

        $this->info("{$role->label()} account created. Sign in with the email and password you entered.");

        return self::SUCCESS;
    }
}
