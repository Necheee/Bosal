import { create } from 'zustand';

let nextId = 1;

const useToastStore = create((set) => ({
  toasts: [],

  addToast: ({ type = 'info', title = '', message, duration = 4500 }) => {
    const id = nextId++;
    set((state) => ({
      toasts: [...state.toasts, { id, type, title, message }],
    }));

    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, duration);
    }

    return id;
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

export const toast = {
  success: (message, title = 'Success') =>
    useToastStore.getState().addToast({ type: 'success', title, message }),
  error: (message, title = 'Something went wrong') =>
    useToastStore.getState().addToast({ type: 'error', title, message, duration: 5500 }),
  warning: (message, title = 'Notice') =>
    useToastStore.getState().addToast({ type: 'warning', title, message, duration: 5000 }),
  info: (message, title = 'Info') =>
    useToastStore.getState().addToast({ type: 'info', title, message }),
};

export default useToastStore;
