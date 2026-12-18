import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Clock, RefreshCw, ShoppingCart, CreditCard } from 'lucide-react';
import PaystackPop from '@paystack/inline-js';
import api from '../api/axios';
import useCartStore from '../store/cartStore';
import useOrderTrackStore from '../store/orderTrackStore';
import { toast } from '../store/toastStore';

const PaymentVerification = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const clearCart = useCartStore((state) => state.clearCart);
  const addTrackedOrder = useOrderTrackStore((state) => state.addTrackedOrder);
  const syncOrderStatus = useOrderTrackStore((state) => state.syncOrderStatus);

  const reference = searchParams.get('reference') || searchParams.get('trxref');
  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'pending' | 'failed'
  const [order, setOrder] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [retrying, setRetrying] = useState(false);

  const checkPayment = useCallback(async () => {
    if (!reference) {
      setStatus('failed');
      setErrorMsg('No payment reference was provided.');
      return;
    }

    setStatus('verifying');
    try {
      const res = await api.get(`/orders/verify/${encodeURIComponent(reference)}`);
      const verifiedOrder = res.data.order;
      setOrder(verifiedOrder);
      if (verifiedOrder) {
        addTrackedOrder(verifiedOrder);
        syncOrderStatus(verifiedOrder);
      }

      if (res.data.verified && res.data.paymentStatus === 'Successful') {
        clearCart(); // Clear cart ONLY after Paystack payment is verified successful
        setStatus('success');
        toast.success('Payment verified! Your order is confirmed.', 'Payment Successful');
      } else if (res.data.paymentStatus === 'Failed') {
        setStatus('failed');
        setErrorMsg('Your payment did not go through. Your items are still saved in your cart.');
      } else {
        setStatus('pending');
      }
    } catch (err) {
      console.error('Payment verification error:', err);
      setStatus('failed');
      setErrorMsg(err.response?.data?.message || 'Could not verify payment right now. Your cart items are still saved.');
    }
  }, [reference, clearCart, addTrackedOrder, syncOrderStatus]);

  useEffect(() => {
    checkPayment();
  }, [checkPayment]);

  const handleRetryPayment = async () => {
    if (!order?.orderId) {
      navigate('/checkout');
      return;
    }
    setRetrying(true);
    try {
      const res = await api.post(`/orders/${encodeURIComponent(order.orderId)}/retry-payment`);
      if (res.data.access_code) {
        const retryRef = res.data.reference;
        const popup = new PaystackPop();
        popup.resumeTransaction(res.data.access_code, {
          onLoad: () => setRetrying(false),
          onSuccess: (transaction) => {
            const finalRef = transaction?.reference || retryRef;
            navigate(`/payment-verification?reference=${encodeURIComponent(finalRef)}`, { replace: true });
            checkPayment();
          },
          onCancel: () => {
            setRetrying(false);
            toast.info('Payment popup closed. Your items remain in your cart.', 'Payment Cancelled');
          },
          onError: (err) => {
            setRetrying(false);
            toast.error(err?.message || 'Payment could not be completed.', 'Payment Error');
          },
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not restart Paystack payment.', 'Retry Failed');
      setRetrying(false);
    }
  };

  return (
    <div className="min-h-screen bg-bosal-beige flex items-center justify-center pt-24 pb-20 px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl p-10 md:p-14 max-w-xl w-full text-center shadow-xl"
      >
        {status === 'verifying' && (
          <>
            <div className="w-20 h-20 border-4 border-bosal-deep-green/20 border-t-bosal-deep-green rounded-full animate-spin mx-auto mb-6" />
            <h1 className="text-3xl font-display font-bold text-bosal-deep-green mb-3">
              Verifying Payment...
            </h1>
            <p className="text-bosal-deep-green/70">
              Please wait while we confirm your Paystack transaction for{' '}
              <span className="font-mono font-bold">{reference}</span>.
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-24 h-24 bg-bosal-bright-green/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="w-12 h-12 text-bosal-bright-green" />
            </div>
            <h1 className="text-4xl font-display font-bold text-bosal-deep-green mb-3">
              Payment Successful!
            </h1>
            <p className="text-bosal-deep-green/70 mb-6">
              Thank you for your order! Your Paystack payment has been confirmed and your cart has been cleared.
            </p>
            {order && (
              <div className="bg-bosal-beige/50 rounded-2xl p-5 mb-8 text-left space-y-2.5 text-sm text-bosal-deep-green">
                <div className="flex justify-between">
                  <span className="text-bosal-deep-green/60">Order ID</span>
                  <span className="font-mono font-bold">{order.orderId}</span>
                </div>
                {order.paystackReference && (
                  <div className="flex justify-between">
                    <span className="text-bosal-deep-green/60">Paystack Ref</span>
                    <span className="font-mono text-xs font-semibold">{order.paystackReference}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-bosal-deep-green/60">Items</span>
                  <span className="font-semibold">
                    {(order.items || []).reduce((s, i) => s + i.quantity, 0)} item(s)
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-bosal-deep-green/10">
                  <span className="text-bosal-deep-green/60">Total Paid</span>
                  <span className="font-bold text-bosal-bright-green text-base">
                    ₦{order.total?.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-bosal-deep-green/60">Order Status</span>
                  <span className="font-bold">{order.orderStatus}</span>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {order?.orderId && (
                <button
                  onClick={() => navigate(`/track-order/${encodeURIComponent(order.orderId)}`)}
                  className="bg-bosal-deep-green text-bosal-beige px-8 py-4 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
                >
                  Track Your Order
                </button>
              )}
              <button
                onClick={() => navigate('/')}
                className="border-2 border-bosal-deep-green/20 text-bosal-deep-green px-8 py-4 rounded-full font-bold hover:bg-bosal-beige transition-colors"
              >
                Return to Home
              </button>
            </div>
          </>
        )}

        {status === 'pending' && (
          <>
            <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Clock className="w-12 h-12 text-amber-600" />
            </div>
            <h1 className="text-3xl font-display font-bold text-bosal-deep-green mb-3">
              Payment Still Pending
            </h1>
            <p className="text-bosal-deep-green/70 mb-8">
              We haven't received payment confirmation for{' '}
              <span className="font-mono font-bold">{order?.orderId || reference}</span> yet. Your items are still safely in your cart.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center flex-wrap">
              <button
                onClick={checkPayment}
                className="inline-flex items-center justify-center gap-2 bg-bosal-deep-green text-bosal-beige px-7 py-3.5 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
              >
                <RefreshCw className="w-4 h-4" /> Check Again
              </button>
              {order?.orderId && (
                <button
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="inline-flex items-center justify-center gap-2 bg-bosal-bright-green text-white px-7 py-3.5 rounded-full font-bold hover:bg-bosal-deep-green transition-colors disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" /> {retrying ? 'Opening...' : 'Pay Now'}
                </button>
              )}
              <Link
                to="/cart"
                className="inline-flex items-center justify-center gap-2 border-2 border-bosal-deep-green/20 text-bosal-deep-green px-7 py-3.5 rounded-full font-bold hover:bg-bosal-beige transition-colors"
              >
                <ShoppingCart className="w-4 h-4" /> Back to Cart
              </Link>
            </div>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-12 h-12 text-red-500" />
            </div>
            <h1 className="text-3xl font-display font-bold text-bosal-deep-green mb-3">
              Payment Not Completed
            </h1>
            <p className="text-bosal-deep-green/70 mb-8">
              {errorMsg || 'Your payment could not be confirmed. Your items are still waiting in your cart.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {order?.orderId ? (
                <button
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="inline-flex items-center justify-center gap-2 bg-bosal-deep-green text-bosal-beige px-8 py-3.5 rounded-full font-bold hover:bg-bosal-bright-green transition-colors disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" /> {retrying ? 'Redirecting...' : 'Retry Payment'}
                </button>
              ) : (
                <Link
                  to="/checkout"
                  className="inline-flex items-center justify-center gap-2 bg-bosal-deep-green text-bosal-beige px-8 py-3.5 rounded-full font-bold hover:bg-bosal-bright-green transition-colors"
                >
                  Try Checkout Again
                </Link>
              )}
              <Link
                to="/cart"
                className="inline-flex items-center justify-center gap-2 border-2 border-bosal-deep-green/20 text-bosal-deep-green px-8 py-3.5 rounded-full font-bold hover:bg-bosal-beige transition-colors"
              >
                <ShoppingCart className="w-4 h-4" /> View Cart
              </Link>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default PaymentVerification;
