const crypto = require('crypto');
const Order = require('../models/Order');

// @desc    Handle Paystack Webhooks
// @route   POST /api/webhooks/paystack
// @access  Public
const handlePaystackWebhook = async (req, res) => {
    try {
        const hash = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
                            .update(JSON.stringify(req.body))
                            .digest('hex');
        
        if (hash === req.headers['x-paystack-signature']) {
            const event = req.body;

            if (event.event === 'charge.success') {
                const reference = event.data.reference;
                
                const order = await Order.findOne({ orderId: reference });
                if (order && order.paymentStatus === 'Pending') {
                    order.paymentStatus = 'Successful';
                    order.orderStatus = 'Confirmed';
                    order.paystackReference = reference;
                    await order.save();
                    console.log('Payment verified via webhook for order: ' + reference);
                }
            }
            res.status(200).send('Webhook Received');
        } else {
            res.status(400).send('Invalid signature');
        }
    } catch (error) {
        console.error('Webhook Error:', error);
        res.status(500).send('Webhook Error');
    }
};

module.exports = { handlePaystackWebhook };
