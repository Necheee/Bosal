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

module.exports = { getRestaurantStatus };
