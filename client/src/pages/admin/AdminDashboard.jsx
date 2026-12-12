import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { DollarSign, ShoppingBag, Users, TrendingUp, RefreshCw } from 'lucide-react';
import api from '../../api/axios';

const formatRelativeTime = (dateString) => {
  if (!dateString) return '';
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'Delivered':
      return 'bg-emerald-100 text-emerald-800';
    case 'Confirmed':
    case 'Preparing':
      return 'bg-blue-100 text-blue-800';
    case 'Out for Delivery':
      return 'bg-purple-100 text-purple-800';
    case 'Cancelled':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-amber-100 text-amber-700';
  }
};

const AdminDashboard = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/orders');
      setOrders(res.data || []);
    } catch (err) {
      console.error('Failed to load dashboard orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const { stats, recentOrders, popularItems } = useMemo(() => {
    const nonCancelled = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const paidOrders = orders.filter((o) => o.paymentStatus === 'Successful');
    const revenueSource = paidOrders.length > 0 ? paidOrders : nonCancelled;

    const totalRevenue = revenueSource.reduce((sum, o) => sum + (o.total || 0), 0);
    const activeOrders = orders.filter(
      (o) => o.orderStatus !== 'Delivered' && o.orderStatus !== 'Cancelled'
    ).length;

    const uniqueCustomerKeys = new Set(
      orders.map(
        (o) =>
          o.user?._id ||
          o.guestInfo?.email ||
          o.guestInfo?.phone ||
          o.guestInfo?.name ||
          o._id
      )
    );

    const avgOrderValue =
      nonCancelled.length > 0
        ? Math.round(
            nonCancelled.reduce((sum, o) => sum + (o.total || 0), 0) /
              nonCancelled.length
          )
        : 0;

    // Count item sales across all non-cancelled orders
    const itemSalesMap = {};
    nonCancelled.forEach((order) => {
      (order.items || []).forEach((item) => {
        const name = item.name || 'Dish';
        itemSalesMap[name] = (itemSalesMap[name] || 0) + (item.quantity || 1);
      });
    });

    const topItems = Object.entries(itemSalesMap)
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    return {
      stats: [
        {
          title: paidOrders.length > 0 ? 'Confirmed Revenue' : 'Total Order Value',
          value: `₦${totalRevenue.toLocaleString()}`,
          badge: `${paidOrders.length} paid`,
          icon: DollarSign,
        },
        {
          title: 'Active Orders',
          value: String(activeOrders),
          badge: `${orders.length} total`,
          icon: ShoppingBag,
        },
        {
          title: 'Customers',
          value: String(uniqueCustomerKeys.size),
          badge: 'Unique',
          icon: Users,
        },
        {
          title: 'Avg. Order Value',
          value: `₦${avgOrderValue.toLocaleString()}`,
          badge: 'Per order',
          icon: TrendingUp,
        },
      ],
      recentOrders: orders.slice(0, 6),
      popularItems: topItems,
    };
  }, [orders]);

  return (
    <div className="space-y-8">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-bosal-bright-green/10 rounded-xl flex items-center justify-center">
                <stat.icon className="w-6 h-6 text-bosal-bright-green" />
              </div>
              <span className="text-xs font-bold text-bosal-bright-green bg-bosal-bright-green/10 px-2.5 py-1 rounded-full">
                {stat.badge}
              </span>
            </div>
            <h3 className="text-gray-500 text-sm font-medium mb-1">{stat.title}</h3>
            <p className="text-2xl font-bold text-bosal-deep-green">
              {loading ? '...' : stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Orders Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6"
        >
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-bosal-deep-green">Recent Orders</h3>
            <div className="flex items-center gap-4">
              <button
                onClick={fetchOrders}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-bosal-deep-green transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <Link
                to="/admin/orders"
                className="text-sm font-bold text-bosal-bright-green hover:underline"
              >
                View All
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-gray-400 text-sm border-b border-gray-100">
                  <th className="pb-3 font-medium">Order ID</th>
                  <th className="pb-3 font-medium">Customer</th>
                  <th className="pb-3 font-medium">Amount</th>
                  <th className="pb-3 font-medium">Payment</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-gray-400">
                      Loading recent orders...
                    </td>
                  </tr>
                ) : recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-gray-400">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => {
                    const customerName =
                      order.user?.name || order.guestInfo?.name || 'Guest User';
                    return (
                      <tr
                        key={order._id}
                        className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                      >
                        <td className="py-4 font-bold font-mono text-bosal-deep-green">
                          {order.orderId || order._id.substring(0, 8)}
                        </td>
                        <td className="py-4 text-gray-700 font-medium">{customerName}</td>
                        <td className="py-4 font-bold text-bosal-deep-green">
                          ₦{(order.total || 0).toLocaleString()}
                        </td>
                        <td className="py-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              order.paymentStatus === 'Successful'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {order.paymentStatus || 'Pending'}
                          </span>
                        </td>
                        <td className="py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${getStatusBadge(
                              order.orderStatus
                            )}`}
                          >
                            {order.orderStatus || 'Pending'}
                          </span>
                        </td>
                        <td className="py-4 text-gray-400 text-xs whitespace-nowrap">
                          {formatRelativeTime(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Popular Items */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6"
        >
          <h3 className="text-lg font-bold text-bosal-deep-green mb-6">Popular Items</h3>
          {loading ? (
            <p className="text-sm text-gray-400">Calculating...</p>
          ) : popularItems.length === 0 ? (
            <p className="text-sm text-gray-400">No dish sales recorded yet.</p>
          ) : (
            <div className="space-y-5">
              {popularItems.map((item, idx) => (
                <div key={item.name} className="flex justify-between items-center gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-bosal-beige flex items-center justify-center text-xs font-bold text-bosal-deep-green shrink-0">
                      {idx + 1}
                    </div>
                    <span className="text-sm font-medium text-bosal-deep-green truncate">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-bosal-bright-green shrink-0">
                    {item.sales} sold
                  </span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default AdminDashboard;
