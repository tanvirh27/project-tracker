<?php

namespace App\Http\Requests;

use App\Models\Goal;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title'       => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_date'  => ['required', 'date'],
            'deadline'    => ['required', 'date', 'after_or_equal:start_date'],
            'priority'     => ['sometimes', Rule::in(Goal::PRIORITIES)],
            'is_milestone' => ['sometimes', 'boolean'],
        ];
    }
}
