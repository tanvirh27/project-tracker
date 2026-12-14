<?php

namespace App\Http\Requests;

use App\Models\Goal;
use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $goalDeadline = ['required', 'date', 'after_or_equal:start_date'];
        if ($this->filled('end_date')) {
            $goalDeadline[] = 'before_or_equal:end_date';
        }

        return [
            'name'        => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'category'    => ['nullable', Rule::in(Project::CATEGORIES)],
            'color'       => ['sometimes', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'start_date'  => ['required', 'date'],
            'end_date'    => ['nullable', 'date', 'after_or_equal:start_date'],
            'status'      => ['sometimes', 'in:active,on_hold,completed,archived'],

            // Optional goals created together with the project (project creation wizard)
            'goals'                => ['sometimes', 'array', 'max:50'],
            'goals.*.title'        => ['required', 'string', 'max:255'],
            'goals.*.deadline'     => $goalDeadline,
            'goals.*.priority'     => ['sometimes', Rule::in(Goal::PRIORITIES)],
            'goals.*.is_milestone' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'goals.*.title.required'           => 'Every goal needs a title.',
            'goals.*.deadline.required'        => 'Every goal needs a deadline.',
            'goals.*.deadline.after_or_equal'  => 'Goal deadlines must be on or after the project start date.',
            'goals.*.deadline.before_or_equal' => 'Goal deadlines must be on or before the project end date.',
        ];
    }
}
