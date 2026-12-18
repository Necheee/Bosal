import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Landmark, Save, Store, Mail, Send, CheckCircle2, AlertCircle } from 'lucide-react';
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
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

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
        setEmailConfigured(Boolean(data.emailConfigured));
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

  const handleSendTestEmail = async () => {
    if (!testEmail.trim()) {
      toast.warning('Enter an email address to receive the test email.', 'Email Required');
      return;
    }
    setSendingTestEmail(true);
    try {
      const res = await api.post('/restaurant/test-email', { email: testEmail.trim() }, { timeout: 45000 });
      toast.success(res.data?.message || 'Test email sent!', 'Email Working');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send test email.', 'Email Test Failed');
    } finally {
      setSendingTestEmail(false);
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

      {/* Email Notifications Status & Test Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.14 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-gray-100 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-bosal-bright-green/10 text-bosal-bright-green flex items-center justify-center">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-bosal-deep-green">Email Notifications</h3>
              <p className="text-xs text-gray-500">
                Automatic payment receipts, order status updates, admin alerts &amp; customer messages.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
              emailConfigured
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {emailConfigured ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5" /> Not Configured
              </>
            )}
          </span>
        </div>

        {!emailConfigured && (
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
            <p className="font-bold">Add your SMTP credentials to <code className="font-mono">server/.env</code>:</p>
            <p className="font-mono text-[11px]">EMAIL_HOST=smtp.gmail.com • EMAIL_PORT=587 • EMAIL_USER • EMAIL_PASS • ADMIN_EMAIL</p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="Enter email to send a test message..."
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-sm"
          />
          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={sendingTestEmail || !emailConfigured}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-bosal-bright-green text-white rounded-xl font-bold text-sm hover:bg-bosal-deep-green transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sendingTestEmail ? 'Sending...' : 'Send Test Email'}
          </button>
        </div>
      </motion.div>
    </form>
  );
};

export default AdminSettings;
