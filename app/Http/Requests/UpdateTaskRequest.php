<?php

namespace App\Http\Requests;

use App\Models\Task;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTaskRequest extends FormRequest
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
            'deadline'    => ['sometimes', 'date'],
            'estimate_minutes' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10000'],
            'priority'    => ['sometimes', Rule::in(Task::PRIORITIES)],
            'category_id' => ['sometimes', 'nullable', 'exists:categories,id'],
            'is_done'     => ['sometimes', 'boolean'],
            'order'       => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
