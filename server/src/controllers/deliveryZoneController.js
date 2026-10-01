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


const createDeliveryZone = async (req, res, next) => {
    try {
        const zone = await DeliveryZone.create(req.body);
        res.status(201).json(zone);
    } catch (error) { next(error); }
};

const updateDeliveryZone = async (req, res, next) => {
    try {
        const zone = await DeliveryZone.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!zone) { res.status(404); throw new Error('Zone not found'); }
        res.json(zone);
    } catch (error) { next(error); }
};
module.exports = { getDeliveryZones, createDeliveryZone, updateDeliveryZone };

