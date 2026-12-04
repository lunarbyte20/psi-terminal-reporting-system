<?php

namespace App\Modules\Terminals\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Terminals\Actions\SaveSupervisor;
use App\Modules\Terminals\Actions\SetRecordArchived;
use App\Modules\Terminals\Http\Requests\ListRecordsRequest;
use App\Modules\Terminals\Http\Requests\SaveSupervisorRequest;
use App\Modules\Terminals\Http\Requests\SetArchivedRequest;
use App\Modules\Terminals\Models\Supervisor;
use App\Modules\Terminals\Models\Terminal;
use App\Modules\Terminals\Support\ArchiveFilter;
use App\Support\Http\ReturnUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SupervisorController extends Controller
{
    public function index(ListRecordsRequest $request): Response
    {
        $filters = $request->filters();

        return Inertia::render('admin/supervisors/index', [
            'filters' => $filters,
            'supervisors' => ArchiveFilter::apply(Supervisor::query(), $filters['status'], $filters['q'])
                ->select(['id', 'name', 'phone', 'user_id', 'archived_at'])
                ->withCount(['terminals' => fn ($query) => $query->whereNull('archived_at')])
                ->with('user:id,email')
                ->orderBy('name')->orderBy('id')
                ->paginate(25)->withQueryString(),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('administer');

        return Inertia::render('admin/supervisors/form', [
            'supervisor' => null,
            'terminals' => $this->terminalOptions(),
            'assignedTerminalIds' => [],
            'account' => null,
        ]);
    }

    public function store(SaveSupervisorRequest $request, SaveSupervisor $action): RedirectResponse
    {
        $supervisor = $action->execute($request->user(), null, $request->string('name')->toString(), $request->input('phone'), $request->terminalIds());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Supervisor added.']);

        return to_route('admin.supervisors.show', $supervisor);
    }

    public function show(Request $request, Supervisor $supervisor): Response
    {
        Gate::authorize('administer');
        $supervisor->load(['user:id,name,email,deactivated_at,must_change_password', 'user.roles:id,name']);
        $linkedUser = $supervisor->user;

        $temporaryPassword = $linkedUser !== null && (int) session('temporaryPasswordFor') === $linkedUser->id
            ? session('temporaryPassword')
            : null;

        return Inertia::render('admin/supervisors/show', [
            'supervisor' => [
                'id' => $supervisor->id,
                'name' => $supervisor->name,
                'phone' => $supervisor->phone,
                'archived' => $supervisor->archived_at !== null,
                'account' => $linkedUser === null ? null : [
                    'id' => $linkedUser->id,
                    'name' => $linkedUser->name,
                    'email' => $linkedUser->email,
                    'role' => $linkedUser->primaryRole()?->value,
                    'supervisor_id' => $supervisor->id,
                    'active' => $linkedUser->isActive(),
                    'awaiting_first_sign_in' => $linkedUser->must_change_password,
                    'is_self' => $linkedUser->is($request->user()),
                ],
            ],
            'canManageAccount' => Gate::allows('manage-accounts'),
            ...($temporaryPassword !== null ? ['temporaryPassword' => $temporaryPassword] : []),
            'terminals' => $supervisor->terminals()
                ->select(['id', 'name', 'location', 'archived_at'])
                ->orderByRaw('archived_at is not null')->orderBy('name')
                ->limit(100)->get(),
        ]);
    }

    public function edit(Request $request, Supervisor $supervisor): Response
    {
        Gate::authorize('administer');
        $supervisor->load('user:id,email');

        return Inertia::render('admin/supervisors/form', [
            'supervisor' => $supervisor->only(['id', 'name', 'phone']),
            'terminals' => $this->terminalOptions(),
            'assignedTerminalIds' => $supervisor->terminals()->active()->orderBy('id')->pluck('id'),
            'account' => $supervisor->user?->only(['id', 'email']),
            // Save and Cancel return to where Edit was clicked: the list (with its filters) or this supervisor's page.
            'returnTo' => ReturnUrl::within($request->query('return'), '/admin/supervisors', route('admin.supervisors.show', $supervisor, false)),
        ]);
    }

    public function update(SaveSupervisorRequest $request, Supervisor $supervisor, SaveSupervisor $action): RedirectResponse
    {
        $action->execute($request->user(), $supervisor, $request->string('name')->toString(), $request->input('phone'), $request->terminalIds());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Supervisor changes saved.']);

        return redirect(ReturnUrl::within($request->input('return_to'), '/admin/supervisors', route('admin.supervisors.show', $supervisor, false)));
    }

    public function archive(SetArchivedRequest $request, Supervisor $supervisor, SetRecordArchived $action): RedirectResponse
    {
        $archived = $request->boolean('archived');
        $action->execute($request->user(), $supervisor, $archived);
        Inertia::flash('toast', ['type' => 'success', 'message' => $archived ? 'Supervisor archived. Past reports keep their name.' : 'Supervisor restored.']);

        return back();
    }

    /**
     * Every active terminal with its current supervisor, for the form's
     * terminal checklist (a few dozen rows, filtered in the browser).
     *
     * @return list<array{id: int, name: string, location: string|null, supervisor_id: int|null, supervisor: string|null}>
     */
    private function terminalOptions(): array
    {
        return array_values(Terminal::query()->active()
            ->with('supervisor:id,name')
            ->orderBy('name')
            ->limit(500)
            ->get(['id', 'name', 'location', 'supervisor_id'])
            ->map(fn (Terminal $terminal) => [
                'id' => $terminal->id,
                'name' => $terminal->name,
                'location' => $terminal->location,
                'supervisor_id' => $terminal->supervisor_id,
                'supervisor' => $terminal->supervisor?->name,
            ])
            ->all());
    }
}
