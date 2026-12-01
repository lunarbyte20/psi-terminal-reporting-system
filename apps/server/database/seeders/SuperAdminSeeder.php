<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use Illuminate\Database\Seeder;
use RuntimeException;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        if (User::role(Role::SuperAdmin->value)->exists()) {
            $this->command?->info('A Super Admin account already exists. No account was changed.');

            return;
        }

        if ($this->command === null) {
            throw new RuntimeException('Run this seeder from php artisan db:seed so the Super Admin password can be entered privately.');
        }

        if ($this->command->call('psi:bootstrap-admin', ['--super-admin' => true]) !== 0) {
            throw new RuntimeException('The Super Admin account was not created. Correct the input and run php artisan db:seed again.');
        }
    }
}
