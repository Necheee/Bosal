import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Filter, Eye, X } from 'lucide-react';
import api from '../../api/axios';
import { toast } from '../../store/toastStore';

const STATUS_OPTIONS = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/orders');
      setOrders(res.data);
    } catch (err) {
      console.error('Failed to load orders:', err);
      toast.error('Could not load orders from server.', 'Load Failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      setUpdatingId(orderId);
      const res = await api.put(`/orders/${orderId}/status`, { status: newStatus }, { timeout: 45000 });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, orderStatus: newStatus } : o));
      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder(prev => ({ ...prev, orderStatus: newStatus }));
      }
      const emailNote = res.data?.emailNotification?.sent
        ? ` Email sent to ${res.data.emailNotification.recipient}.`
        : '';
      toast.success(`Order status updated to ${newStatus}.${emailNote}`, 'Status Updated');
    } catch (error) {
      console.error('Failed to update status:', error);
      const msg = error.response?.data?.message || 'Could not update status';
      toast.error(msg, 'Status Update Failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleMarkPaid = async (orderId) => {
    try {
      setUpdatingId(orderId);
      const res = await api.put(`/orders/${orderId}/status`, { paymentStatus: 'Successful' }, { timeout: 45000 });
      const updated = res.data;
      setOrders(prev =>
        prev.map(o =>
          o._id === orderId
            ? { ...o, paymentStatus: updated.paymentStatus, orderStatus: updated.orderStatus }
            : o
        )
      );
      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder(prev => ({
          ...prev,
          paymentStatus: updated.paymentStatus,
          orderStatus: updated.orderStatus,
        }));
      }
      const emailNote = updated?.emailNotification?.sent
        ? ` Receipt emailed to ${updated.emailNotification.recipient}.`
        : '';
      toast.success(`Payment marked as Successful.${emailNote}`, 'Payment Confirmed');
    } catch (error) {
      console.error('Failed to confirm payment:', error);
      toast.error(error.response?.data?.message || 'Could not confirm payment', 'Confirmation Failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Preparing':
      case 'Confirmed':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Out for Delivery':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  const filteredOrders = orders.filter(order => {
    const custName = order.user?.name || order.guestInfo?.name || '';
    const custPhone = order.guestInfo?.phone || '';
    const transferName = order.transferAccountName || '';
    const orderRef = order.orderId || order._id || '';

    const matchesSearch =
      custName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transferName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      custPhone.includes(searchQuery) ||
      orderRef.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'All' || order.orderStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 relative">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by customer, account name, phone, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
          />
        </div>
        <div className="relative flex items-center gap-3">
          <button
            onClick={() => setShowFilterMenu(!showFilterMenu)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl font-medium text-gray-600 hover:bg-gray-50 transition-colors shadow-sm"
          >
            <Filter className="w-4 h-4" />
            {statusFilter === 'All' ? 'Filter by Status' : statusFilter}
          </button>

          <button
            onClick={fetchOrders}
            className="px-4 py-2 bg-bosal-deep-green text-bosal-beige rounded-xl font-medium hover:bg-bosal-bright-green transition-colors text-sm shadow-sm"
          >
            Refresh
          </button>

          {showFilterMenu && (
            <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-20">
              {['All', ...STATUS_OPTIONS].map(status => (
                <button
                  key={status}
                  onClick={() => {
                    setStatusFilter(status);
                    setShowFilterMenu(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${statusFilter === status ? 'font-bold text-bosal-deep-green bg-bosal-beige/30' : 'text-gray-700'}`}
                >
                  {status}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="text-gray-400 text-sm border-b border-gray-100 bg-gray-50">
                <th className="p-4 font-medium">Order ID</th>
                <th className="p-4 font-medium">Date</th>
                <th className="p-4 font-medium">Customer</th>
                <th className="p-4 font-medium">Type</th>
                <th className="p-4 font-medium">Total</th>
                <th className="p-4 font-medium">Payment</th>
                <th className="p-4 font-medium">Order Status</th>
                <th className="p-4 font-medium text-center">Details</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-gray-400">Loading orders...</td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-gray-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const customerName = order.user?.name || order.guestInfo?.name || 'Guest User';
                  const customerPhone = order.guestInfo?.phone || '';
                  const totalItems = order.items?.reduce((acc, i) => acc + i.quantity, 0) || 0;
                  const dateStr = new Date(order.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                  });

                  return (
                    <tr key={order._id} className="border-b border-gray-50 hover:bg-gray-50/80 transition-colors">
                      <td className="p-4 font-bold text-bosal-deep-green font-mono">{order.orderId || order._id.substring(0, 8)}</td>
                      <td className="p-4 text-gray-500 text-xs">{dateStr}</td>
                      <td className="p-4">
                        <p className="font-semibold text-gray-800">{customerName}</p>
                        {customerPhone && <p className="text-xs text-gray-400">{customerPhone}</p>}
                      </td>
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold ${
                          order.fulfilmentMethod === 'delivery' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'
                        }`}>
                          {order.fulfilmentMethod === 'delivery' ? 'Delivery' : 'Pickup'}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-bosal-deep-green">
                        ₦{order.total?.toLocaleString()}
                        <span className="block text-xs font-normal text-gray-400">{totalItems} item{totalItems > 1 ? 's' : ''}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                            order.paymentStatus === 'Successful' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {order.paymentStatus || 'Pending'}
                          </span>
                          {order.transferAccountName && (
                            <span className="text-[11px] text-gray-500" title="Bank transfer sender account name">
                              From: <strong className="text-gray-700">{order.transferAccountName}</strong>
                            </span>
                          )}
                          {order.paymentStatus !== 'Successful' && (
                            <button
                              disabled={updatingId === order._id}
                              onClick={() => handleMarkPaid(order._id)}
                              className="text-[11px] font-semibold text-bosal-bright-green hover:underline disabled:opacity-50"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="relative">
                          <select
                            disabled={updatingId === order._id}
                            value={order.orderStatus || 'Pending'}
                            onChange={(e) => handleStatusChange(order._id, e.target.value)}
                            className={`text-xs font-bold px-3 py-1.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-bosal-bright-green cursor-pointer ${getStatusBadge(order.orderStatus)}`}
                          >
                            {STATUS_OPTIONS.map(st => (
                              <option key={st} value={st} className="bg-white text-gray-800 font-normal">
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 text-bosal-deep-green hover:bg-bosal-beige/60 rounded-lg transition-colors inline-flex items-center gap-1 text-xs font-semibold"
                          title="View Order Details"
                        >
                          <Eye className="w-4 h-4" /> View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Order Details Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-bosal-deep-green/50 backdrop-blur-sm"
              onClick={() => setSelectedOrder(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden z-10 max-h-[90vh] flex flex-col"
            >
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <div>
                  <h3 className="text-xl font-bold text-bosal-deep-green font-mono">
                    {selectedOrder.orderId || selectedOrder._id}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Placed on {new Date(selectedOrder.createdAt).toLocaleString()}
                  </p>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="text-gray-400 hover:text-bosal-deep-green">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                {/* Customer Information */}
                <div className="bg-bosal-beige/30 p-4 rounded-xl border border-bosal-deep-green/10 space-y-2">
                  <h4 className="text-xs uppercase font-bold text-bosal-deep-green tracking-wider">Customer Details</h4>
                  <p className="text-sm font-semibold text-gray-800">
                    {selectedOrder.user?.name || selectedOrder.guestInfo?.name || 'Guest User'}
                  </p>
                  {selectedOrder.guestInfo?.phone && (
                    <p className="text-xs text-gray-600">Phone: {selectedOrder.guestInfo.phone}</p>
                  )}
                  {selectedOrder.guestInfo?.email && (
                    <p className="text-xs text-gray-600">Email: {selectedOrder.guestInfo.email}</p>
                  )}
                  {selectedOrder.transferAccountName && (
                    <p className="text-xs text-bosal-deep-green pt-1 border-t border-bosal-deep-green/10">
                      <strong>Bank Transfer Sender Account:</strong> {selectedOrder.transferAccountName}
                    </p>
                  )}
                  {selectedOrder.fulfilmentMethod === 'delivery' && selectedOrder.deliveryInfo && (
                    <p className="text-xs text-gray-600 pt-1 border-t border-bosal-deep-green/10">
                      <strong>Delivery Address:</strong> {selectedOrder.deliveryInfo.address}
                    </p>
                  )}
                </div>

                {/* Items List */}
                <div>
                  <h4 className="text-xs uppercase font-bold text-gray-400 tracking-wider mb-3">Order Items</h4>
                  <div className="space-y-3">
                    {selectedOrder.items?.map((item, index) => (
                      <div key={index} className="flex justify-between items-center text-sm border-b border-gray-50 pb-2">
                        <div>
                          <p className="font-semibold text-gray-800">{item.name}</p>
                          <p className="text-xs text-gray-400">Qty: {item.quantity} × ₦{item.priceAtPurchase?.toLocaleString()}</p>
                        </div>
                        <span className="font-bold text-bosal-deep-green">
                          ₦{(item.quantity * item.priceAtPurchase)?.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Breakdown */}
                <div className="pt-2 border-t border-gray-100 space-y-2 text-sm">
                  <div className="flex justify-between text-gray-500">
                    <span>Subtotal</span>
                    <span>₦{selectedOrder.subtotal?.toLocaleString()}</span>
                  </div>
                  {selectedOrder.deliveryFee > 0 && (
                    <div className="flex justify-between text-gray-500">
                      <span>Delivery Fee</span>
                      <span>₦{selectedOrder.deliveryFee?.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold text-bosal-deep-green pt-2 border-t border-gray-100">
                    <span>Total Amount</span>
                    <span>₦{selectedOrder.total?.toLocaleString()}</span>
                  </div>
                </div>

                {/* Change Status Inside Modal */}
                <div className="p-4 bg-gray-50 rounded-xl space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">Update Order Status</label>
                    <select
                      value={selectedOrder.orderStatus || 'Pending'}
                      onChange={(e) => handleStatusChange(selectedOrder._id, e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white font-medium text-sm focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
                    >
                      {STATUS_OPTIONS.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  {selectedOrder.paymentStatus !== 'Successful' && (
                    <button
                      disabled={updatingId === selectedOrder._id}
                      onClick={() => handleMarkPaid(selectedOrder._id)}
                      className="w-full py-2.5 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold text-sm hover:bg-bosal-bright-green transition-colors disabled:opacity-50"
                    >
                      Confirm Payment Received
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminOrders;
