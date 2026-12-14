import React from 'react';

// Le Kathuriya badge colours: completed = new (green), in progress = popular (orange),
// overdue = sale (red), neutral states = tint.
const styles = {
    // project statuses
    active:      'bg-brand text-on-brand',
    completed:   'bg-new text-on-badge',
    archived:    'bg-tint text-ink',
    on_hold:     'bg-popular text-on-badge',
    // goal statuses
    not_started: 'bg-tint text-ink',
    in_progress: 'bg-popular text-on-badge',
    overdue:     'bg-sale text-on-sale font-semibold',
};

export default function StatusBadge({ status }) {
    const label = status.replace(/_/g, ' ');
    return (
        <span className={`inline-flex shrink-0 items-center rounded-pill px-3 py-1 text-xs font-semibold capitalize ${styles[status] ?? 'bg-tint text-ink'}`}>
            {label}
        </span>
    );
}
