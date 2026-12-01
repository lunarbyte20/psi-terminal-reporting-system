<?php

namespace Tests\Feature\Accounts;

use App\Models\User;
use App\Modules\Accounts\Actions\SetAccountStatus;
use App\Modules\Accounts\Enums\Role;
use App\Modules\Terminals\Models\Supervisor;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;
use Tests\Concerns\CreatesPsiRecords;
use Tests\TestCase;

class UserAccountTest extends TestCase
{
    use CreatesPsiRecords, RefreshDatabase;

    public function test_operations_admin_creates_a_supervisor_account_with_a_one_time_password(): void
    {
        $admin = $this->userWithRole(Role::Admin);
        $supervisor = Supervisor::query()->create(['name' => 'Rhoda Maquiling']);

        $response = $this->actingAs($admin)->post(route('admin.users.store'), [
            'name' => 'Rhoda Maquiling',
            'email' => ' Rhoda@Example.com ',
            'role' => Role::Supervisor->value,
            'supervisor_id' => $supervisor->id,
        ]);

        $account = User::query()->where('email', 'rhoda@example.com')->firstOrFail();
        $response->assertRedirect(route('admin.users.edit', $account));
        $password = session('temporaryPassword');

        $this->assertIsString($password);
        $this->assertTrue(Hash::check($password, $account->password));
        $this->assertTrue($account->must_change_password);
        $this->assertSame(Role::Supervisor, $account->primaryRole());
        $this->assertSame($account->id, $supervisor->fresh()?->user_id);
        $this->assertDatabaseHas('activity_log', ['event' => null, 'description' => 'account.created', 'subject_id' => $account->id]);
        $this->assertStringNotContainsString($password, (string) json_encode(Activity::query()->get()->toArray()));

        $this->get(route('admin.users.edit', $account))
            ->assertInertia(fn (Assert $page) => $page->component('admin/users/form')->where('temporaryPassword', $password));
    }

    public function test_creating_an_account_supports_manual_temporary_password(): void
    {
        $super = $this->userWithRole(Role::SuperAdmin);

        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Manual Account',
            'email' => 'manual@example.test',
            'role' => Role::Coo->value,
            'password_mode' => 'manual',
            'password' => 'onlyletters',
            'password_confirmation' => 'onlyletters',
        ])->assertSessionHasErrors('password');

        $this->assertDatabaseMissing('users', ['email' => 'manual@example.test']);

        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Manual Account',
            'email' => 'manual@example.test',
            'role' => Role::Coo->value,
            'password_mode' => 'manual',
            'password' => 'ManualPass2026!',
            'password_confirmation' => 'ManualPass2026!',
        ])->assertRedirect();

        $account = User::query()->where('email', 'manual@example.test')->firstOrFail();
        $this->assertSame('ManualPass2026!', session('temporaryPassword'));
        $this->assertTrue(Hash::check('ManualPass2026!', $account->password));
        $this->assertTrue($account->must_change_password);
        $this->assertStringNotContainsString('ManualPass2026!', (string) json_encode(Activity::query()->get()->toArray()));
    }

    public function test_a_new_account_must_replace_its_temporary_password_first(): void
    {
        $user = $this->userWithRole(Role::Ceo);
        $user->forceFill(['must_change_password' => true])->save();

        $this->actingAs($user)->get(route('dashboard'))->assertRedirect(route('security.edit'));
    }

    public function test_supervisor_accounts_need_an_unclaimed_supervisor_record(): void
    {
        $admin = $this->userWithRole(Role::Admin);
        [, $claimed] = $this->supervisorAccount('Pablito Ricio');

        $this->actingAs($admin)->post(route('admin.users.store'), [
            'name' => 'Someone Else', 'email' => 'else@example.com', 'role' => Role::Supervisor->value,
        ])->assertSessionHasErrors('supervisor_id');

        $this->actingAs($admin)->post(route('admin.users.store'), [
            'name' => 'Someone Else', 'email' => 'else@example.com', 'role' => Role::Supervisor->value, 'supervisor_id' => $claimed->id,
        ])->assertSessionHasErrors(['supervisor_id' => 'This supervisor already has a sign-in account.']);

        $this->assertDatabaseMissing('users', ['email' => 'else@example.com']);
    }

    public function test_deactivated_accounts_cannot_sign_in_and_are_signed_out(): void
    {
        $admin = $this->userWithRole(Role::SuperAdmin);
        $manager = $this->userWithRole(Role::GeneralManager, ['email' => 'gm@example.com']);

        $this->actingAs($admin)->post(route('admin.users.status', $manager), ['active' => false])->assertRedirect();
        $this->assertNotNull($manager->fresh()?->deactivated_at);

        $this->actingAs($manager->fresh())->get(route('dashboard'))->assertRedirect(route('login'));
        $this->assertGuest();

        $this->post(route('login.store'), ['email' => 'gm@example.com', 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_super_admin_cannot_lock_themselves_out(): void
    {
        $admin = $this->userWithRole(Role::SuperAdmin);

        $this->actingAs($admin)->post(route('admin.users.status', $admin), ['active' => false])->assertSessionHasErrors('status');
        $this->actingAs($admin)->post(route('admin.users.reset-password', $admin))->assertSessionHasErrors('password');
        $this->actingAs($admin)->put(route('admin.users.update', $admin), [
            'name' => $admin->name, 'email' => $admin->email, 'role' => Role::Ceo->value,
        ])->assertSessionHasErrors('role');

        $this->assertTrue($admin->fresh()?->isActive());
        $this->assertSame(Role::SuperAdmin, $admin->fresh()?->primaryRole());
    }

    public function test_password_reset_issues_a_new_temporary_password(): void
    {
        $admin = $this->userWithRole(Role::SuperAdmin);
        $coo = $this->userWithRole(Role::Coo);

        $this->actingAs($admin)->post(route('admin.users.reset-password', $coo))->assertRedirect(route('admin.users.edit', $coo));

        $this->assertTrue(Hash::check((string) session('temporaryPassword'), (string) $coo->fresh()?->password));
        $this->assertTrue($coo->fresh()?->must_change_password);
    }

    public function test_super_admin_accounts_cannot_be_reset_from_account_access(): void
    {
        $actor = $this->userWithRole(Role::SuperAdmin);
        $otherSuper = $this->userWithRole(Role::SuperAdmin, ['password' => 'OriginalPass2026!']);

        $this->actingAs($actor)
            ->post(route('admin.users.reset-password', $otherSuper))
            ->assertSessionHasErrors('password');

        $this->assertTrue(Hash::check('OriginalPass2026!', (string) $otherSuper->fresh()?->password));
        $this->assertFalse((bool) $otherSuper->fresh()?->must_change_password);
    }

    public function test_password_reset_supports_manual_temporary_password(): void
    {
        $operations = $this->userWithRole(Role::Admin);
        [$supervisor] = $this->supervisorAccount('Manual Reset Sup');

        $this->actingAs($operations)->post(route('admin.users.reset-password', $supervisor), [
            'mode' => 'manual',
            'password' => '',
            'password_confirmation' => '',
        ])->assertSessionHasErrors('password');

        $this->actingAs($operations)->post(route('admin.users.reset-password', $supervisor), [
            'mode' => 'manual',
            'password' => 'TempPass2026!',
            'password_confirmation' => 'Mismatch2026!',
        ])->assertSessionHasErrors('password');

        $this->actingAs($operations)->post(route('admin.users.reset-password', $supervisor), [
            'mode' => 'manual',
            'password' => 'TempPass2026!',
            'password_confirmation' => 'TempPass2026!',
        ])->assertRedirect(route('admin.users.edit', $supervisor));

        $this->assertSame('TempPass2026!', session('temporaryPassword'));
        $this->assertTrue(Hash::check('TempPass2026!', (string) $supervisor->fresh()?->password));
        $this->assertTrue($supervisor->fresh()?->must_change_password);
        $this->assertStringNotContainsString('TempPass2026!', (string) json_encode(Activity::query()->get()->toArray()));
    }

    public function test_each_account_manager_can_create_and_reset_with_a_manual_temporary_password(): void
    {
        $cases = [
            'super admin' => [Role::SuperAdmin, Role::Coo],
            'operations admin' => [Role::Admin, Role::Supervisor],
            'accounting admin' => [Role::AccountingAdmin, Role::AccountingStaff],
        ];

        foreach ($cases as $label => [$managerRole, $targetRole]) {
            $manager = $this->userWithRole($managerRole);
            $email = str_replace(' ', '.', $label).'@example.test';
            $fields = ['name' => ucwords($label).' Target', 'email' => $email, 'role' => $targetRole->value];
            if ($targetRole === Role::Supervisor) {
                $fields['supervisor_id'] = Supervisor::query()->create(['name' => 'Manual Sup'])->id;
            }

            $this->actingAs($manager)->post(route('admin.users.store'), $fields + [
                'password_mode' => 'manual', 'password' => 'CreatePass2026!', 'password_confirmation' => 'CreatePass2026!',
            ])->assertSessionHasNoErrors()->assertRedirect();

            $account = User::query()->where('email', $email)->firstOrFail();
            $this->assertSame('CreatePass2026!', session('temporaryPassword'), $label);
            $this->assertTrue(Hash::check('CreatePass2026!', $account->password), $label);
            $this->assertSame($targetRole, $account->primaryRole(), $label);

            $this->actingAs($manager)->post(route('admin.users.reset-password', $account), [
                'mode' => 'manual', 'password' => 'ResetPass2026!', 'password_confirmation' => 'ResetPass2026!',
            ])->assertSessionHasNoErrors()->assertRedirect(route('admin.users.edit', $account));

            $this->assertSame('ResetPass2026!', session('temporaryPassword'), $label);
            $this->assertTrue(Hash::check('ResetPass2026!', (string) $account->fresh()?->password), $label);
            $this->assertTrue((bool) $account->fresh()?->must_change_password, $label);

            $this->actingAs($manager)->post(route('admin.users.reset-password', $account), ['mode' => 'auto'])
                ->assertSessionHasNoErrors();
            $generated = session('temporaryPassword');
            $this->assertIsString($generated);
            $this->assertNotSame('ResetPass2026!', $generated, $label);
            $this->assertTrue(Hash::check($generated, (string) $account->fresh()?->password), $label);
        }
    }

    public function test_role_scoped_account_management_boundaries(): void
    {
        foreach ([Role::Ceo, Role::GeneralManager, Role::Coo, Role::AccountingStaff] as $role) {
            $viewer = $this->userWithRole($role);
            $this->actingAs($viewer)->get(route('admin.users.index'))->assertForbidden();
            $this->actingAs($viewer)->post(route('admin.users.store'), [
                'name' => 'X', 'email' => 'x@example.com', 'role' => Role::Admin->value,
            ])->assertForbidden();
        }

        [$supervisorUser] = $this->supervisorAccount();
        $this->actingAs($supervisorUser)->get(route('admin.users.index'))->assertForbidden();

        // Super Admin cannot create Supervisor or Accounting Staff accounts.
        $super = $this->userWithRole(Role::SuperAdmin);
        $unclaimed = Supervisor::query()->create(['name' => 'Unclaimed Sup']);
        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Unclaimed Sup', 'email' => 'sup@example.test', 'role' => Role::Supervisor->value, 'supervisor_id' => $unclaimed->id,
        ])->assertForbidden();
        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Staff', 'email' => 'staff@example.test', 'role' => Role::AccountingStaff->value,
        ])->assertForbidden();

        // Accounting Admin can create Accounting Staff only.
        $accountingAdmin = $this->userWithRole(Role::AccountingAdmin);
        $this->actingAs($accountingAdmin)->post(route('admin.users.store'), [
            'name' => 'Bookkeeper', 'email' => 'bookkeeper@example.test', 'role' => Role::AccountingStaff->value,
        ])->assertRedirect();
        $this->assertSame(Role::AccountingStaff, User::query()->where('email', 'bookkeeper@example.test')->firstOrFail()->primaryRole());
        $this->actingAs($accountingAdmin)->post(route('admin.users.store'), [
            'name' => 'Forbidden Sup', 'email' => 'fsup@example.test', 'role' => Role::Supervisor->value, 'supervisor_id' => $unclaimed->id,
        ])->assertForbidden();
        $this->actingAs($accountingAdmin)->post(route('admin.users.store'), [
            'name' => 'Forbidden Admin', 'email' => 'fadmin@example.test', 'role' => Role::Admin->value,
        ])->assertForbidden();
    }

    public function test_operations_admin_cannot_change_system_access_and_retains_operational_permissions(): void
    {
        $operations = $this->userWithRole(Role::Admin);
        $super = $this->userWithRole(Role::SuperAdmin);

        $this->actingAs($operations)->get(route('admin.terminals.index'))->assertOk();
        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('auth.can.administer', true)
            ->where('auth.can.accessOperations', true)
            ->where('auth.can.manageSystemAccess', false));

        $this->actingAs($operations)->get(route('admin.users.edit', $super))->assertForbidden();
        $this->put(route('admin.users.update', $operations), [
            'name' => $operations->name, 'email' => $operations->email, 'role' => Role::SuperAdmin->value,
        ])->assertForbidden();
        $this->post(route('admin.users.status', $super), ['active' => false])->assertForbidden();
        $this->post(route('admin.users.reset-password', $super))->assertForbidden();
        $this->assertSame(Role::Admin, $operations->fresh()?->primaryRole());
        $this->assertTrue($super->fresh()?->isActive());

        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Second System Administrator',
            'email' => 'second-admin@example.test',
            'role' => Role::SuperAdmin->value,
        ])->assertRedirect();
        $invite = User::query()->where('email', 'second-admin@example.test')->firstOrFail();
        $this->assertSame(Role::SuperAdmin, $invite->primaryRole());
        $this->assertTrue($invite->must_change_password);
    }

    public function test_system_and_accounting_roles_do_not_enter_operations(): void
    {
        $super = $this->userWithRole(Role::SuperAdmin);
        $this->actingAs($super)->post(route('admin.users.store'), [
            'name' => 'Accounting Office',
            'email' => 'accounting@example.test',
            'role' => Role::AccountingAdmin->value,
        ])->assertRedirect();
        $accounting = User::query()->where('email', 'accounting@example.test')->firstOrFail();
        $this->assertSame(Role::AccountingAdmin, $accounting->primaryRole());
        $accounting->forceFill(['must_change_password' => false])->save();

        foreach ([$super, $accounting] as $user) {
            $this->actingAs($user)->get(route('dashboard'))->assertRedirect(route('workspace'));
            $this->get(route('workspace'))->assertInertia(fn (Assert $page) => $page
                ->component('accounts/workspace')
                ->where('auth.can.administer', false)
                ->where('auth.can.accessOperations', false)
                ->where('auth.can.manageSystemAccess', $user->is($super))
                ->where('issueTags', [])
                ->where('notifications', null));

            foreach (['reports.index', 'reports.monthly', 'history.index', 'ridership.index', 'issues.index', 'evaluation.show', 'admin.terminals.index'] as $route) {
                $this->get(route($route))->assertForbidden();
            }
            $this->post(route('admin.supervisors.store'), ['name' => 'Forbidden'])->assertForbidden();
            $this->get(route('dashboard.export', '2026-10'))->assertForbidden();
            $this->post(route('notifications.read-all'))->assertForbidden();
        }

        $this->actingAs($super)->get(route('admin.audit-log'))->assertOk();
        $this->actingAs($accounting)->get(route('admin.audit-log'))->assertForbidden();
        $this->assertDatabaseMissing('supervisors', ['name' => 'Forbidden']);
    }

    public function test_permission_is_rechecked_when_an_account_change_reaches_the_transaction(): void
    {
        $actor = $this->userWithRole(Role::SuperAdmin);
        $target = $this->userWithRole(Role::SuperAdmin);
        $actor->load('roles');
        User::query()->findOrFail($actor->id)->syncRoles([Role::Admin->value]);

        $this->expectException(AuthorizationException::class);
        try {
            app(SetAccountStatus::class)->execute($actor, $target, false);
        } finally {
            $this->assertTrue($target->fresh()?->isActive());
        }
    }

    public function test_first_super_admin_is_bootstrapped_without_changing_the_operations_admin(): void
    {
        $operations = $this->userWithRole(Role::Admin);
        $password = 'Bootstrap-Only-Test-2026!';
        $this->artisan('psi:bootstrap-admin', ['--super-admin' => true])
            ->expectsQuestion('Full name', 'System Owner')
            ->expectsQuestion('Email address', 'OWNER@example.test')
            ->expectsQuestion('Password (hidden)', $password)
            ->expectsQuestion('Confirm password (hidden)', $password)
            ->assertSuccessful();

        $owner = User::query()->where('email', 'owner@example.test')->firstOrFail();
        $this->assertSame(Role::SuperAdmin, $owner->primaryRole());
        $this->assertTrue(Hash::check($password, $owner->password));
        $this->assertSame(Role::Admin, $operations->fresh()?->primaryRole());
        $this->assertDatabaseHas('activity_log', ['description' => 'account.bootstrapped', 'subject_id' => $owner->id]);
        $this->assertStringNotContainsString($password, (string) json_encode(Activity::query()->get()->toArray()));

        $this->artisan('psi:bootstrap-admin', ['--super-admin' => true])->assertFailed();
        $this->assertSame(1, User::role(Role::SuperAdmin->value)->count());
    }
}
