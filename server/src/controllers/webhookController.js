const crypto = require('crypto');
const Order = require('../models/Order');
const { isPaystackConfigured } = require('../services/paystackService');
const { sendOrderStatusEmail, sendAdminOrderAlertEmail } = require('../services/emailService');

// @desc    Handle Paystack Webhooks
// @route   POST /api/webhooks/paystack
// @access  Public (verified via HMAC-SHA512 signature)
const handlePaystackWebhook = async (req, res) => {
    try {
        if (!isPaystackConfigured()) {
            return res.status(503).send('Paystack is not configured');
        }

        const signature = req.headers['x-paystack-signature'];
        if (!signature || typeof signature !== 'string') {
            return res.status(400).send('Missing signature');
        }

        const payload = req.rawBody || Buffer.from(JSON.stringify(req.body));
        const expectedHash = crypto
            .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY.trim())
            .update(payload)
            .digest('hex');

        const sigBuf = Buffer.from(signature, 'utf8');
        const expectedBuf = Buffer.from(expectedHash, 'utf8');
        const isValid =
            sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

        if (!isValid) {
            return res.status(400).send('Invalid signature');
        }

        const event = req.body;
        const reference = event?.data?.reference;

        if (!reference) {
            return res.status(200).send('Webhook Received');
        }

        const order = await Order.findOne({
            $or: [{ orderId: reference }, { paystackReference: reference }],
        }).populate('user', 'name email');

        if (!order) {
            console.warn('Paystack webhook received for unknown reference:', reference);
            return res.status(200).send('Webhook Received');
        }

        if (event.event === 'charge.success') {
            const expectedKobo = Math.round(order.total * 100);
            const paidKobo = Number(event.data.amount || 0);
            const currency = (event.data.currency || 'NGN').toUpperCase();

            if (paidKobo < expectedKobo || currency !== 'NGN') {
                console.error(
                    `Paystack amount/currency mismatch for ${order.orderId}: expected ${expectedKobo} NGN, got ${paidKobo} ${currency}`
                );
                return res.status(200).send('Amount mismatch logged');
            }

            if (order.paymentStatus !== 'Successful') {
                order.paymentStatus = 'Successful';
                if (order.orderStatus === 'Pending') {
                    order.orderStatus = 'Confirmed';
                }
                order.paystackReference = reference;
                await order.save();
                console.log('Payment verified via webhook for order: ' + order.orderId);
                sendOrderStatusEmail(order, { paymentConfirmed: true }).catch(() => {});
                sendAdminOrderAlertEmail(order, { eventLabel: 'Paid Paystack Order' }).catch(() => {});
            }
        } else if (event.event === 'charge.failed') {
            if (order.paymentStatus === 'Pending') {
                order.paymentStatus = 'Failed';
                await order.save();
                console.log('Payment marked Failed via webhook for order: ' + order.orderId);
            }
        }

        return res.status(200).send('Webhook Received');
    } catch (error) {
        console.error('Webhook Error:', error);
        return res.status(500).send('Webhook Error');
    }
};

module.exports = { handlePaystackWebhook };
