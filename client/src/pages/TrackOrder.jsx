import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  Package,
  CheckCircle2,
  Clock,
  ChefHat,
  Truck,
  Bell,
  BellOff,
  BellRing,
  RefreshCw,
  XCircle,
  Store,
  Trash2,
} from 'lucide-react';
import api from '../api/axios';
import useOrderTrackStore from '../store/orderTrackStore';
import useAuthStore from '../store/authStore';
import { toast } from '../store/toastStore';

const STEPS = [
  { key: 'Pending', label: 'Order Placed', icon: Clock },
  { key: 'Confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'Preparing', label: 'Preparing', icon: ChefHat },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: Truck },
  { key: 'Delivered', label: 'Delivered', icon: Package },
];

const getStepIndex = (status) => {
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
};

const TrackOrder = () => {
  const { orderId: routeOrderId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const {
    trackedOrders,
    notifications,
    browserAlertsEnabled,
    setBrowserAlertsEnabled,
    addTrackedOrder,
    syncOrderStatus,
    markAllNotificationsRead,
    removeNotification,
    clearNotifications,
  } = useOrderTrackStore();

  const [query, setQuery] = useState(routeOrderId || '');
  const [activeOrder, setActiveOrder] = useState(null);
  const [phoneResults, setPhoneResults] = useState([]);
  const [accountOrders, setAccountOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notifPermission, setNotifPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Mark unread notifications as read when visiting Track Order
  useEffect(() => {
    markAllNotificationsRead();
  }, [markAllNotificationsRead]);

  // Fetch logged-in user's real orders if logged in with a backend token
  useEffect(() => {
    const userInfo = localStorage.getItem('userInfo');
    if (user && userInfo) {
      api
        .get('/orders/my-orders')
        .then((res) => {
          setAccountOrders(res.data || []);
          (res.data || []).forEach((o) => addTrackedOrder(o));
        })
        .catch(() => {});
    }
  }, [user, addTrackedOrder]);

  const fetchOrderById = useCallback(
    async (idToFetch, { silent = false } = {}) => {
      const cleaned = (idToFetch || '').trim().replace(/^#/, '');
      if (!cleaned) return;
      if (!silent) setLoading(true);

      try {
        const res = await api.get(`/orders/track/${encodeURIComponent(cleaned)}`);
        setActiveOrder(res.data);
        setPhoneResults([]);
        syncOrderStatus(res.data);
        addTrackedOrder(res.data);
      } catch (err) {
        if (!silent) {
          toast.error(err.response?.data?.message || `Order "${cleaned}" not found.`, 'Order Not Found');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [addTrackedOrder, syncOrderStatus]
  );

  // Load route param order or most recent tracked order automatically
  useEffect(() => {
    if (routeOrderId) {
      setQuery(routeOrderId);
      fetchOrderById(routeOrderId);
    } else if (trackedOrders.length > 0 && !activeOrder) {
      fetchOrderById(trackedOrders[0].orderId, { silent: true });
    }
  }, [routeOrderId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh currently displayed active order every 12 seconds
  useEffect(() => {
    if (
      !activeOrder ||
      activeOrder.orderStatus === 'Delivered' ||
      activeOrder.orderStatus === 'Cancelled'
    ) {
      return;
    }

    const timer = setInterval(() => {
      fetchOrderById(activeOrder.orderId, { silent: true });
    }, 12000);
    return () => clearInterval(timer);
  }, [activeOrder, fetchOrderById]);

  const handleSearch = async (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) {
      toast.warning('Enter your Order ID (e.g. ORD-XXXX) or phone number.', 'Search Required');
      return;
    }

    // If looks like a phone number (mostly digits, >= 7 digits, doesn't start with ORD)
    const digitsOnly = cleaned.replace(/\D/g, '');
    if (!cleaned.toUpperCase().startsWith('ORD') && digitsOnly.length >= 7) {
      setLoading(true);
      try {
        const res = await api.get(`/orders/track-phone/${encodeURIComponent(digitsOnly)}`);
        const found = res.data || [];
        if (found.length === 0) {
          toast.info('No orders found for that phone number.', 'No Match');
          setPhoneResults([]);
        } else {
          setPhoneResults(found);
          setActiveOrder(found[0]);
          found.forEach((o) => addTrackedOrder(o));
          toast.success(`Found ${found.length} order${found.length === 1 ? '' : 's'} for this phone number.`);
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not look up orders by phone.', 'Lookup Failed');
      } finally {
        setLoading(false);
      }
      return;
    }

    await fetchOrderById(cleaned);
    navigate(`/track-order/${encodeURIComponent(cleaned.replace(/^#/, ''))}`, { replace: true });
  };

  const isBrowserAlertsOn = notifPermission === 'granted' && browserAlertsEnabled;

  const handleToggleBrowserAlerts = async () => {
    if (!('Notification' in window)) {
      toast.info('Your browser does not support desktop push notifications, but in-app notifications are active.');
      return;
    }

    // If currently ON, turn OFF cleanly
    if (isBrowserAlertsOn) {
      setBrowserAlertsEnabled(false);
      toast.info('Browser push alerts turned off. You can turn them back on anytime.', 'Alerts Paused');
      return;
    }

    // If permission was already granted before, just toggle back ON
    if (notifPermission === 'granted') {
      setBrowserAlertsEnabled(true);
      toast.success('Browser push alerts turned back on!', 'Alerts Enabled');
      return;
    }

    // Otherwise request permission
    const permission = await Notification.requestPermission();
    setNotifPermission(permission);
    if (permission === 'granted') {
      setBrowserAlertsEnabled(true);
      toast.success('Browser notifications enabled! You will be alerted as soon as your order status updates.', 'Alerts Enabled');
    } else {
      setBrowserAlertsEnabled(false);
      toast.warning('Browser notifications were blocked in browser settings. In-app status alerts will still appear.', 'Permission Blocked');
    }
  };

  // Merge account orders + local tracked orders (deduplicated by orderId)
  const savedOrdersList = [...accountOrders, ...trackedOrders].reduce((acc, item) => {
    if (!acc.some((o) => o.orderId.toUpperCase() === item.orderId.toUpperCase())) {
      acc.push(item);
    }
    return acc;
  }, []);

  const currentStepIdx = activeOrder ? getStepIndex(activeOrder.orderStatus) : 0;

  return (
    <div className="min-h-screen bg-bosal-beige pt-24 pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-bosal-deep-green mb-2">
              Track Your Order
            </h1>
            <p className="text-bosal-deep-green/70">
              View live order progress for guest or account orders — enter your Order ID or Phone Number.
            </p>
          </div>

          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={handleToggleBrowserAlerts}
              className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full text-sm font-bold transition-all shadow-sm ${
                isBrowserAlertsOn
                  ? 'bg-bosal-bright-green/15 text-bosal-deep-green border border-bosal-bright-green/40 hover:bg-bosal-bright-green/25'
                  : 'bg-bosal-deep-green text-bosal-beige hover:bg-bosal-bright-green'
              }`}
            >
              {isBrowserAlertsOn ? (
                <>
                  <BellRing className="w-4 h-4 text-bosal-bright-green" />
                  <span>Browser Alerts: ON</span>
                </>
              ) : (
                <>
                  {notifPermission === 'granted' ? (
                    <BellOff className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                  <span>{notifPermission === 'granted' ? 'Browser Alerts: OFF' : 'Enable Browser Alerts'}</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="bg-white p-4 sm:p-5 rounded-3xl shadow-sm flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-bosal-deep-green/40 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Order ID (e.g. ORD-SR00WOE) or Phone Number..."
              className="w-full bg-bosal-beige/40 border border-bosal-deep-green/10 rounded-2xl py-3.5 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3.5 bg-bosal-deep-green text-bosal-beige rounded-2xl font-bold hover:bg-bosal-bright-green transition-colors disabled:opacity-60"
          >
            {loading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {/* Saved / Recent Orders Chips */}
        {savedOrdersList.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-bosal-deep-green/60">
              Your Recent Orders on This Device
            </p>
            <div className="flex flex-wrap gap-2.5">
              {savedOrdersList.map((ord) => (
                <button
                  key={ord.orderId}
                  onClick={() => {
                    setQuery(ord.orderId);
                    fetchOrderById(ord.orderId);
                    navigate(`/track-order/${encodeURIComponent(ord.orderId)}`, { replace: true });
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold border transition-all flex items-center gap-2 ${
                    activeOrder?.orderId === ord.orderId
                      ? 'bg-bosal-deep-green text-bosal-beige border-bosal-deep-green shadow-md'
                      : 'bg-white text-bosal-deep-green border-bosal-deep-green/15 hover:border-bosal-bright-green'
                  }`}
                >
                  <span className="font-mono">{ord.orderId}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeOrder?.orderId === ord.orderId
                        ? 'bg-bosal-bright-green/25 text-bosal-beige'
                        : 'bg-bosal-beige text-bosal-deep-green/80'
                    }`}
                  >
                    {ord.orderStatus}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Phone Lookup Results */}
        {phoneResults.length > 1 && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-bosal-deep-green/10">
            <h3 className="text-sm font-bold text-bosal-deep-green mb-3">
              Orders matching your phone number
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {phoneResults.map((ord) => (
                <button
                  key={ord.orderId}
                  onClick={() => setActiveOrder(ord)}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    activeOrder?.orderId === ord.orderId
                      ? 'border-bosal-bright-green bg-bosal-bright-green/5'
                      : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-mono font-bold text-bosal-deep-green text-sm">{ord.orderId}</span>
                    <span className="text-xs font-bold text-bosal-bright-green">
                      ₦{(ord.total || 0).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {ord.orderStatus} • Payment: {ord.paymentStatus}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Order Live Status Card */}
        {activeOrder ? (
          <motion.div
            key={activeOrder.orderId}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm space-y-8"
          >
            {/* Order Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-bosal-deep-green/10">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-bosal-deep-green font-mono">
                    {activeOrder.orderId}
                  </h2>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      activeOrder.paymentStatus === 'Successful'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    Payment: {activeOrder.paymentStatus}
                  </span>
                </div>
                <p className="text-sm text-bosal-deep-green/60 mt-1">
                  Placed on {new Date(activeOrder.createdAt).toLocaleString()} •{' '}
                  {activeOrder.fulfilmentMethod === 'delivery' ? 'Delivery' : 'Store Pickup'}
                </p>
              </div>

              <button
                onClick={() => fetchOrderById(activeOrder.orderId)}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-bosal-deep-green/15 text-sm font-bold text-bosal-deep-green hover:bg-bosal-beige transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh Status
              </button>
            </div>

            {/* Progress Stepper */}
            {activeOrder.orderStatus === 'Cancelled' ? (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-center gap-4">
                <XCircle className="w-10 h-10 text-red-500 shrink-0" />
                <div>
                  <h3 className="font-bold text-red-800 text-lg">Order Cancelled</h3>
                  <p className="text-sm text-red-700/80">
                    This order has been cancelled. If you believe this is a mistake, please contact Bosal support.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-bosal-deep-green/60">
                    Live Order Progress
                  </p>
                  {activeOrder.orderStatus !== 'Delivered' && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-bosal-bright-green font-semibold">
                      <span className="w-2 h-2 rounded-full bg-bosal-bright-green animate-pulse" />
                      Auto-updating live
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {STEPS.map((step, index) => {
                    const isCompleted = index <= currentStepIdx;
                    const isCurrent = index === currentStepIdx;
                    const StepIcon =
                      step.key === 'Out for Delivery' && activeOrder.fulfilmentMethod === 'pickup'
                        ? Store
                        : step.icon;
                    const label =
                      step.key === 'Out for Delivery' && activeOrder.fulfilmentMethod === 'pickup'
                        ? 'Ready for Pickup'
                        : step.label;

                    return (
                      <div
                        key={step.key}
                        className={`p-4 rounded-2xl border-2 text-center transition-all ${
                          isCurrent
                            ? 'border-bosal-bright-green bg-bosal-bright-green/10 shadow-sm'
                            : isCompleted
                            ? 'border-bosal-deep-green/20 bg-bosal-beige/40'
                            : 'border-gray-100 bg-gray-50/50 opacity-55'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center ${
                            isCompleted
                              ? 'bg-bosal-deep-green text-bosal-beige'
                              : 'bg-gray-200 text-gray-500'
                          }`}
                        >
                          <StepIcon className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-bosal-deep-green">{label}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-bosal-deep-green/10">
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-bosal-deep-green/60">
                  Order Items
                </h3>
                <div className="space-y-2.5">
                  {(activeOrder.items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-bosal-deep-green">
                        <strong className="text-bosal-bright-green mr-1.5">{item.quantity}x</strong>
                        {item.name}
                      </span>
                      <span className="font-bold text-bosal-deep-green">
                        ₦{((item.priceAtPurchase || 0) * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-bosal-deep-green/10 flex justify-between font-bold text-bosal-deep-green text-base">
                  <span>Total</span>
                  <span className="text-bosal-bright-green">
                    ₦{(activeOrder.total || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="bg-bosal-beige/40 rounded-2xl p-5 space-y-2 text-sm text-bosal-deep-green">
                <h3 className="text-xs font-bold uppercase tracking-wider text-bosal-deep-green/60 mb-2">
                  Fulfilment &amp; Payment Info
                </h3>
                <p>
                  <strong>Customer:</strong> {activeOrder.customerName}
                </p>
                <p>
                  <strong>Method:</strong>{' '}
                  {activeOrder.fulfilmentMethod === 'delivery' ? 'Delivery' : 'Store Pickup'}
                </p>
                {activeOrder.deliveryAddress && (
                  <p>
                    <strong>Address:</strong> {activeOrder.deliveryAddress}
                  </p>
                )}
                <p>
                  <strong>Payment Type:</strong>{' '}
                  {activeOrder.paymentMethod === 'transfer' ? 'Bank Transfer' : 'Card (Paystack)'}
                </p>
                {activeOrder.transferAccountName && (
                  <p>
                    <strong>Sender Account Name:</strong> {activeOrder.transferAccountName}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="bg-white rounded-3xl p-12 text-center shadow-sm">
            <Package className="w-14 h-14 text-bosal-deep-green/25 mx-auto mb-4" />
            <h2 className="text-2xl font-display font-bold text-bosal-deep-green mb-2">
              No Order Selected Yet
            </h2>
            <p className="text-bosal-deep-green/70 max-w-md mx-auto mb-6">
              Enter your Order ID or phone number above to check your order status, or place an order from our menu.
            </p>
            <Link
              to="/menu"
              className="inline-block bg-bosal-deep-green text-bosal-beige px-8 py-3 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
            >
              Browse Menu
            </Link>
          </div>
        )}

        {/* Recent Status Notifications Log */}
        {notifications.length > 0 && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-bosal-bright-green" />
                <h3 className="text-lg font-bold text-bosal-deep-green">Status Notifications</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearNotifications();
                  toast.info('All status notifications cleared.');
                }}
                className="text-xs font-bold text-red-500 hover:text-red-700 hover:underline transition-colors"
              >
                Clear All
              </button>
            </div>
            <div className="space-y-3">
              {notifications.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-bosal-beige/40 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-bosal-deep-green mr-2">{n.title}:</span>
                    <span className="text-bosal-deep-green/80">{n.message}</span>
                    <span className="block sm:inline sm:ml-2 text-xs text-bosal-deep-green/50">
                      {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeNotification(n.id)}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="p-1.5 rounded-lg text-bosal-deep-green/40 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrackOrder;
