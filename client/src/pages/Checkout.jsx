import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, CreditCard, Wallet, Truck, Store, CheckCircle2, ShoppingCart, Clock, RefreshCw } from 'lucide-react';
import PaystackPop from '@paystack/inline-js';
import useCartStore from '../store/cartStore';
import useAuthStore from '../store/authStore';
import useOrderTrackStore from '../store/orderTrackStore';
import { toast } from '../store/toastStore';
import api from '../api/axios';

const Checkout = () => {
  const navigate = useNavigate();
  const { items, getSubtotal, deliveryFee: defaultDeliveryFee, clearCart } = useCartStore();
  const user = useAuthStore((state) => state.user);
  const addTrackedOrder = useOrderTrackStore((state) => state.addTrackedOrder);
  const syncOrderStatus = useOrderTrackStore((state) => state.syncOrderStatus);
  const [zones, setZones] = useState([]);
  const [selectedZone, setSelectedZone] = useState('');
  const [bankDetails, setBankDetails] = useState({
    bankName: 'Guaranty Trust Bank (GTB)',
    accountName: 'Bosal Stores & Kitchen',
    accountNumber: '0123456789',
  });

  // Customer & Delivery Form State (pre-filled from logged-in profile when available)
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [instructions, setInstructions] = useState('');
  const [transferAccountName, setTransferAccountName] = useState('');

  const [orderMethod, setOrderMethod] = useState('delivery'); // 'delivery' or 'pickup'
  const [paymentMethod, setPaymentMethod] = useState('card'); // 'card' or 'transfer'
  const [paystackConfig, setPaystackConfig] = useState({ paystackEnabled: true, paystackMode: null });
  const [isProcessing, setIsProcessing] = useState(false);

  // Completed bank transfer / confirmed state
  const [pendingOrder, setPendingOrder] = useState(null);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);

  useEffect(() => {
    api.get('/delivery-zones')
      .then((res) => {
        setZones(res.data);
        if (res.data.length > 0) setSelectedZone(res.data[0]._id);
      })
      .catch((err) => console.error('Failed to load delivery zones:', err));

    api.get('/restaurant/status')
      .then((res) => {
        if (res.data?.bankDetails) {
          setBankDetails(res.data.bankDetails);
        }
      })
      .catch((err) => console.error('Failed to load bank details:', err));

    api.get('/orders/payment-config')
      .then((res) => {
        if (res.data) setPaystackConfig(res.data);
      })
      .catch(() => {});
  }, []);

  const activeZone = zones.find((z) => z._id === selectedZone);
  const currentDeliveryFee = activeZone ? activeZone.fee : defaultDeliveryFee;
  const subtotal = getSubtotal();
  const finalTotal = orderMethod === 'delivery' ? subtotal + currentDeliveryFee : subtotal;

  // If cart is empty and there is no active pending/confirmed order, show empty state
  if (items.length === 0 && !pendingOrder && !paymentConfirmed) {
    return (
      <div className="min-h-screen bg-bosal-beige flex items-center justify-center pt-24 pb-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="bg-white w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
            <ShoppingCart className="w-10 h-10 text-bosal-deep-green/30" />
          </div>
          <h2 className="text-3xl font-display font-bold text-bosal-deep-green mb-4">Nothing to checkout</h2>
          <p className="text-bosal-deep-green/70 mb-8 max-w-md mx-auto">
            Looks like your cart is empty. Add some delicious meals before checking out!
          </p>
          <Link
            to="/menu"
            aria-label="Back to Menu"
            className="inline-block bg-bosal-deep-green text-bosal-beige px-8 py-3 rounded-full font-medium hover:bg-bosal-bright-green transition-colors focus:outline-none focus:ring-4 focus:ring-bosal-bright-green"
          >
            Back to Menu
          </Link>
        </motion.div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (paymentMethod === 'transfer' && !transferAccountName.trim()) {
      toast.warning('Please enter the name on the bank account you are transferring from.', 'Account Name Required');
      return;
    }

    if (orderMethod === 'delivery' && !selectedZone) {
      toast.warning('Please select a delivery zone before continuing.', 'Delivery Zone Required');
      return;
    }

    setIsProcessing(true);

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim() || 'Website Guest';
      const payload = {
        items: items.map((item) => ({
          menuItem: item._id || item.id,
          quantity: item.quantity,
        })),
        fulfilmentMethod: orderMethod,
        paymentMethod,
        guestInfo: {
          name: fullName,
          phone: phone.trim(),
          email: email.trim(),
        },
      };

      if (paymentMethod === 'transfer') {
        payload.transferAccountName = transferAccountName.trim();
      }

      if (orderMethod === 'delivery') {
        payload.deliveryInfo = {
          zone: selectedZone,
          address: instructions.trim()
            ? `${address.trim()} (${instructions.trim()})`
            : address.trim(),
        };
      }

      const res = await api.post('/orders/checkout', payload);

      // Save order for guest/logged-in live tracking & status notifications
      if (res.data.order) {
        addTrackedOrder(res.data.order);
      }

      // Card payment via Paystack Inline Popup (stays right on our website!)
      if (res.data.access_code) {
        const orderRef = res.data.reference || res.data.order?.orderId;
        const popup = new PaystackPop();
        popup.resumeTransaction(res.data.access_code, {
          onLoad: () => {
            setIsProcessing(false);
          },
          onSuccess: async (transaction) => {
            setIsProcessing(true);
            toast.info('Payment received! Confirming your order...', 'Verifying Payment');
            try {
              const refToVerify = transaction?.reference || orderRef;
              const verifyRes = await api.get(`/orders/verify/${encodeURIComponent(refToVerify)}`);
              const verifiedOrder = verifyRes.data.order || res.data.order;

              if (verifiedOrder) {
                addTrackedOrder(verifiedOrder);
                syncOrderStatus(verifiedOrder);
              }

              if (verifyRes.data.verified && verifyRes.data.paymentStatus === 'Successful') {
                clearCart(); // Clear cart ONLY after verified successful payment
                setPendingOrder(verifiedOrder);
                setPaymentConfirmed(true);
                toast.success('Payment successful! Your order is confirmed.', 'Order Confirmed');
              } else {
                toast.warning(
                  'Payment is still being verified. Check your order status on Track Order.',
                  'Verification Pending'
                );
              }
            } catch (verifyErr) {
              console.error('Inline Paystack verification error:', verifyErr);
              toast.error(
                verifyErr.response?.data?.message ||
                  'Payment went through, but verification timed out. Please check Track Order.',
                'Verification Error'
              );
            } finally {
              setIsProcessing(false);
            }
          },
          onCancel: () => {
            setIsProcessing(false);
            toast.info(
              'Payment window closed. Your items are still safely in your cart.',
              'Payment Cancelled'
            );
          },
          onError: (error) => {
            setIsProcessing(false);
            toast.error(
              error?.message || 'Could not complete Paystack payment. Your cart items are still saved.',
              'Payment Error'
            );
          },
        });
        return;
      }

      // Bank transfer checkout completed: immediately clear cart and show transfer instructions
      clearCart();
      setPendingOrder(res.data.order);
      setIsProcessing(false);
      toast.success(
        'Your order has been placed! Complete your transfer using the bank details shown.',
        'Order Placed'
      );
    } catch (err) {
      console.error('Checkout error:', err);
      const message =
        err.response?.data?.message || 'Could not create your order. Please check your details and try again.';
      toast.error(message, 'Checkout Failed');
      setIsProcessing(false);
    }
  };

  const handleCheckTransferStatus = async () => {
    if (!pendingOrder?.orderId) return;
    setCheckingPayment(true);
    try {
      const res = await api.get(`/orders/verify/${encodeURIComponent(pendingOrder.orderId)}`);
      if (res.data.verified && res.data.paymentStatus === 'Successful') {
        setPaymentConfirmed(true);
        toast.success('Your bank transfer has been confirmed!', 'Payment Confirmed');
      } else {
        toast.info(
          'Your transfer is still awaiting confirmation. We will process your order as soon as it is confirmed.',
          'Payment Pending'
        );
      }
    } catch (err) {
      console.error('Status check failed:', err);
      toast.error('Could not check payment status right now. Please try again shortly.', 'Connection Issue');
    } finally {
      setCheckingPayment(false);
    }
  };

  if (paymentConfirmed && pendingOrder) {
    return (
      <div className="min-h-screen bg-bosal-beige flex items-center justify-center pt-24 pb-20 px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-10 md:p-16 max-w-2xl w-full text-center shadow-xl"
        >
          <div className="w-24 h-24 bg-bosal-bright-green/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12 text-bosal-bright-green" />
          </div>
          <h1 className="text-4xl font-display font-bold text-bosal-deep-green mb-4">
            Order Confirmed!
          </h1>
          <p className="text-lg text-bosal-deep-green/70 mb-8">
            Your payment for order <span className="font-mono font-bold">{pendingOrder.orderId}</span> has been confirmed.
            {orderMethod === 'delivery'
              ? ' Your delicious meals will be delivered shortly.'
              : ' Your meals will be ready for pickup soon.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate(`/track-order/${encodeURIComponent(pendingOrder.orderId)}`)}
              className="bg-bosal-deep-green text-bosal-beige px-10 py-4 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
            >
              Track Your Order
            </button>
            <button
              onClick={() => navigate('/')}
              className="border-2 border-bosal-deep-green/20 text-bosal-deep-green px-10 py-4 rounded-full font-bold hover:bg-bosal-beige transition-colors"
            >
              Return to Home
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (pendingOrder) {
    return (
      <div className="min-h-screen bg-bosal-beige flex items-center justify-center pt-24 pb-20 px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-10 md:p-16 max-w-2xl w-full text-center shadow-xl"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
            className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <Clock className="w-12 h-12 text-amber-600" />
          </motion.div>
          <h1 className="text-4xl font-display font-bold text-bosal-deep-green mb-4">
            Awaiting Transfer Confirmation
          </h1>

          <p className="text-lg text-bosal-deep-green/70 mb-8">
            Thank you for placing your order! Please complete your transfer using the details below and include your Order ID as the narration.
          </p>

          <div className="bg-bosal-beige/50 border border-bosal-deep-green/10 rounded-2xl p-6 mb-8 text-left">
            <h3 className="font-bold text-bosal-deep-green mb-4 text-center">Please make your transfer to:</h3>
            <div className="space-y-3 text-bosal-deep-green/80">
              <div className="flex justify-between border-b border-bosal-deep-green/5 pb-2">
                <span className="font-medium">Order ID / Narration:</span>
                <span className="font-bold font-mono">{pendingOrder.orderId}</span>
              </div>
              {pendingOrder.transferAccountName && (
                <div className="flex justify-between border-b border-bosal-deep-green/5 pb-2">
                  <span className="font-medium">Transferring From:</span>
                  <span className="font-bold">{pendingOrder.transferAccountName}</span>
                </div>
              )}
              <div className="flex justify-between border-b border-bosal-deep-green/5 pb-2">
                <span className="font-medium">Bank:</span>
                <span className="font-bold">{bankDetails.bankName}</span>
              </div>
              <div className="flex justify-between border-b border-bosal-deep-green/5 pb-2">
                <span className="font-medium">Account Name:</span>
                <span className="font-bold">{bankDetails.accountName}</span>
              </div>
              <div className="flex justify-between items-center border-b border-bosal-deep-green/5 pb-2">
                <span className="font-medium">Account Number:</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold font-mono tracking-wider">{bankDetails.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bankDetails.accountNumber);
                      toast.success('Account number copied to clipboard!', 'Copied');
                    }}
                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-bosal-deep-green/10 text-bosal-deep-green hover:bg-bosal-deep-green hover:text-bosal-beige transition-colors"
                  >
                    Copy
                  </button>
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <span className="font-medium">Amount to Transfer:</span>
                <span className="font-bold text-bosal-bright-green text-xl">
                  ₦{pendingOrder.total?.toLocaleString()}
                </span>
              </div>
            </div>
            <p className="text-sm text-bosal-deep-green/60 mt-4 text-center">
              Your order will be dispatched as soon as your transfer is confirmed.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate(`/track-order/${encodeURIComponent(pendingOrder.orderId)}`)}
              className="inline-flex items-center justify-center gap-2 bg-bosal-deep-green text-bosal-beige px-8 py-4 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
            >
              Track Your Order
            </button>
            <button
              onClick={handleCheckTransferStatus}
              disabled={checkingPayment}
              className="inline-flex items-center justify-center gap-2 border-2 border-bosal-deep-green/20 text-bosal-deep-green px-8 py-4 rounded-full font-bold hover:bg-bosal-beige transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checkingPayment ? 'animate-spin' : ''}`} />
              {checkingPayment ? 'Checking...' : 'Check Payment Status'}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bosal-beige pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 text-bosal-deep-green hover:text-bosal-bright-green font-medium mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Cart
        </Link>

        <h1 className="text-4xl md:text-5xl font-display font-bold text-bosal-deep-green mb-10">Checkout</h1>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Main Checkout Form */}
          <div className="lg:w-2/3">
            <form onSubmit={handleSubmit} className="space-y-10">
              {/* Order Method */}
              <section className="bg-white p-8 rounded-3xl shadow-sm">
                <h2 className="text-2xl font-bold text-bosal-deep-green mb-6">Order Method</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setOrderMethod('delivery')}
                    className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-colors ${
                      orderMethod === 'delivery'
                        ? 'border-bosal-bright-green bg-bosal-bright-green/5'
                        : 'border-bosal-deep-green/10 hover:border-bosal-deep-green/30'
                    }`}
                  >
                    <Truck
                      className={`w-6 h-6 ${
                        orderMethod === 'delivery' ? 'text-bosal-bright-green' : 'text-bosal-deep-green/50'
                      }`}
                    />
                    <div className="text-left">
                      <span className="block font-bold text-bosal-deep-green">Delivery</span>
                      <span className="text-sm text-bosal-deep-green/60">
                        ₦{currentDeliveryFee.toLocaleString()}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderMethod('pickup')}
                    className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-colors ${
                      orderMethod === 'pickup'
                        ? 'border-bosal-bright-green bg-bosal-bright-green/5'
                        : 'border-bosal-deep-green/10 hover:border-bosal-deep-green/30'
                    }`}
                  >
                    <Store
                      className={`w-6 h-6 ${
                        orderMethod === 'pickup' ? 'text-bosal-bright-green' : 'text-bosal-deep-green/50'
                      }`}
                    />
                    <div className="text-left">
                      <span className="block font-bold text-bosal-deep-green">Store Pickup</span>
                      <span className="text-sm text-bosal-deep-green/60">Free</span>
                    </div>
                  </button>
                </div>
              </section>

              {/* Customer Details */}
              <section className="bg-white p-8 rounded-3xl shadow-sm">
                <h2 className="text-2xl font-bold text-bosal-deep-green mb-6">Contact Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-bold text-bosal-deep-green mb-2">First Name</label>
                    <input
                      required
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="Jane"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-bosal-deep-green mb-2">Last Name</label>
                    <input
                      required
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="Doe"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-bold text-bosal-deep-green mb-2">Email Address</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="jane@example.com"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-bold text-bosal-deep-green mb-2">Phone Number</label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                      placeholder="+234 ..."
                    />
                  </div>
                </div>

                <AnimatePresence>
                  {orderMethod === 'delivery' && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden mt-6"
                    >
                      <h2 className="text-2xl font-bold text-bosal-deep-green mb-6 pt-6 border-t border-bosal-deep-green/10">
                        Delivery Address
                      </h2>
                      <div className="space-y-6">
                        {zones.length > 0 && (
                          <div>
                            <label className="block text-sm font-bold text-bosal-deep-green mb-2">
                              Delivery Zone
                            </label>
                            <select
                              required
                              value={selectedZone}
                              onChange={(e) => setSelectedZone(e.target.value)}
                              className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                            >
                              {zones.map((zone) => (
                                <option key={zone._id} value={zone._id}>
                                  {zone.name} — ₦{zone.fee.toLocaleString()}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div>
                          <label className="block text-sm font-bold text-bosal-deep-green mb-2">Street Address</label>
                          <input
                            required
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                            placeholder="123 Hilltop Avenue"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-bosal-deep-green mb-2">
                            Additional Instructions (Optional)
                          </label>
                          <input
                            type="text"
                            value={instructions}
                            onChange={(e) => setInstructions(e.target.value)}
                            className="w-full bg-bosal-beige/30 border border-bosal-deep-green/10 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                            placeholder="E.g. Call when outside"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

              {/* Payment Method */}
              <section className="bg-white p-8 rounded-3xl shadow-sm">
                <h2 className="text-2xl font-bold text-bosal-deep-green mb-6">Payment</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-colors ${
                      paymentMethod === 'card'
                        ? 'border-bosal-bright-green bg-bosal-bright-green/5'
                        : 'border-bosal-deep-green/10 hover:border-bosal-deep-green/30'
                    }`}
                  >
                    <CreditCard
                      className={`w-6 h-6 ${
                        paymentMethod === 'card' ? 'text-bosal-bright-green' : 'text-bosal-deep-green/50'
                      }`}
                    />
                    <span className="font-bold text-bosal-deep-green">Debit / Credit Card (Paystack)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transfer')}
                    className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-colors ${
                      paymentMethod === 'transfer'
                        ? 'border-bosal-bright-green bg-bosal-bright-green/5'
                        : 'border-bosal-deep-green/10 hover:border-bosal-deep-green/30'
                    }`}
                  >
                    <Wallet
                      className={`w-6 h-6 ${
                        paymentMethod === 'transfer' ? 'text-bosal-bright-green' : 'text-bosal-deep-green/50'
                      }`}
                    />
                    <span className="font-bold text-bosal-deep-green">Bank Transfer</span>
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {paymentMethod === 'card' && (
                    <motion.div
                      key="card"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="bg-bosal-beige/50 p-6 rounded-2xl border border-bosal-deep-green/10 space-y-3 text-center"
                    >
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                        <span className="px-2.5 py-1 rounded-full bg-white text-bosal-deep-green border border-bosal-deep-green/10">Visa</span>
                        <span className="px-2.5 py-1 rounded-full bg-white text-bosal-deep-green border border-bosal-deep-green/10">Mastercard</span>
                        <span className="px-2.5 py-1 rounded-full bg-white text-bosal-deep-green border border-bosal-deep-green/10">Verve</span>
                        <span className="px-2.5 py-1 rounded-full bg-white text-bosal-deep-green border border-bosal-deep-green/10">USSD &amp; Bank</span>
                        {paystackConfig.paystackMode === 'test' && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                            Test Mode
                          </span>
                        )}
                      </div>
                      {paystackConfig.paystackEnabled ? (
                        <p className="text-bosal-deep-green/80 text-sm">
                          A secure Paystack payment popup will open right here on this page—you won't leave our website. Your cart items stay saved until payment succeeds.
                        </p>
                      ) : (
                        <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs font-medium">
                          Paystack key is not configured in <code className="font-mono">server/.env</code> yet. Add <code className="font-mono">PAYSTACK_SECRET_KEY</code> to enable card payments, or select <strong>Bank Transfer</strong> above.
                        </p>
                      )}
                    </motion.div>
                  )}
                  {paymentMethod === 'transfer' && (
                    <motion.div
                      key="transfer"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="bg-bosal-beige/50 p-6 rounded-2xl border border-bosal-deep-green/10 space-y-4"
                    >
                      <div>
                        <label className="block text-sm font-bold text-bosal-deep-green mb-2">
                          Account Name Transferring From
                        </label>
                        <input
                          required
                          type="text"
                          value={transferAccountName}
                          onChange={(e) => setTransferAccountName(e.target.value)}
                          className="w-full bg-white border border-bosal-deep-green/15 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-bosal-bright-green text-bosal-deep-green"
                          placeholder="Enter the full name on the bank account you'll transfer from"
                        />
                        <p className="text-xs text-bosal-deep-green/60 mt-2">
                          This helps our team quickly identify and confirm your bank transfer. Our bank account details will be shown on the next screen.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

              {/* Mobile Submit (Hidden on LG) */}
              <div className="lg:hidden">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-4 bg-bosal-deep-green text-bosal-beige rounded-full font-bold text-lg hover:bg-bosal-bright-green transition-colors flex justify-center items-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <div className="w-5 h-5 border-2 border-bosal-beige border-t-transparent rounded-full animate-spin"></div>
                      Processing...
                    </span>
                  ) : paymentMethod === 'transfer' ? (
                    `Place Order • ₦${finalTotal.toLocaleString()}`
                  ) : (
                    `Pay ₦${finalTotal.toLocaleString()}`
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:w-1/3 hidden lg:block">
            <div className="bg-bosal-deep-green text-bosal-beige rounded-3xl p-8 sticky top-28 shadow-xl">
              <h2 className="text-2xl font-display font-bold mb-6">Order Summary</h2>

              <div className="space-y-4 mb-6 pb-6 border-b border-bosal-beige/20 max-h-64 overflow-y-auto hide-scrollbar">
                {items.map((item) => (
                  <div key={item._id || item.id} className="flex justify-between items-start text-sm">
                    <div className="flex gap-2">
                      <span className="text-bosal-bright-green font-bold">{item.quantity}x</span>
                      <span className="text-bosal-beige/80 truncate w-40">{item.name}</span>
                    </div>
                    <span className="font-bold">₦{(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-4 mb-6 pb-6 border-b border-bosal-beige/20">
                <div className="flex justify-between">
                  <span className="text-bosal-beige/70">Subtotal</span>
                  <span className="font-bold">₦{subtotal.toLocaleString()}</span>
                </div>
                {orderMethod === 'delivery' && (
                  <div className="flex justify-between">
                    <span className="text-bosal-beige/70">Delivery Fee</span>
                    <span className="font-bold">₦{currentDeliveryFee.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center mb-8">
                <span className="text-lg font-bold">Total</span>
                <span className="text-3xl font-bold text-bosal-bright-green">
                  ₦{finalTotal.toLocaleString()}
                </span>
              </div>

              <button
                onClick={() => {
                  const form = document.querySelector('form');
                  if (form.checkValidity()) {
                    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                  } else {
                    form.reportValidity();
                  }
                }}
                disabled={isProcessing}
                className="w-full py-4 bg-bosal-bright-green text-white rounded-full font-bold text-lg hover:bg-white hover:text-bosal-deep-green transition-colors flex justify-center items-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Processing...
                  </span>
                ) : paymentMethod === 'transfer' ? (
                  `Place Order • ₦${finalTotal.toLocaleString()}`
                ) : (
                  `Pay ₦${finalTotal.toLocaleString()}`
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
