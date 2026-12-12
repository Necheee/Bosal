import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Landmark, Save, Store } from 'lucide-react';
import api from '../../api/axios';
import { toast } from '../../store/toastStore';

const AdminSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [isOpen, setIsOpen] = useState(true);
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(true);
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const [loadError, setLoadError] = useState(false);

  const loadSettings = () => {
    setLoading(true);
    setLoadError(false);
    api
      .get('/restaurant/status')
      .then((res) => {
        const data = res.data || {};
        setIsOpen(data.isOpen ?? true);
        setIsAcceptingOrders(data.isAcceptingOrders ?? true);
        setBankName(data.bankDetails?.bankName || 'Guaranty Trust Bank (GTB)');
        setAccountName(data.bankDetails?.accountName || 'Bosal Stores & Kitchen');
        setAccountNumber(data.bankDetails?.accountNumber || '0123456789');
      })
      .catch((err) => {
        console.error('Failed to load settings:', err);
        setLoadError(true);
        toast.error('Could not load restaurant settings. Make sure the backend server is running.', 'Load Failed');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      toast.warning('Please fill in Bank Name, Account Name, and Account Number.', 'Missing Details');
      return;
    }

    setSaving(true);
    try {
      await api.put('/restaurant/status', {
        isOpen,
        isAcceptingOrders,
        bankDetails: {
          bankName: bankName.trim(),
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
        },
      });
      toast.success('Bank transfer details and store settings saved!', 'Settings Updated');
    } catch (err) {
      console.error('Save settings error:', err);
      toast.error(err.response?.data?.message || 'Failed to save settings.', 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center text-gray-400">
        Loading store settings...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center space-y-4">
        <p className="text-gray-600 font-medium">Could not reach the backend server to load settings.</p>
        <button
          type="button"
          onClick={loadSettings}
          className="px-6 py-2.5 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold hover:bg-bosal-bright-green transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      {/* Bank Account Details Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
          <div className="w-11 h-11 rounded-xl bg-bosal-bright-green/10 text-bosal-bright-green flex items-center justify-center">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-bosal-deep-green">Bank Transfer Receiving Account</h3>
            <p className="text-xs text-gray-500">
              These account details are shown to customers who choose Bank Transfer at checkout.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Bank Name</label>
            <input
              required
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. Guaranty Trust Bank (GTB)"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Account Name</label>
            <input
              required
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="e.g. Bosal Stores & Kitchen"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Account Number</label>
            <input
              required
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="e.g. 0123456789"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
            />
          </div>
        </div>
      </motion.div>

      {/* Store Availability Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
          <div className="w-11 h-11 rounded-xl bg-bosal-deep-green/10 text-bosal-deep-green flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-bosal-deep-green">Store Ordering Status</h3>
            <p className="text-xs text-gray-500">Control whether customers can currently place new orders.</p>
          </div>
        </div>

        <label className="flex items-center justify-between p-4 rounded-xl bg-gray-50 cursor-pointer">
          <div>
            <p className="font-semibold text-sm text-bosal-deep-green">Restaurant Open</p>
            <p className="text-xs text-gray-500">Show the store as open for business</p>
          </div>
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            className="w-5 h-5 accent-bosal-deep-green rounded"
          />
        </label>

        <label className="flex items-center justify-between p-4 rounded-xl bg-gray-50 cursor-pointer">
          <div>
            <p className="font-semibold text-sm text-bosal-deep-green">Accepting Online Orders</p>
            <p className="text-xs text-gray-500">Allow customers to submit new checkout orders</p>
          </div>
          <input
            type="checkbox"
            checked={isAcceptingOrders}
            onChange={(e) => setIsAcceptingOrders(e.target.checked)}
            className="w-5 h-5 accent-bosal-deep-green rounded"
          />
        </label>
      </motion.div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-8 py-3 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold hover:bg-bosal-bright-green transition-colors shadow-md disabled:opacity-60"
        >
          <Save className="w-5 h-5" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
};

export default AdminSettings;
