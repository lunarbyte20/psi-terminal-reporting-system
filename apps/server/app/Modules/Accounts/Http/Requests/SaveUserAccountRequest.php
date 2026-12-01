<?php

namespace App\Modules\Accounts\Http\Requests;

use App\Models\User;
use App\Modules\Accounts\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class SaveUserAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        if (! Gate::allows('manage-accounts')) {
            return false;
        }

        $allowed = Role::manageableBy($this->user());
        $targetUser = $this->route('user');
        if ($targetUser instanceof User) {
            $existingRole = $targetUser->primaryRole();
            if ($existingRole === null || ! in_array($existingRole, $allowed, true)) {
                return false;
            }
        }

        $requestedRole = is_string($this->input('role')) ? Role::tryFrom($this->input('role')) : null;
        if ($requestedRole !== null && ! in_array($requestedRole, $allowed, true)) {
            return false;
        }

        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $user = $this->route('user');
        $allowedRoles = array_map(fn (Role $role) => $role->value, Role::manageableBy($this->user()));

        $creating = ! ($user instanceof User);

        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user instanceof User ? $user->id : null)],
            'role' => ['required', Rule::in($allowedRoles)],
            'supervisor_id' => ['nullable', 'integer', Rule::requiredIf($this->input('role') === Role::Supervisor->value)],
            'password_mode' => $creating ? ['nullable', 'string', Rule::in(['auto', 'manual'])] : ['prohibited'],
            'password' => $creating
                ? ['nullable', Rule::requiredIf($this->input('password_mode') === 'manual'), 'string', Password::default(), 'confirmed']
                : ['prohibited'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.unique' => __('Another account already uses this email address.'),
            'supervisor_id.required' => __('Choose the supervisor record this account belongs to.'),
            'password.required' => __('Enter a temporary password or switch to Auto-generate.'),
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }
    }
}
