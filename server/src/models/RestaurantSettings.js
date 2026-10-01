const mongoose = require('mongoose');

const restaurantSettingsSchema = new mongoose.Schema({
    isOpen: { type: Boolean, default: true },
    isAcceptingOrders: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
