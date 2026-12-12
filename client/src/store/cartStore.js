import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const getItemId = (item) => item._id || item.id;

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      deliveryFee: 1500, // Fallback fee when no delivery zone is selected yet

      addToCart: (item, quantity = 1, specialInstructions = '') =>
        set((state) => {
          const itemId = getItemId(item);
          const normalizedItem = {
            ...item,
            id: itemId,
            _id: itemId,
            image: item.imageUrl || item.image,
          };

          const existingItemIndex = state.items.findIndex(
            (i) => getItemId(i) === itemId
          );

          if (existingItemIndex !== -1) {
            const newItems = [...state.items];
            newItems[existingItemIndex] = {
              ...newItems[existingItemIndex],
              quantity: newItems[existingItemIndex].quantity + quantity,
              ...(specialInstructions ? { specialInstructions } : {}),
            };
            return { items: newItems };
          }

          return {
            items: [
              ...state.items,
              { ...normalizedItem, quantity, specialInstructions },
            ],
          };
        }),

      removeFromCart: (itemId) =>
        set((state) => ({
          items: state.items.filter((i) => getItemId(i) !== itemId),
        })),

      updateQuantity: (itemId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            getItemId(i) === itemId
              ? { ...i, quantity: Math.max(1, quantity) }
              : i
          ),
        })),

      clearCart: () => set({ items: [] }),

      // Computed properties / getters
      getTotalItems: () => {
        const state = get();
        return state.items.reduce((total, item) => total + item.quantity, 0);
      },

      getSubtotal: () => {
        const state = get();
        return state.items.reduce(
          (total, item) => total + item.price * item.quantity,
          0
        );
      },

      getTotal: (isDelivery = false) => {
        const state = get();
        const subtotal = state.getSubtotal();
        return isDelivery ? subtotal + state.deliveryFee : subtotal;
      },
    }),
    {
      name: 'bosal-cart-storage', // Persists cart in localStorage until payment succeeds
    }
  )
);

export default useCartStore;
