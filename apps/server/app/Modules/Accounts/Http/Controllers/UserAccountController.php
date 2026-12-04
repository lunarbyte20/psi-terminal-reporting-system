<?php

namespace App\Modules\Accounts\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Accounts\Actions\IssueTemporaryPassword;
use App\Modules\Accounts\Actions\SaveUserAccount;
use App\Modules\Accounts\Actions\SetAccountStatus;
use App\Modules\Accounts\Enums\Role;
use App\Modules\Accounts\Http\Requests\ListUserAccountsRequest;
use App\Modules\Accounts\Http\Requests\ResetUserPasswordRequest;
use App\Modules\Accounts\Http\Requests\SaveUserAccountRequest;
use App\Modules\Accounts\Http\Requests\SetAccountStatusRequest;
use App\Modules\Terminals\Models\Supervisor;
use App\Support\Http\ReturnUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UserAccountController extends Controller
{
    public function index(ListUserAccountsRequest $request): Response
    {
        $filters = $request->filters();
        $search = addcslashes($filters['q'], '%_\\');
        $allowedRoleValues = array_map(fn (Role $role) => $role->value, Role::manageableBy($request->user()));

        $users = User::query()
            ->select(['id', 'name', 'email', 'deactivated_at', 'must_change_password'])
            ->with(['roles:id,name', 'supervisor:id,user_id,name'])
            ->role($allowedRoleValues)
            ->when($filters['q'] !== '', fn ($query) => $query->where(fn ($inner) => $inner
                ->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%")))
            ->when($filters['role'] !== 'all', fn ($query) => $query->role($filters['role']))
            ->when($filters['status'] === 'active', fn ($query) => $query->whereNull('deactivated_at'))
            ->when($filters['status'] === 'inactive', fn ($query) => $query->whereNotNull('deactivated_at'))
            ->orderBy('name')->orderBy('id')
            ->paginate(25)->withQueryString()
            ->through(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->primaryRole()?->label(),
                'supervisor' => $user->supervisor?->name,
                'active' => $user->isActive(),
                'awaiting_first_sign_in' => $user->must_change_password,
                'is_self' => $user->is($request->user()),
            ]);

        return Inertia::render('admin/users/index', [
            'filters' => $filters,
            'roles' => Role::optionsFor($request->user()),
            'users' => $users,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('manage-accounts');
        $actor = $request->user();
        $canManageSupervisors = in_array(Role::Supervisor, Role::manageableBy($actor), true);
        $supervisors = $canManageSupervisors ? $this->supervisorOptions(null) : [];
        $requestedSupervisorId = $request->integer('supervisor_id') ?: null;
        $preselectedSupervisorId = $requestedSupervisorId !== null && collect($supervisors)->contains('id', $requestedSupervisorId)
            ? $requestedSupervisorId
            : null;

        return Inertia::render('admin/users/form', [
            'account' => null,
            'roles' => Role::optionsFor($actor),
            'supervisors' => $supervisors,
            'preselectedSupervisorId' => $preselectedSupervisorId,
            'temporaryPassword' => null,
        ]);
    }

    public function store(SaveUserAccountRequest $request, SaveUserAccount $action): RedirectResponse
    {
        $manualPassword = $request->input('password_mode') === 'manual'
            ? $request->string('password')->toString()
            : null;
        $result = $action->execute(
            $request->user(), null, $request->string('name')->toString(), $request->string('email')->toString(),
            Role::from($request->string('role')->toString()), $request->integer('supervisor_id') ?: null, $manualPassword,
        );
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Account created. Share the one-time password shown on this page.')]);

        return to_route('admin.users.edit', $result['user'])
            ->with('temporaryPassword', $result['temporary_password'])
            ->with('temporaryPasswordFor', $result['user']->id);
    }

    public function edit(User $user): Response
    {
        Gate::authorize('manage-accounts');
        $actor = request()->user();
        $allowed = Role::manageableBy($actor);
        $targetRole = $user->primaryRole();
        abort_unless($targetRole !== null && in_array($targetRole, $allowed, true), 403);
        $canManageSupervisors = in_array(Role::Supervisor, $allowed, true);

        return Inertia::render('admin/users/form', [
            'account' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $targetRole->value,
                'supervisor_id' => $user->supervisor()->value('id'),
                'active' => $user->isActive(),
                'awaiting_first_sign_in' => $user->must_change_password,
                'is_self' => $user->is($actor),
            ],
            'roles' => Role::optionsFor($actor),
            'supervisors' => $canManageSupervisors ? $this->supervisorOptions($user) : [],
            'temporaryPassword' => (int) session('temporaryPasswordFor') === $user->id ? session('temporaryPassword') : null,
        ]);
    }

    public function update(SaveUserAccountRequest $request, User $user, SaveUserAccount $action): RedirectResponse
    {
        $action->execute(
            $request->user(), $user, $request->string('name')->toString(), $request->string('email')->toString(),
            Role::from($request->string('role')->toString()), $request->integer('supervisor_id') ?: null,
        );
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Account changes saved.')]);

        return to_route('admin.users.edit', $user);
    }

    public function status(SetAccountStatusRequest $request, User $user, SetAccountStatus $action): RedirectResponse
    {
        $active = $request->boolean('active');
        $action->execute($request->user(), $user, $active);
        Inertia::flash('toast', ['type' => 'success', 'message' => $active ? 'Account reactivated.' : 'Account deactivated and signed out.']);

        return back();
    }

    public function resetPassword(ResetUserPasswordRequest $request, User $user, IssueTemporaryPassword $action): RedirectResponse
    {
        $manualPassword = $request->input('mode') === 'manual'
            ? $request->string('password')->toString()
            : null;
        $password = $action->execute($request->user(), $user, $manualPassword);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Password reset. Share the new one-time password shown on this page.')]);

        $redirectTo = $request->filled('return_to')
            ? ReturnUrl::within($request->input('return_to'), '/admin/supervisors', route('admin.users.edit', $user, false))
            : route('admin.users.edit', $user, false);

        return redirect($redirectTo)
            ->with('temporaryPassword', $password)
            ->with('temporaryPasswordFor', $user->id);
    }

    /** @return list<array{id: int, name: string}> */
    private function supervisorOptions(?User $user): array
    {
        return array_values(Supervisor::query()->active()
            ->where(fn ($query) => $query->whereNull('user_id')->when($user !== null, fn ($inner) => $inner->orWhere('user_id', $user?->id)))
            ->orderBy('name')->limit(200)->get(['id', 'name'])
            ->map(fn (Supervisor $supervisor) => ['id' => $supervisor->id, 'name' => $supervisor->name])->all());
    }
}
