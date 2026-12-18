const {
    isPaystackConfigured,
    isPaystackTestMode,
    initializePayment,
    verifyPayment,
} = require('../services/paystackService');
const {
    sendDirectCustomerMessage,
    sendOrderStatusEmail,
    sendAdminOrderAlertEmail,
    isEmailConfigured,
} = require('../services/emailService');
const Order = require('../models/Order');
const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const DeliveryZone = require('../models/DeliveryZone');
const RestaurantSettings = require('../models/RestaurantSettings');

const generateOrderId = () => {
    return 'ORD-' + Math.random().toString(36).substring(2, 9).toUpperCase();
};

const createOrder = async (req, res, next) => {
    try {
        const {
            items,
            fulfilmentMethod,
            deliveryInfo,
            guestInfo,
            paymentMethod = 'card',
            transferAccountName,
        } = req.body;

        const settings = await RestaurantSettings.findOne();
        if (settings && !settings.isAcceptingOrders) {
            res.status(400);
            throw new Error('Restaurant is currently not accepting orders');
        }

        if (!items || items.length === 0) {
            res.status(400);
            throw new Error('No order items');
        }

        if (paymentMethod === 'transfer' && (!transferAccountName || !transferAccountName.trim())) {
            res.status(400);
            throw new Error('Please enter the account name you are transferring from');
        }

        // Check Paystack availability before saving an order when paying online via card
        if (paymentMethod === 'card' && !isPaystackConfigured()) {
            res.status(503);
            throw new Error(
                'Online card payment (Paystack) is not configured yet. Please add PAYSTACK_SECRET_KEY to server/.env or choose Bank Transfer.'
            );
        }

        let subtotal = 0;
        const processedItems = [];

        for (const item of items) {
            const dbItem = await MenuItem.findById(item.menuItem);

            if (!dbItem) {
                res.status(404);
                throw new Error('Menu item not found: ' + item.menuItem);
            }
            if (!dbItem.isAvailable) {
                res.status(400);
                throw new Error('Item is currently unavailable: ' + dbItem.name);
            }

            subtotal += dbItem.price * item.quantity;
            processedItems.push({
                menuItem: dbItem._id,
                name: dbItem.name,
                quantity: item.quantity,
                priceAtPurchase: dbItem.price,
            });
        }

        let deliveryFee = 0;
        if (fulfilmentMethod === 'delivery') {
            if (!deliveryInfo || !deliveryInfo.zone) {
                res.status(400);
                throw new Error('Delivery zone is required for delivery orders');
            }
            const zone = await DeliveryZone.findById(deliveryInfo.zone);
            if (!zone || !zone.isActive) {
                res.status(400);
                throw new Error('Invalid or inactive delivery zone');
            }
            deliveryFee = zone.fee;
        }

        const total = subtotal + deliveryFee;
        const orderId = generateOrderId();

        const orderData = {
            orderId,
            items: processedItems,
            subtotal,
            deliveryFee,
            total,
            fulfilmentMethod,
            deliveryInfo: fulfilmentMethod === 'delivery' ? deliveryInfo : undefined,
            paymentMethod,
            transferAccountName: paymentMethod === 'transfer' ? transferAccountName.trim() : undefined,
            paymentStatus: 'Pending',
            orderStatus: 'Pending',
        };

        if (req.user) {
            orderData.user = req.user._id;
        } else {
            if (!guestInfo || !guestInfo.name || !guestInfo.phone) {
                res.status(400);
                throw new Error('Guest info is required for guest checkout');
            }
            orderData.guestInfo = guestInfo;
        }

        const paymentEmail = req.user ? req.user.email : guestInfo?.email;

        if (paymentMethod === 'card' && !paymentEmail) {
            res.status(400);
            throw new Error('Email is required for card payment processing');
        }

        const createdOrder = await Order.create(orderData);

        // Bank Transfer: order stays Pending until payment is confirmed
        if (paymentMethod === 'transfer') {
            sendAdminOrderAlertEmail(createdOrder, { eventLabel: 'New Bank Transfer Order' }).catch(() => {});
            return res.status(201).json({
                order: createdOrder,
                paymentMethod: 'transfer',
                authorization_url: null,
            });
        }

        // Card Payment via Paystack
        try {
            const customerName = req.user ? req.user.name : guestInfo?.name || '';
            const customerPhone = req.user ? req.user.phone : guestInfo?.phone || '';
            const paystackData = await initializePayment({
                email: paymentEmail,
                amount: total,
                reference: orderId,
                orderId,
                customerName,
                phone: customerPhone,
                items: processedItems,
            });
            createdOrder.paystackReference = paystackData.reference || orderId;
            await createdOrder.save();

            return res.status(201).json({
                order: createdOrder,
                paymentMethod: 'card',
                authorization_url: paystackData.authorization_url,
                access_code: paystackData.access_code,
                reference: paystackData.reference || orderId,
            });
        } catch (paystackErr) {
            // Roll back pending order if Paystack initialization failed
            await Order.findByIdAndDelete(createdOrder._id);
            res.status(502);
            throw paystackErr;
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Public payment gateway availability status (no secrets exposed)
// @route   GET /api/orders/payment-config
// @access  Public
const getPaymentConfig = (req, res) => {
    const enabled = isPaystackConfigured();
    res.json({
        paystackEnabled: enabled,
        paystackMode: enabled ? (isPaystackTestMode() ? 'test' : 'live') : null,
    });
};

// @desc    Verify payment status for an order (used before clearing cart)
// @route   GET /api/orders/verify/:reference
// @access  Public
const verifyOrderPayment = async (req, res, next) => {
    try {
        const { reference } = req.params;
        const order = await Order.findOne({
            $or: [{ orderId: reference }, { paystackReference: reference }],
        }).populate('user', 'name email');

        if (!order) {
            res.status(404);
            throw new Error('Order not found');
        }

        // Already confirmed as paid (e.g., via webhook or admin confirmation)
        if (order.paymentStatus === 'Successful') {
            return res.json({
                verified: true,
                paymentStatus: order.paymentStatus,
                orderStatus: order.orderStatus,
                order,
            });
        }

        // Check live with Paystack if configured
        if (isPaystackConfigured()) {
            try {
                const txRef = order.paystackReference || reference;
                const paystackData = await verifyPayment(txRef);
                const expectedKobo = Math.round(order.total * 100);
                const paidKobo = Number(paystackData?.amount || 0);
                const currency = (paystackData?.currency || 'NGN').toUpperCase();

                if (paystackData && paystackData.status === 'success') {
                    if (paidKobo < expectedKobo || currency !== 'NGN') {
                        res.status(400);
                        throw new Error('Paid amount does not match order total');
                    }

                    order.paymentStatus = 'Successful';
                    if (order.orderStatus === 'Pending') {
                        order.orderStatus = 'Confirmed';
                    }
                    order.paystackReference = paystackData.reference || txRef;
                    await order.save();
                    sendOrderStatusEmail(order, { paymentConfirmed: true }).catch(() => {});
                    sendAdminOrderAlertEmail(order, { eventLabel: 'Paid Paystack Order' }).catch(() => {});

                    return res.json({
                        verified: true,
                        paymentStatus: order.paymentStatus,
                        orderStatus: order.orderStatus,
                        order,
                    });
                }

                if (paystackData && (paystackData.status === 'failed' || paystackData.status === 'abandoned')) {
                    order.paymentStatus = 'Failed';
                    await order.save();
                }
            } catch (err) {
                if (err.message === 'Paid amount does not match order total') {
                    throw err;
                }
                // Transaction may not exist on Paystack (e.g., bank transfer order)
                console.warn('Paystack verify lookup skipped:', err.message);
            }
        }

        return res.json({
            verified: false,
            paymentStatus: order.paymentStatus,
            orderStatus: order.orderStatus,
            order,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Generate a fresh Paystack payment link for an unpaid/failed order
// @route   POST /api/orders/:orderId/retry-payment
// @access  Public
const retryOrderPayment = async (req, res, next) => {
    try {
        if (!isPaystackConfigured()) {
            res.status(503);
            throw new Error('Paystack is not configured yet.');
        }

        const order = await Order.findOne({ orderId: req.params.orderId }).populate('user', 'name email phone');
        if (!order) {
            res.status(404);
            throw new Error('Order not found');
        }
        if (order.paymentStatus === 'Successful') {
            res.status(400);
            throw new Error('This order has already been paid for');
        }

        const email = order.user?.email || order.guestInfo?.email;
        if (!email) {
            res.status(400);
            throw new Error('No email found on this order for Paystack payment');
        }

        // Paystack requires a unique reference on every retry attempt
        const retryRef = `${order.orderId}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
        const paystackData = await initializePayment({
            email,
            amount: order.total,
            reference: retryRef,
            orderId: order.orderId,
            customerName: order.user?.name || order.guestInfo?.name || '',
            phone: order.user?.phone || order.guestInfo?.phone || '',
            items: order.items,
        });

        order.paystackReference = paystackData.reference || retryRef;
        order.paymentStatus = 'Pending';
        await order.save();

        res.json({
            authorization_url: paystackData.authorization_url,
            access_code: paystackData.access_code,
            reference: order.paystackReference,
            order,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all orders (Admin only)
// @route   GET /api/orders
// @access  Private/Admin
const getOrders = async (req, res, next) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 }).populate('user', 'name email');
        res.json(orders);
    } catch (error) {
        next(error);
    }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = async (req, res, next) => {
    try {
        const { status, paymentStatus } = req.body;
        const validStatuses = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
        const validPaymentStatuses = ['Pending', 'Successful', 'Failed'];

        if (status && !validStatuses.includes(status)) {
            res.status(400);
            throw new Error('Invalid status update');
        }

        if (paymentStatus && !validPaymentStatuses.includes(paymentStatus)) {
            res.status(400);
            throw new Error('Invalid payment status update');
        }

        const order = await Order.findById(req.params.id).populate('user', 'name email');

        if (!order) {
            res.status(404);
            throw new Error('Order not found');
        }

        const prevStatus = order.orderStatus;
        const prevPaymentStatus = order.paymentStatus;

        if (paymentStatus) {
            order.paymentStatus = paymentStatus;
            if (paymentStatus === 'Successful' && order.orderStatus === 'Pending' && !status) {
                order.orderStatus = 'Confirmed';
            }
        }

        if (status) {
            if (
                process.env.NODE_ENV === 'production' &&
                order.paymentStatus !== 'Successful' &&
                status !== 'Pending' &&
                status !== 'Cancelled'
            ) {
                res.status(400);
                throw new Error('Cannot process an order that has not been paid for');
            }
            order.orderStatus = status;
        }

        const updatedOrder = await order.save();

        // Notify customer by email if configured (fast with IPv4 SMTP)
        const statusChanged = updatedOrder.orderStatus !== prevStatus;
        const paymentConfirmed =
            updatedOrder.paymentStatus === 'Successful' && prevPaymentStatus !== 'Successful';
        let emailResult = { sent: false };
        const recipientEmail = updatedOrder.user?.email || updatedOrder.guestInfo?.email || null;

        if (statusChanged || paymentConfirmed) {
            emailResult = await sendOrderStatusEmail(updatedOrder, {
                statusChanged,
                paymentConfirmed,
            }).catch((err) => {
                console.error('Order status email error:', err.message);
                return { sent: false, reason: err.message };
            });
        }

        res.json({
            ...updatedOrder.toObject(),
            emailNotification: {
                sent: Boolean(emailResult?.sent),
                recipient: recipientEmail,
                reason: emailResult?.reason || null,
            },
        });
    } catch (error) {
        next(error);
    }
};

// Format safe public tracking view of an order (no private admin fields leaked)
const formatTrackedOrder = (order) => ({
    _id: order._id,
    orderId: order.orderId,
    customerName: order.user?.name || order.guestInfo?.name || 'Customer',
    items: order.items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    fulfilmentMethod: order.fulfilmentMethod,
    deliveryAddress: order.deliveryInfo?.address || null,
    paymentMethod: order.paymentMethod || 'card',
    transferAccountName: order.transferAccountName || null,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
});

// @desc    Track a single order by Order ID (Guest & Logged-in users)
// @route   GET /api/orders/track/:orderId
// @access  Public
const trackOrder = async (req, res, next) => {
    try {
        const rawId = (req.params.orderId || '').trim().replace(/^#/, '');
        if (!rawId) {
            res.status(400);
            throw new Error('Please enter an Order ID');
        }

        const order = await Order.findOne({
            orderId: { $regex: `^${rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
        }).populate('user', 'name');

        if (!order) {
            res.status(404);
            throw new Error(`No order found with ID "${rawId}"`);
        }

        res.json(formatTrackedOrder(order));
    } catch (error) {
        next(error);
    }
};

// @desc    Find recent orders by phone number (for Guest users who forgot their Order ID)
// @route   GET /api/orders/track-phone/:phone
// @access  Public
const trackOrdersByPhone = async (req, res, next) => {
    try {
        const digits = (req.params.phone || '').replace(/\D/g, '');
        if (digits.length < 7) {
            res.status(400);
            throw new Error('Please enter a valid phone number');
        }

        // Match last 10 digits so +2348012345678 and 08012345678 both match
        const tail = digits.slice(-10);
        const orders = await Order.find({
            'guestInfo.phone': { $regex: tail },
        })
            .sort({ createdAt: -1 })
            .limit(10)
            .populate('user', 'name');

        res.json(orders.map(formatTrackedOrder));
    } catch (error) {
        next(error);
    }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/my-orders
// @access  Private
const getUserOrders = async (req, res, next) => {
    try {
        if (!req.user) {
            res.status(401);
            throw new Error('Not authorized to view these orders');
        }
        const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        next(error);
    }
};

// @desc    Get live aggregated customers list (registered users + guest orderers)
// @route   GET /api/orders/customers
// @access  Private/Admin
const getAdminCustomers = async (req, res, next) => {
    try {
        const [users, orders] = await Promise.all([
            User.find({ role: 'customer' }).select('-password').lean(),
            Order.find().sort({ createdAt: -1 }).populate('user', 'name email phone createdAt').lean(),
        ]);

        const customerMap = new Map();

        // Seed registered users first
        users.forEach((u) => {
            const key = u._id.toString();
            customerMap.set(key, {
                id: key,
                name: u.name || 'Customer',
                email: u.email || '',
                phone: u.phone || '',
                type: 'Registered',
                orders: 0,
                spent: 0,
                joined: u.createdAt,
                lastOrderDate: null,
            });
        });

        // Aggregate orders (matching registered users or creating guest entries)
        orders.forEach((order) => {
            const isRegistered = Boolean(order.user?._id);
            const email = (order.user?.email || order.guestInfo?.email || '').trim().toLowerCase();
            const phone = (order.user?.phone || order.guestInfo?.phone || '').trim();
            const name = (order.user?.name || order.guestInfo?.name || 'Guest Customer').trim();

            const key = isRegistered
                ? order.user._id.toString()
                : email
                ? `guest-email:${email}`
                : phone
                ? `guest-phone:${phone}`
                : `guest-order:${order._id}`;

            if (!customerMap.has(key)) {
                customerMap.set(key, {
                    id: key,
                    name,
                    email: order.user?.email || order.guestInfo?.email || '',
                    phone,
                    type: isRegistered ? 'Registered' : 'Guest',
                    orders: 0,
                    spent: 0,
                    joined: order.createdAt,
                    lastOrderDate: order.createdAt,
                });
            }

            const entry = customerMap.get(key);
            entry.orders += 1;
            if (order.orderStatus !== 'Cancelled') {
                entry.spent += order.total || 0;
            }
            if (!entry.name || entry.name === 'Guest Customer') entry.name = name;
            if (!entry.email && (order.guestInfo?.email || order.user?.email)) {
                entry.email = order.guestInfo?.email || order.user?.email;
            }
            if (!entry.phone && phone) entry.phone = phone;
            if (new Date(order.createdAt) < new Date(entry.joined)) {
                entry.joined = order.createdAt;
            }
            if (!entry.lastOrderDate || new Date(order.createdAt) > new Date(entry.lastOrderDate)) {
                entry.lastOrderDate = order.createdAt;
            }
        });

        const customers = Array.from(customerMap.values()).sort(
            (a, b) => b.spent - a.spent || b.orders - a.orders
        );

        res.json(customers);
    } catch (error) {
        next(error);
    }
};

// @desc    Send a direct email message to a customer (Admin only)
// @route   POST /api/orders/customers/email
// @access  Private/Admin
const sendCustomerEmail = async (req, res, next) => {
    try {
        const { email, name, subject, message } = req.body;
        if (!email || !subject || !message) {
            res.status(400);
            throw new Error('Email, subject, and message are required');
        }

        if (!isEmailConfigured()) {
            res.status(503);
            throw new Error('Email service is not configured yet. Please add EMAIL_USER and EMAIL_PASS to server/.env.');
        }

        const result = await sendDirectCustomerMessage({
            email,
            customerName: name || 'Valued Customer',
            subject,
            body: message,
        });

        if (!result.sent) {
            res.status(500);
            throw new Error(`Failed to send email: ${result.reason || 'Check your SMTP settings.'}`);
        }

        res.json({ message: 'Email sent successfully' });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createOrder,
    getPaymentConfig,
    verifyOrderPayment,
    retryOrderPayment,
    trackOrder,
    trackOrdersByPhone,
    getOrders,
    updateOrderStatus,
    getUserOrders,
    getAdminCustomers,
    sendCustomerEmail,
};
