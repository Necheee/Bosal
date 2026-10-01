const RestaurantSettings = require('../models/RestaurantSettings');

// @desc    Get current restaurant ordering status
// @route   GET /api/restaurant/status
// @access  Public
const getRestaurantStatus = async (req, res, next) => {
    try {
        // Find the first settings document, create one if it doesn't exist
        let settings = await RestaurantSettings.findOne();
        if (!settings) {
            settings = await RestaurantSettings.create({});
        }
        res.json(settings);
    } catch (error) {
        next(error);
    }
};


const updateRestaurantStatus = async (req, res, next) => {
    try {
        const { isOpen, isAcceptingOrders } = req.body;
        let settings = await RestaurantSettings.findOne();
        if (!settings) { settings = await RestaurantSettings.create({}); }
        
        if (isOpen !== undefined) settings.isOpen = isOpen;
        if (isAcceptingOrders !== undefined) settings.isAcceptingOrders = isAcceptingOrders;
        
        await settings.save();
        res.json(settings);
    } catch (error) { next(error); }
};
module.exports = { getRestaurantStatus, updateRestaurantStatus };

