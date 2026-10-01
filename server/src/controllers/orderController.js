const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const DeliveryZone = require('../models/DeliveryZone');
const RestaurantSettings = require('../models/RestaurantSettings');

// Helper to generate order ID
const generateOrderId = () => {
    return 'ORD-' + Math.random().toString(36).substring(2, 9).toUpperCase();
};

// @desc    Create new order (Checkout)
// @route   POST /api/orders/checkout
// @access  Public (Optional auth for registered users)
const createOrder = async (req, res, next) => {
    try {
        const { items, fulfilmentMethod, deliveryInfo, guestInfo } = req.body;

        // 1. Check if restaurant is accepting orders
        const settings = await RestaurantSettings.findOne();
        if (settings && !settings.isAcceptingOrders) {
            res.status(400);
            throw new Error('Restaurant is currently not accepting orders');
        }

        if (!items || items.length === 0) {
            res.status(400);
            throw new Error('No order items');
        }

        // 2. Validate items and calculate real subtotal from database
        let subtotal = 0;
        const processedItems = [];

        for (const item of items) {
            const dbItem = await MenuItem.findById(item.menuItem);
            
            if (!dbItem) {
                res.status(404);
                throw new Error(Menu item not found:  + item.menuItem);
            }
            if (!dbItem.isAvailable) {
                res.status(400);
                throw new Error(Item is currently unavailable:  + dbItem.name);
            }

            subtotal += dbItem.price * item.quantity;
            processedItems.push({
                menuItem: dbItem._id,
                name: dbItem.name,
                quantity: item.quantity,
                priceAtPurchase: dbItem.price // Lock in the price!
            });
        }

        // 3. Calculate delivery fee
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

        // 4. Calculate total
        const total = subtotal + deliveryFee;

        // 5. Create the order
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

        // If user is logged in, attach user. Otherwise attach guest info.
        if (req.user) {
            orderData.user = req.user._id;
        } else {
            if (!guestInfo || !guestInfo.name || !guestInfo.phone) {
                res.status(400);
                throw new Error('Guest info (name and phone) is required for guest checkout');
            }
            orderData.guestInfo = guestInfo;
        }

        const createdOrder = await Order.create(orderData);
        res.status(201).json(createdOrder);

    } catch (error) {
        next(error);
    }
};

module.exports = { createOrder };
