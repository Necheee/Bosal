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


// --- ADMIN CATEGORY METHODS ---
const createCategory = async (req, res, next) => {
    try {
        const category = await Category.create(req.body);
        res.status(201).json(category);
    } catch (error) { next(error); }
};

const updateCategory = async (req, res, next) => {
    try {
        const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!category) { res.status(404); throw new Error('Category not found'); }
        res.json(category);
    } catch (error) { next(error); }
};

// --- ADMIN MENU ITEM METHODS ---
const createMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.create(req.body);
        res.status(201).json(item);
    } catch (error) { next(error); }
};

const updateMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!item) { res.status(404); throw new Error('Menu item not found'); }
        res.json(item);
    } catch (error) { next(error); }
};

const deleteMenuItem = async (req, res, next) => {
    try {
        // Soft delete: just mark as unavailable
        const item = await MenuItem.findByIdAndUpdate(req.params.id, { isAvailable: false }, { new: true });
        if (!item) { res.status(404); throw new Error('Menu item not found'); }
        res.json({ message: 'Menu item marked as unavailable (soft delete)' });
    } catch (error) { next(error); }
};
module.exports = { getMenuItems, getCategories, getFeaturedDishes, createCategory, updateCategory, createMenuItem, updateMenuItem, deleteMenuItem };

