const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');

// Lightweight in-memory cache so public menu requests return in <2ms
const CACHE_TTL_MS = 60 * 1000;
const cache = {
    menu: { data: null, expiresAt: 0 },
    categories: { data: null, expiresAt: 0 },
    featured: { data: null, expiresAt: 0 },
};

const invalidateMenuCache = () => {
    cache.menu = { data: null, expiresAt: 0 };
    cache.categories = { data: null, expiresAt: 0 };
    cache.featured = { data: null, expiresAt: 0 };
};

// @desc    Get all available (non-archived) menu items (public)
// @route   GET /api/menu
// @access  Public
const getMenuItems = async (req, res, next) => {
    try {
        if (cache.menu.data && Date.now() < cache.menu.expiresAt) {
            return res.json(cache.menu.data);
        }
        const items = await MenuItem.find({ isAvailable: true })
            .populate('category', 'name')
            .sort({ createdAt: -1 })
            .lean();
        cache.menu = { data: items, expiresAt: Date.now() + CACHE_TTL_MS };
        res.json(items);
    } catch (error) {
        next(error);
    }
};

// @desc    Get ALL menu items including archived ones (Admin only)
// @route   GET /api/menu/admin
// @access  Private/Admin
const getAllAdminMenuItems = async (req, res, next) => {
    try {
        const items = await MenuItem.find()
            .populate('category', 'name')
            .sort({ createdAt: -1 })
            .lean();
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
        if (cache.categories.data && Date.now() < cache.categories.expiresAt) {
            return res.json(cache.categories.data);
        }
        const categories = await Category.find({ isActive: true }).lean();
        cache.categories = { data: categories, expiresAt: Date.now() + CACHE_TTL_MS };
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
        if (cache.featured.data && Date.now() < cache.featured.expiresAt) {
            return res.json(cache.featured.data);
        }
        const items = await MenuItem.find({ isAvailable: true, isFeatured: true })
            .populate('category', 'name')
            .lean();
        cache.featured = { data: items, expiresAt: Date.now() + CACHE_TTL_MS };
        res.json(items);
    } catch (error) {
        next(error);
    }
};

// --- ADMIN CATEGORY METHODS ---
const createCategory = async (req, res, next) => {
    try {
        const category = await Category.create(req.body);
        invalidateMenuCache();
        res.status(201).json(category);
    } catch (error) {
        next(error);
    }
};

const updateCategory = async (req, res, next) => {
    try {
        const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!category) {
            res.status(404);
            throw new Error('Category not found');
        }
        invalidateMenuCache();
        res.json(category);
    } catch (error) {
        next(error);
    }
};

// --- ADMIN MENU ITEM METHODS ---
const createMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.create(req.body);
        invalidateMenuCache();
        res.status(201).json(item);
    } catch (error) {
        next(error);
    }
};

const updateMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate('category', 'name');
        if (!item) {
            res.status(404);
            throw new Error('Menu item not found');
        }
        invalidateMenuCache();
        res.json(item);
    } catch (error) {
        next(error);
    }
};

// @desc    Archive or restore a menu item (toggles isAvailable)
// @route   PATCH /api/menu/:id/archive
// @access  Private/Admin
const toggleArchiveMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.findById(req.params.id);
        if (!item) {
            res.status(404);
            throw new Error('Menu item not found');
        }
        const nextState =
            typeof req.body?.isAvailable === 'boolean' ? req.body.isAvailable : !item.isAvailable;
        item.isAvailable = nextState;
        await item.save();
        invalidateMenuCache();
        const populated = await MenuItem.findById(item._id).populate('category', 'name').lean();
        res.json({
            message: nextState ? 'Menu item restored to active menu' : 'Menu item archived',
            item: populated,
        });
    } catch (error) {
        next(error);
    }
};

const deleteMenuItem = async (req, res, next) => {
    try {
        const item = await MenuItem.findByIdAndDelete(req.params.id);
        if (!item) {
            res.status(404);
            throw new Error('Menu item not found');
        }
        invalidateMenuCache();
        res.json({ message: 'Menu item permanently deleted' });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMenuItems,
    getAllAdminMenuItems,
    getCategories,
    getFeaturedDishes,
    createCategory,
    updateCategory,
    createMenuItem,
    updateMenuItem,
    toggleArchiveMenuItem,
    deleteMenuItem,
};
