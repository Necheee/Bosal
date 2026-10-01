const DeliveryZone = require('../models/DeliveryZone');

// @desc    Get all active delivery zones
// @route   GET /api/delivery-zones
// @access  Public
const getDeliveryZones = async (req, res, next) => {
    try {
        const zones = await DeliveryZone.find({ isActive: true });
        res.json(zones);
    } catch (error) {
        next(error);
    }
};

module.exports = { getDeliveryZones };
