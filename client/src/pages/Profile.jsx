import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Package, User, MapPin, Phone, Mail, Edit2, X, ArrowRight, Save } from 'lucide-react';
import useAuthStore from '../store/authStore';
import useOrderTrackStore from '../store/orderTrackStore';
import { toast } from '../store/toastStore';
import api from '../api/axios';

const Profile = () => {
  const navigate = useNavigate();
  const { user, logout, updateProfile } = useAuthStore();
  const trackedOrders = useOrderTrackStore((state) => state.trackedOrders);

  const [liveOrders, setLiveOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Edit Profile Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
  });

  // Protect route
  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  // Fetch real live orders from backend + refresh any device-tracked orders
  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadOrders = async () => {
      setLoadingOrders(true);
      const collected = [];

      if (localStorage.getItem('userInfo')) {
        try {
          const res = await api.get('/orders/my-orders');
          collected.push(...(res.data || []));
        } catch {
          // Fall through to tracked orders
        }
      }

      for (const t of trackedOrders) {
        if (!collected.some((o) => o.orderId === t.orderId)) {
          try {
            const res = await api.get(`/orders/track/${encodeURIComponent(t.orderId)}`);
            if (res.data) collected.push(res.data);
          } catch {
            // Skip deleted orders
          }
        }
      }

      if (active) {
        collected.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setLiveOrders(collected);
        setLoadingOrders(false);
      }
    };

    loadOrders();
    return () => {
      active = false;
    };
  }, [user, trackedOrders]);

  if (!user) return null;

  const openEditModal = () => {
    setEditForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      email: user.email || '',
      phone: user.phone || '',
      address: user.address || '',
    });
    setIsEditOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!editForm.firstName.trim()) {
      toast.warning('First name cannot be empty.', 'Name Required');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile(editForm);
      setIsEditOpen(false);
      toast.success('Your profile details have been updated!', 'Profile Saved');
    } catch (err) {
      console.error('Failed to update profile:', err);
      toast.error(err.response?.data?.message || 'Could not save profile changes.', 'Update Failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.info('You have been signed out.');
    navigate('/');
  };

  const getStatusStyle = (status) => {
    if (status === 'Delivered') return 'bg-emerald-100 text-emerald-800';
    if (status === 'Cancelled') return 'bg-red-100 text-red-700';
    if (status === 'Confirmed' || status === 'Preparing') return 'bg-blue-100 text-blue-800';
    if (status === 'Out for Delivery') return 'bg-purple-100 text-purple-800';
    return 'bg-amber-500/10 text-amber-700';
  };

  const initials = `${user.firstName?.[0] || user.name?.[0] || 'U'}${user.lastName?.[0] || ''}`.toUpperCase();

  return (
    <div className="min-h-screen bg-bosal-beige pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
          <div>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-bosal-deep-green mb-2">My Account</h1>
            <p className="text-lg text-bosal-deep-green/70">Welcome back, {user.firstName || user.name}!</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-bosal-deep-green hover:text-red-500 font-bold transition-colors"
          >
            <LogOut className="w-5 h-5" /> Sign Out
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* User Details Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl p-8 shadow-sm"
            >
              <div className="flex items-center gap-4 mb-8 pb-8 border-b border-bosal-deep-green/10">
                <div className="w-16 h-16 bg-bosal-bright-green/10 rounded-full flex items-center justify-center text-bosal-bright-green font-display font-bold text-2xl">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-xl text-bosal-deep-green truncate">
                    {user.firstName} {user.lastName}
                  </h3>
                  <p className="text-bosal-deep-green/60 text-sm">Member</p>
                </div>
              </div>

              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <Mail className="w-5 h-5 text-bosal-bright-green mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-bosal-deep-green/60 font-medium">Email</p>
                    <p className="text-bosal-deep-green font-medium break-all">{user.email || 'Not set'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <Phone className="w-5 h-5 text-bosal-bright-green mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm text-bosal-deep-green/60 font-medium">Phone</p>
                    <p className="text-bosal-deep-green font-medium">{user.phone || 'Not set'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <MapPin className="w-5 h-5 text-bosal-bright-green mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm text-bosal-deep-green/60 font-medium">Saved Delivery Address</p>
                    <p className="text-bosal-deep-green font-medium">
                      {user.address || 'No address saved yet'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 space-y-3">
                <button
                  type="button"
                  onClick={openEditModal}
                  className="w-full py-3 border-2 border-bosal-deep-green/15 rounded-full font-bold text-bosal-deep-green hover:border-bosal-deep-green hover:bg-bosal-beige/40 transition-colors flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" /> Edit Profile
                </button>

                <Link
                  to="/track-order"
                  className="w-full py-3 bg-bosal-deep-green text-bosal-beige rounded-full font-bold hover:bg-bosal-bright-green transition-colors flex items-center justify-center gap-2"
                >
                  Track Any Order <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Order History */}
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-3xl p-8 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3 mb-8">
                <div className="flex items-center gap-3">
                  <Package className="w-6 h-6 text-bosal-bright-green" />
                  <h2 className="text-2xl font-bold text-bosal-deep-green">Order History</h2>
                </div>
                <Link
                  to="/track-order"
                  className="text-sm font-bold text-bosal-bright-green hover:underline"
                >
                  Track by Order ID &rarr;
                </Link>
              </div>

              {loadingOrders ? (
                <p className="text-center py-12 text-bosal-deep-green/60">Loading your orders...</p>
              ) : liveOrders.length === 0 ? (
                <div className="text-center py-12 bg-bosal-beige/30 rounded-2xl border border-dashed border-bosal-deep-green/20">
                  <p className="text-bosal-deep-green/70 mb-4">You haven't placed any orders yet.</p>
                  <button
                    onClick={() => navigate('/menu')}
                    className="text-bosal-bright-green font-bold hover:underline"
                  >
                    Browse Menu
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {liveOrders.map((order) => (
                    <div
                      key={order._id || order.orderId}
                      className="border border-bosal-deep-green/10 rounded-2xl p-6 hover:border-bosal-deep-green/30 transition-colors"
                    >
                      <div className="flex flex-wrap justify-between items-start gap-4 mb-4 pb-4 border-b border-bosal-deep-green/10">
                        <div>
                          <p className="font-bold font-mono text-bosal-deep-green mb-1">
                            {order.orderId}
                          </p>
                          <p className="text-sm text-bosal-deep-green/60">
                            {new Date(order.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right space-y-1">
                          <p className="font-bold text-bosal-deep-green">
                            ₦{(order.total || 0).toLocaleString()}
                          </p>
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${getStatusStyle(order.orderStatus)}`}>
                            {order.orderStatus}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 mb-4">
                        {(order.items || []).map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span className="text-bosal-deep-green/80">
                              <span className="font-bold text-bosal-deep-green mr-2">{item.quantity}x</span>
                              {item.name}
                            </span>
                            <span className="text-bosal-deep-green/60">
                              ₦{((item.priceAtPurchase || 0) * item.quantity).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-between items-center pt-3 border-t border-bosal-deep-green/5">
                        <span className="text-xs text-bosal-deep-green/60">
                          Payment: <strong>{order.paymentStatus}</strong>
                        </span>
                        <Link
                          to={`/track-order/${encodeURIComponent(order.orderId)}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-bosal-bright-green hover:text-bosal-deep-green transition-colors"
                        >
                          Track Live Status <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-bosal-deep-green/50 backdrop-blur-sm"
              onClick={() => setIsEditOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden z-10"
            >
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <User className="w-5 h-5 text-bosal-bright-green" />
                  <h3 className="text-xl font-bold text-bosal-deep-green">Edit Profile</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="text-gray-400 hover:text-bosal-deep-green"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-bosal-deep-green mb-1.5">First Name</label>
                    <input
                      required
                      type="text"
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/15 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="Jane"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-bosal-deep-green mb-1.5">Last Name</label>
                    <input
                      type="text"
                      value={editForm.lastName}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/15 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="Doe"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-bosal-deep-green mb-1.5">Email Address</label>
                  <input
                    required
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full bg-bosal-beige/30 border border-bosal-deep-green/15 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                    placeholder="jane@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-bosal-deep-green mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full bg-bosal-beige/30 border border-bosal-deep-green/15 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                    placeholder="+234 801 234 5678"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-bosal-deep-green mb-1.5">Saved Delivery Address</label>
                  <textarea
                    rows="2"
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full bg-bosal-beige/30 border border-bosal-deep-green/15 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green resize-none"
                    placeholder="e.g. 123 Hilltop Avenue, Nsukka"
                  />
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(false)}
                    disabled={savingProfile}
                    className="flex-1 py-3 border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="flex-1 py-3 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold hover:bg-bosal-bright-green transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Profile;
