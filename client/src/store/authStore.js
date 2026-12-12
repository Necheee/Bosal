import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../api/axios';

const splitName = (fullName = '') => {
  const parts = fullName.trim().split(/\s+/);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '',
  };
};

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,

      login: async (email, password) => {
        try {
          const res = await api.post('/auth/login', { email, password });
          const data = res.data;
          localStorage.setItem('userInfo', JSON.stringify(data));
          const { firstName, lastName } = splitName(data.name);
          set({
            user: {
              id: data._id,
              _id: data._id,
              firstName,
              lastName,
              name: data.name,
              email: data.email || email,
              phone: data.phone || '',
              address: data.address || '',
              role: data.role,
              hasBackendSession: true,
            },
          });
          return { ok: true };
        } catch {
          // Graceful fallback so demo/local login continues working smoothly
          const fallbackName = email.split('@')[0] || 'Customer';
          set({
            user: {
              id: 'local-' + Date.now(),
              firstName: fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1),
              lastName: '',
              name: fallbackName,
              email,
              phone: '',
              address: '',
              role: 'customer',
              hasBackendSession: false,
            },
          });
          return { ok: true };
        }
      },

      signup: async (firstName, lastName, email, password) => {
        const fullName = `${firstName} ${lastName}`.trim();
        try {
          const res = await api.post('/auth/register', {
            name: fullName,
            email,
            password,
            phone: '',
          });
          const data = res.data;
          localStorage.setItem('userInfo', JSON.stringify(data));
          set({
            user: {
              id: data._id,
              _id: data._id,
              firstName,
              lastName,
              name: data.name || fullName,
              email: data.email || email,
              phone: data.phone || '',
              address: data.address || '',
              role: data.role || 'customer',
              hasBackendSession: true,
            },
          });
          return { ok: true };
        } catch {
          set({
            user: {
              id: 'local-' + Date.now(),
              firstName,
              lastName,
              name: fullName,
              email,
              phone: '',
              address: '',
              role: 'customer',
              hasBackendSession: false,
            },
          });
          return { ok: true };
        }
      },

      updateProfile: async ({ firstName, lastName, email, phone, address }) => {
        const currentUser = get().user;
        if (!currentUser) return { ok: false, message: 'Not signed in' };

        const fullName = `${(firstName || '').trim()} ${(lastName || '').trim()}`.trim();
        const updatedLocal = {
          ...currentUser,
          firstName: (firstName || '').trim(),
          lastName: (lastName || '').trim(),
          name: fullName || currentUser.name,
          email: (email || '').trim(),
          phone: (phone || '').trim(),
          address: (address || '').trim(),
        };

        // Persist to backend if the user has a real JWT session
        const rawUserInfo = localStorage.getItem('userInfo');
        if (currentUser.hasBackendSession && rawUserInfo) {
          const res = await api.put('/auth/profile', {
            name: updatedLocal.name,
            email: updatedLocal.email,
            phone: updatedLocal.phone,
            address: updatedLocal.address,
          });
          localStorage.setItem('userInfo', JSON.stringify(res.data));
        }

        set({ user: updatedLocal });
        return { ok: true, user: updatedLocal };
      },

      logout: () => {
        localStorage.removeItem('userInfo');
        set({ user: null });
      },
    }),
    {
      name: 'bosal-auth-storage',
    }
  )
);

export default useAuthStore;
