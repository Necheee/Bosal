import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Mail, X, Send, RefreshCw } from 'lucide-react';
import api from '../../api/axios';
import { toast } from '../../store/toastStore';

const AdminCustomers = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Email Modal State
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [emailContent, setEmailContent] = useState({ subject: '', message: '' });
  const [sendingEmail, setSendingEmail] = useState(false);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/orders/customers');
      setCustomers(res.data || []);
    } catch (err) {
      console.error('Failed to load customers:', err);
      toast.error('Could not load customers from server.', 'Load Failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const openEmailModal = (customer) => {
    if (!customer.email) {
      toast.warning(`${customer.name} did not provide an email address.`, 'No Email Address');
      return;
    }
    setSelectedCustomer(customer);
    setEmailContent({ subject: '', message: '' });
    setIsEmailModalOpen(true);
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!selectedCustomer?.email) return;

    setSendingEmail(true);
    try {
      await api.post(
        '/orders/customers/email',
        {
          email: selectedCustomer.email,
          name: selectedCustomer.name,
          subject: emailContent.subject,
          message: emailContent.message,
        },
        { timeout: 45000 }
      );
      setIsEmailModalOpen(false);
      toast.success(`Email sent to ${selectedCustomer.name}.`, 'Message Sent');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not send email right now.',
        'Email Failed'
      );
    } finally {
      setSendingEmail(false);
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 relative">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search customers by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
          />
        </div>
        <button
          onClick={fetchCustomers}
          className="inline-flex items-center gap-2 px-4 py-2 bg-bosal-deep-green text-bosal-beige rounded-xl font-medium hover:bg-bosal-bright-green transition-colors text-sm shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Customers Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="text-gray-400 text-sm border-b border-gray-100 bg-gray-50">
                <th className="p-4 font-medium">Customer</th>
                <th className="p-4 font-medium">Type</th>
                <th className="p-4 font-medium">Contact</th>
                <th className="p-4 font-medium">Total Orders</th>
                <th className="p-4 font-medium">Total Spent</th>
                <th className="p-4 font-medium">First Seen</th>
                <th className="p-4 font-medium text-center">Message</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-gray-400">
                    Loading live customers...
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-gray-500">
                    {searchQuery
                      ? `No customers found matching "${searchQuery}".`
                      : 'No customers yet. Customers appear here automatically as orders or signups arrive.'}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-bosal-deep-green/5 text-bosal-deep-green flex items-center justify-center font-bold uppercase">
                          {(customer.name || 'C').charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-bosal-deep-green">{customer.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          customer.type === 'Registered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-bosal-beige text-bosal-deep-green/80'
                        }`}
                      >
                        {customer.type}
                      </span>
                    </td>
                    <td className="p-4">
                      <p className="text-gray-700">{customer.email || 'No email'}</p>
                      <p className="text-xs text-gray-400">{customer.phone || 'No phone'}</p>
                    </td>
                    <td className="p-4 text-gray-600 font-medium">
                      <span className="bg-gray-100 px-3 py-1 rounded-full">
                        {customer.orders} order{customer.orders === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-bosal-bright-green">
                      ₦{(customer.spent || 0).toLocaleString()}
                    </td>
                    <td className="p-4 text-gray-500 text-xs">
                      {customer.joined
                        ? new Date(customer.joined).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => openEmailModal(customer)}
                        disabled={!customer.email}
                        className="p-2 text-gray-400 hover:text-bosal-bright-green hover:bg-bosal-bright-green/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title={customer.email ? 'Send Email' : 'No email available'}
                      >
                        <Mail className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Email Modal */}
      <AnimatePresence>
        {isEmailModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-bosal-deep-green/50 backdrop-blur-sm"
              onClick={() => setIsEmailModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden z-10"
            >
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <div>
                  <h3 className="text-xl font-bold text-bosal-deep-green">Compose Message</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    To: {selectedCustomer?.name} ({selectedCustomer?.email})
                  </p>
                </div>
                <button onClick={() => setIsEmailModalOpen(false)} className="text-gray-400 hover:text-bosal-deep-green">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <form onSubmit={handleSendEmail} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                  <input
                    required
                    type="text"
                    value={emailContent.subject}
                    onChange={(e) => setEmailContent({ ...emailContent, subject: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
                    placeholder="Message Subject"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                  <textarea
                    required
                    rows="6"
                    value={emailContent.message}
                    onChange={(e) => setEmailContent({ ...emailContent, message: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green resize-none"
                    placeholder="Type your message here..."
                  />
                </div>
                <div className="pt-4 flex gap-3 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsEmailModalOpen(false)}
                    disabled={sendingEmail}
                    className="px-6 py-2 border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingEmail}
                    className="flex items-center gap-2 px-6 py-2 bg-bosal-bright-green text-white rounded-xl font-bold hover:bg-bosal-deep-green transition-colors disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" /> {sendingEmail ? 'Sending...' : 'Send Message'}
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

export default AdminCustomers;
