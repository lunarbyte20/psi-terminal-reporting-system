<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('roles')->insertOrIgnore([
            'name' => 'accounting_staff',
            'guard_name' => 'web',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        app()['cache']->forget(config('permission.cache.key'));
    }

    public function down(): void
    {
        $role = DB::table('roles')->where('name', 'accounting_staff')->where('guard_name', 'web');
        if (DB::table('model_has_roles')->whereIn('role_id', (clone $role)->select('id'))->exists()) {
            throw new RuntimeException('Accounting Staff accounts are assigned. Preserve their assignments before rolling back this role.');
        }

        $role->delete();
        app()['cache']->forget(config('permission.cache.key'));
    }
};
