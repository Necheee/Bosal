import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useOrderTrackStore = create(
  persist(
    (set, get) => ({
      trackedOrders: [], // [{ orderId, orderStatus, paymentStatus, total, createdAt }]
      notifications: [], // [{ id, orderId, title, message, timestamp, read }]
      browserAlertsEnabled: true,

      setBrowserAlertsEnabled: (enabled) => set({ browserAlertsEnabled: Boolean(enabled) }),

      addTrackedOrder: (order) => {
        if (!order?.orderId) return;
        set((state) => {
          const exists = state.trackedOrders.find(
            (o) => o.orderId.toUpperCase() === order.orderId.toUpperCase()
          );
          const entry = {
            orderId: order.orderId,
            orderStatus: order.orderStatus || 'Pending',
            paymentStatus: order.paymentStatus || 'Pending',
            total: order.total || 0,
            createdAt: order.createdAt || new Date().toISOString(),
          };
          if (exists) {
            return {
              trackedOrders: state.trackedOrders.map((o) =>
                o.orderId.toUpperCase() === order.orderId.toUpperCase() ? { ...o, ...entry } : o
              ),
            };
          }
          return {
            trackedOrders: [entry, ...state.trackedOrders].slice(0, 15),
          };
        });
      },

      syncOrderStatus: (latestOrder) => {
        if (!latestOrder?.orderId) return { statusChanged: false, paymentConfirmed: false };

        const existing = get().trackedOrders.find(
          (o) => o.orderId.toUpperCase() === latestOrder.orderId.toUpperCase()
        );

        if (!existing) {
          get().addTrackedOrder(latestOrder);
          return { statusChanged: false, paymentConfirmed: false };
        }

        const statusChanged = existing.orderStatus !== latestOrder.orderStatus;
        const paymentConfirmed =
          latestOrder.paymentStatus === 'Successful' && existing.paymentStatus !== 'Successful';

        if (!statusChanged && !paymentConfirmed) {
          return { statusChanged: false, paymentConfirmed: false };
        }

        const newNotifications = [];
        const now = new Date().toISOString();

        if (paymentConfirmed) {
          newNotifications.push({
            id: `${latestOrder.orderId}-pay-${Date.now()}`,
            orderId: latestOrder.orderId,
            title: 'Payment Confirmed',
            message: `Your payment for order ${latestOrder.orderId} has been confirmed!`,
            timestamp: now,
            read: false,
          });
        }

        if (statusChanged) {
          newNotifications.push({
            id: `${latestOrder.orderId}-st-${Date.now() + 1}`,
            orderId: latestOrder.orderId,
            title: `Order ${latestOrder.orderStatus}`,
            message: `Order ${latestOrder.orderId} is now "${latestOrder.orderStatus}".`,
            timestamp: now,
            read: false,
          });
        }

        set((state) => ({
          trackedOrders: state.trackedOrders.map((o) =>
            o.orderId.toUpperCase() === latestOrder.orderId.toUpperCase()
              ? {
                  ...o,
                  orderStatus: latestOrder.orderStatus,
                  paymentStatus: latestOrder.paymentStatus,
                  total: latestOrder.total ?? o.total,
                }
              : o
          ),
          notifications: [...newNotifications, ...state.notifications].slice(0, 25),
        }));

        return { statusChanged, paymentConfirmed, newNotifications };
      },

      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        })),

      removeNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),

      clearNotifications: () => set({ notifications: [] }),

      removeTrackedOrder: (orderId) =>
        set((state) => ({
          trackedOrders: state.trackedOrders.filter((o) => o.orderId !== orderId),
        })),
    }),
    {
      name: 'bosal-tracked-orders',
    }
  )
);

export default useOrderTrackStore;
