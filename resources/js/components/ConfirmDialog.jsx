import React, { useEffect, useRef } from 'react';
import useConfirmStore from '../store/confirmStore';

const ICONS = {
    danger: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />,
    default: <path d="M5 12l5 5L20 7" />,
};

// Native <dialog> gives us the focus trap, Esc-to-close and inert background for free.
export default function ConfirmDialog() {
    const request = useConfirmStore((s) => s.request);
    const close = useConfirmStore((s) => s.close);
    const ref = useRef(null);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (request && !dialog.open) dialog.showModal();
        if (!request && dialog.open) dialog.close();
    }, [request]);

    const tone = request?.tone === 'danger' ? 'danger' : 'default';

    return (
        <dialog
            ref={ref}
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            onCancel={(e) => { e.preventDefault(); close(false); }}
            onClick={(e) => { if (e.target === ref.current) close(false); }}
            className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-lg bg-surface-raised p-0 text-ink shadow-soft ring-1 ring-line backdrop:bg-[#252b37]/50 backdrop:backdrop-blur-[2px]"
        >
            {request && (
                <div className="flex flex-col gap-6 p-7">
                    <div className="flex gap-4">
                        <span
                            aria-hidden="true"
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-pill ${tone === 'danger' ? 'bg-sale text-on-sale' : 'bg-new text-on-badge'}`}
                        >
                            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                {ICONS[tone]}
                            </svg>
                        </span>
                        <div className="min-w-0">
                            <h2 id="confirm-title" className="text-xl font-semibold leading-snug">{request.title}</h2>
                            {request.message && (
                                <p id="confirm-message" className="mt-1.5 leading-relaxed text-ink-muted">{request.message}</p>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={() => close(false)}
                            className="min-h-12 rounded-pill px-6 font-semibold ring-1 ring-line hover:bg-tint"
                        >
                            {request.cancelLabel ?? 'Cancel'}
                        </button>
                        <button
                            type="button"
                            onClick={() => close(true)}
                            className={`min-h-12 rounded-pill px-6 font-semibold hover:opacity-90 ${tone === 'danger' ? 'bg-sale text-on-sale' : 'bg-ink text-surface'}`}
                        >
                            {request.confirmLabel ?? 'Confirm'}
                        </button>
                    </div>
                </div>
            )}
        </dialog>
    );
}
