import React from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import ProgressBar from './ProgressBar';
import useProjectStore from '../store/projectStore';
import { confirm } from '../store/confirmStore';

function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function GoalCard({ goal }) {
    const navigate = useNavigate();
    const deleteGoal = useProjectStore((s) => s.deleteGoal);

    async function handleDelete(e) {
        e.stopPropagation();
        const ok = await confirm({ title: `Delete “${goal.title}”?`, message: 'The goal and all of its tasks will be deleted. This can’t be undone.', confirmLabel: 'Delete goal', tone: 'danger' });
        if (ok) deleteGoal(goal.id);
    }

    return (
        <div
            onClick={() => navigate(`/goals/${goal.id}`)}
            className="group relative flex cursor-pointer flex-col gap-3 rounded-lg bg-surface-raised p-5 ring-1 ring-line transition hover:ring-brand"
        >
            {/* delete */}
            <button
                onClick={handleDelete}
                className="absolute right-4 top-4 hidden rounded-pill p-1 text-ink-muted hover:bg-surface-sunk hover:text-red-500 group-hover:flex dark:hover:text-red-400"
                aria-label="Delete goal"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
            </button>

            {/* header */}
            <div className="flex items-start justify-between gap-4 pr-6">
                <h3 className="font-medium text-ink">{goal.title}</h3>
                <StatusBadge status={goal.status} />
            </div>

            {(goal.is_milestone || goal.priority === 'high') && (
                <div className="flex flex-wrap gap-2">
                    {goal.is_milestone && (
                        <span className="inline-flex items-center gap-1.5 rounded-pill bg-ink px-3 py-1 text-xs font-medium text-surface">
                            <span className="h-2 w-2 rotate-45 bg-brand" aria-hidden="true" />Milestone
                        </span>
                    )}
                    {goal.priority === 'high' && (
                        <span className="rounded-pill bg-tint px-3 py-1 text-xs font-medium text-ink">High priority</span>
                    )}
                </div>
            )}

            {goal.description && (
                <p className="line-clamp-2 text-sm text-ink-muted">{goal.description}</p>
            )}

            {/* progress */}
            <div className="space-y-1.5">
                <ProgressBar value={goal.progress} />
                <div className="flex justify-between text-xs text-ink-muted">
                    <span>{goal.progress}% complete</span>
                    <span>Due {formatDate(goal.deadline)}</span>
                </div>
            </div>
        </div>
    );
}
