<?php

namespace App\Http\Requests;

use App\Models\Goal;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateGoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title'       => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'start_date'  => ['sometimes', 'date'],
            'deadline'    => ['sometimes', 'date', 'after_or_equal:start_date'],
            'priority'     => ['sometimes', Rule::in(Goal::PRIORITIES)],
            'is_milestone' => ['sometimes', 'boolean'],
        ];
    }
}
