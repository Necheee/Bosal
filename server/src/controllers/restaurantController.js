const RestaurantSettings = require('../models/RestaurantSettings');

const DEFAULT_BANK = {
    bankName: 'Guaranty Trust Bank (GTB)',
    accountName: 'Bosal Stores & Kitchen',
    accountNumber: '0123456789',
};

const ensureBankDefaults = (settings) => {
    if (!settings.bankDetails || !settings.bankDetails.accountNumber) {
        settings.bankDetails = {
            bankName: settings.bankDetails?.bankName || DEFAULT_BANK.bankName,
            accountName: settings.bankDetails?.accountName || DEFAULT_BANK.accountName,
            accountNumber: settings.bankDetails?.accountNumber || DEFAULT_BANK.accountNumber,
        };
    }
    return settings;
};

// @desc    Get current restaurant ordering status & bank transfer details
// @route   GET /api/restaurant/status
// @access  Public
const getRestaurantStatus = async (req, res, next) => {
    try {
        let settings = await RestaurantSettings.findOne();
        if (!settings) {
            settings = await RestaurantSettings.create({ bankDetails: DEFAULT_BANK });
        } else {
            ensureBankDefaults(settings);
        }
        res.json(settings);
    } catch (error) {
        next(error);
    }
};

// @desc    Update restaurant ordering status & bank transfer details
// @route   PUT /api/restaurant/status
// @access  Private/Admin
const updateRestaurantStatus = async (req, res, next) => {
    try {
        const { isOpen, isAcceptingOrders, bankDetails } = req.body;
        let settings = await RestaurantSettings.findOne();
        if (!settings) {
            settings = await RestaurantSettings.create({ bankDetails: DEFAULT_BANK });
        }

        if (isOpen !== undefined) settings.isOpen = Boolean(isOpen);
        if (isAcceptingOrders !== undefined) settings.isAcceptingOrders = Boolean(isAcceptingOrders);

        if (bankDetails && typeof bankDetails === 'object') {
            ensureBankDefaults(settings);
            if (typeof bankDetails.bankName === 'string' && bankDetails.bankName.trim()) {
                settings.bankDetails.bankName = bankDetails.bankName.trim();
            }
            if (typeof bankDetails.accountName === 'string' && bankDetails.accountName.trim()) {
                settings.bankDetails.accountName = bankDetails.accountName.trim();
            }
            if (typeof bankDetails.accountNumber === 'string' && bankDetails.accountNumber.trim()) {
                settings.bankDetails.accountNumber = bankDetails.accountNumber.trim();
            }
        }

        await settings.save();
        res.json(settings);
    } catch (error) {
        next(error);
    }
};

module.exports = { getRestaurantStatus, updateRestaurantStatus };
