<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    /** @use HasFactory<\Database\Factories\TaskFactory> */
    use HasFactory;

    public const PRIORITIES = ['low', 'medium', 'high'];

    protected $fillable = [
        'goal_id', 'category_id', 'title', 'description',
        'deadline', 'estimate_minutes', 'priority', 'is_done', 'completed_at', 'order',
    ];

    protected $attributes = ['priority' => 'medium'];

    protected function casts(): array
    {
        return [
            'deadline'     => 'date',
            'is_done'      => 'boolean',
            'completed_at' => 'datetime',
            'estimate_minutes' => 'integer',
        ];
    }

    public function goal(): BelongsTo
    {
        return $this->belongsTo(Goal::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }
}
