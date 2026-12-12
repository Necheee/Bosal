import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../api/axios';

let inflightPromise = null;

const useMenuStore = create(
  persist(
    (set, get) => ({
      menuItems: [],
      categories: ['All'],
      featuredDishes: [],
      isLoading: false,
      lastFetchedAt: 0,

      fetchMenuData: async (force = false) => {
        const state = get();
        // Avoid duplicate concurrent fetches
        if (inflightPromise && !force) {
          return inflightPromise;
        }

        // Only show loading skeleton when there is no cached data yet
        if (state.menuItems.length === 0) {
          set({ isLoading: true });
        }

        inflightPromise = Promise.all([
          api.get('/menu'),
          api.get('/menu/categories'),
          api.get('/menu/featured'),
        ])
          .then(([menuRes, catRes, featuredRes]) => {
            const items = menuRes.data || [];
            const cats = ['All', ...(catRes.data || []).map((c) => c.name)];
            const featured =
              featuredRes.data && featuredRes.data.length > 0
                ? featuredRes.data
                : items.slice(0, 3);

            set({
              menuItems: items,
              categories: cats,
              featuredDishes: featured,
              isLoading: false,
              lastFetchedAt: Date.now(),
            });
          })
          .catch((err) => {
            console.error('Failed to fetch menu data:', err);
            set({ isLoading: false });
          })
          .finally(() => {
            inflightPromise = null;
          });

        return inflightPromise;
      },
    }),
    {
      name: 'bosal-menu-cache',
      partialize: (state) => ({
        menuItems: state.menuItems,
        categories: state.categories,
        featuredDishes: state.featuredDishes,
        lastFetchedAt: state.lastFetchedAt,
      }),
    }
  )
);

export default useMenuStore;
