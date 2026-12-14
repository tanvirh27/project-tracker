import { create } from 'zustand';

// Promise-based replacement for window.confirm, rendered by <ConfirmDialog />.
// Usage: if (!(await confirm({ title, message, confirmLabel, tone: 'danger' }))) return;
const useConfirmStore = create((set, get) => ({
    request: null,
    open(options) {
        get().request?.resolve(false); // a newer request cancels an open one
        return new Promise((resolve) => set({ request: { ...options, resolve } }));
    },
    close(result) {
        get().request?.resolve(result);
        set({ request: null });
    },
}));

export const confirm = (options) => useConfirmStore.getState().open(options);
export default useConfirmStore;
