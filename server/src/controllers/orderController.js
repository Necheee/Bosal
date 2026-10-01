const { initializePayment } = require('../services/paystackService');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const DeliveryZone = require('../models/DeliveryZone');
const RestaurantSettings = require('../models/RestaurantSettings');

const generateOrderId = () => {
    return 'ORD-' + Math.random().toString(36).substring(2, 9).toUpperCase();
};

const createOrder = async (req, res, next) => {
    try {
        const { items, fulfilmentMethod, deliveryInfo, guestInfo } = req.body;

        const settings = await RestaurantSettings.findOne();
        if (settings && !settings.isAcceptingOrders) {
            res.status(400);
            throw new Error('Restaurant is currently not accepting orders');
        }

        if (!items || items.length === 0) {
            res.status(400);
            throw new Error('No order items');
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
                priceAtPurchase: dbItem.price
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
            paymentStatus: 'Pending',
            orderStatus: 'Pending'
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

        const createdOrder = await Order.create(orderData);
        const paymentEmail = req.user ? req.user.email : guestInfo.email;

        if (!paymentEmail) {
            res.status(400);
            throw new Error('Email is required for payment processing');
        }

        const paystackData = await initializePayment(paymentEmail, total, orderId);
        res.status(201).json({
            order: createdOrder,
            authorization_url: paystackData.authorization_url
        });

    } catch (error) {
        next(error);
    }
};

module.exports = { createOrder };

