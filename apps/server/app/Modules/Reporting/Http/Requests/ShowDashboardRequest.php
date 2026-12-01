<?php

namespace App\Modules\Reporting\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** The shared sign-in destination validates filters before dispatching to the right workspace. */
class ShowDashboardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'week' => ['nullable', 'integer'],
            'period' => ['nullable', 'in:week,month'],
            'month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
        ];
    }
}
