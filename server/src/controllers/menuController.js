const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');

// @desc    Get all available menu items (public)
// @route   GET /api/menu
// @access  Public
const getMenuItems = async (req, res, next) => {
    try {
        const items = await MenuItem.find({ isAvailable: true }).populate('category', 'name');
        res.json(items);
    } catch (error) {
        next(error);
    }
};

// @desc    Get all active categories
// @route   GET /api/menu/categories
// @access  Public
const getCategories = async (req, res, next) => {
    try {
        const categories = await Category.find({ isActive: true });
        res.json(categories);
    } catch (error) {
        next(error);
    }
};

// @desc    Get featured dishes
// @route   GET /api/menu/featured
// @access  Public
const getFeaturedDishes = async (req, res, next) => {
    try {
        const items = await MenuItem.find({ isAvailable: true, isFeatured: true }).populate('category', 'name');
        res.json(items);
    } catch (error) {
        next(error);
    }
};

module.exports = { getMenuItems, getCategories, getFeaturedDishes };
