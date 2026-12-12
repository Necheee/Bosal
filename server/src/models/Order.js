const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    priceAtPurchase: { type: Number, required: true }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    orderId: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Null if guest
    guestInfo: {
        name: { type: String },
        phone: { type: String },
        email: { type: String }
    },
    items: [orderItemSchema],
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    total: { type: Number, required: true },
    fulfilmentMethod: { type: String, enum: ['pickup', 'delivery'], required: true },
    deliveryInfo: {
        zone: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryZone' },
        address: { type: String },
        landmark: { type: String }
    },
    paymentMethod: {
        type: String,
        enum: ['card', 'transfer'],
        default: 'card'
    },
    transferAccountName: { type: String },
    paymentStatus: { 
        type: String, 
        enum: ['Pending', 'Successful', 'Failed', 'Cancelled', 'Expired'], 
        default: 'Pending' 
    },
    orderStatus: { 
        type: String, 
        enum: ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'], 
        default: 'Pending' 
    },
    paystackReference: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
