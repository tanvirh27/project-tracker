import { create } from 'zustand';
import api, { getCsrfCookie } from '../api/axios';

const useAuthStore = create((set) => ({
    user: null,
    loading: true,

    init: async () => {
        try {
            const { data } = await api.get('/user');
            set({ user: data, loading: false });
        } catch {
            set({ user: null, loading: false });
        }
    },

    // Returns the name of the workspace joined via the invite, if any.
    register: async (name, email, password, passwordConfirmation, inviteToken = null) => {
        await getCsrfCookie();
        const { data } = await api.post('/register', {
            name,
            email,
            password,
            password_confirmation: passwordConfirmation,
            invite_token: inviteToken,
        });
        const { joined_workspace: joined, ...user } = data;
        set({ user });
        return joined;
    },

    setUser: (user) => set({ user }),

    login: async (email, password, remember = false) => {
        await getCsrfCookie();
        const { data } = await api.post('/login', { email, password, remember });
        set({ user: data });
    },

    logout: async () => {
        await api.post('/logout');
        set({ user: null });
    },
}));

export default useAuthStore;
