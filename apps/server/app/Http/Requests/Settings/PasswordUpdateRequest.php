<?php

namespace App\Http\Requests\Settings;

use App\Concerns\PasswordValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class PasswordUpdateRequest extends FormRequest
{
    use PasswordValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $firstTimeSetup = (bool) $this->user()?->must_change_password;

        return [
            'current_password' => $firstTimeSetup
                ? ['nullable', 'string', 'current_password']
                : $this->currentPasswordRules(),
            'password' => $firstTimeSetup
                ? $this->passwordRules()
                : [...$this->passwordRules(), 'different:current_password'],
        ];
    }
}
