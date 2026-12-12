const mongoose = require('mongoose');

const restaurantSettingsSchema = new mongoose.Schema({
    isOpen: { type: Boolean, default: true },
    isAcceptingOrders: { type: Boolean, default: true },
    bankDetails: {
        bankName: { type: String, default: 'Guaranty Trust Bank (GTB)' },
        accountName: { type: String, default: 'Bosal Stores & Kitchen' },
        accountNumber: { type: String, default: '0123456789' }
    }
}, { timestamps: true });

module.exports = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
