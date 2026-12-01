<?php

namespace App\Modules\Accounts\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class ResetUserPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manage-accounts');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'mode' => ['nullable', 'string', Rule::in(['auto', 'manual'])],
            'password' => [
                'nullable',
                Rule::requiredIf($this->input('mode') === 'manual'),
                'string',
                Password::default(),
                'confirmed',
            ],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'password.required' => __('Enter a temporary password or switch to Auto-generate.'),
        ];
    }
}
