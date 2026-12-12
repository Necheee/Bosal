import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../api/axios';
import useOrderTrackStore from '../../store/orderTrackStore';
import { toast } from '../../store/toastStore';

const POLL_INTERVAL_MS = 12000;

const sendBrowserNotification = (title, body) => {
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore if browser blocks background Notification constructor
    }
  }
};

const OrderStatusWatcher = () => {
  const location = useLocation();
  const trackedOrders = useOrderTrackStore((state) => state.trackedOrders);
  const browserAlertsEnabled = useOrderTrackStore((state) => state.browserAlertsEnabled);
  const syncOrderStatus = useOrderTrackStore((state) => state.syncOrderStatus);

  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (isAdminRoute) return;

    const activeOrders = trackedOrders.filter(
      (o) => o.orderStatus !== 'Delivered' && o.orderStatus !== 'Cancelled'
    );

    if (activeOrders.length === 0) return;

    const pollStatuses = async () => {
      for (const tracked of activeOrders) {
        try {
          const res = await api.get(`/orders/track/${encodeURIComponent(tracked.orderId)}`);
          const latest = res.data;
          const result = syncOrderStatus(latest);

          if (result.paymentConfirmed) {
            const msg = `Payment for order ${latest.orderId} has been confirmed!`;
            toast.success(msg, 'Payment Confirmed');
            if (browserAlertsEnabled) {
              sendBrowserNotification('Bosal — Payment Confirmed', msg);
            }
          }

          if (result.statusChanged) {
            const msg = `Order ${latest.orderId} is now ${latest.orderStatus}.`;
            if (latest.orderStatus === 'Cancelled') {
              toast.warning(msg, 'Order Cancelled');
            } else {
              toast.success(msg, `Order ${latest.orderStatus}`);
            }
            if (browserAlertsEnabled) {
              sendBrowserNotification(`Bosal — Order ${latest.orderStatus}`, msg);
            }
          }
        } catch {
          // Silently ignore transient network issues during background poll
        }
      }
    };

    // Run once right away when entering customer side, then every 12 seconds
    pollStatuses();
    const timer = setInterval(pollStatuses, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isAdminRoute, trackedOrders, browserAlertsEnabled, syncOrderStatus]);

  return null;
};

export default OrderStatusWatcher;
