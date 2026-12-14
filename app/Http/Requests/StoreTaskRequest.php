<?php

namespace App\Http\Requests;

use App\Models\Task;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTaskRequest extends FormRequest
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
            'deadline'    => ['required', 'date'],
            'estimate_minutes' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'priority'    => [Rule::in(Task::PRIORITIES)],
            'category_id' => ['nullable', 'exists:categories,id'],
            'order'       => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
