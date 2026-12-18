const RestaurantSettings = require('../models/RestaurantSettings');
const { isEmailConfigured, sendDirectCustomerMessage } = require('../services/emailService');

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
        res.json({
            ...settings.toObject(),
            emailConfigured: isEmailConfigured(),
        });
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
        res.json({
            ...settings.toObject(),
            emailConfigured: isEmailConfigured(),
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Send a test email to verify SMTP configuration (Admin only)
// @route   POST /api/restaurant/test-email
// @access  Private/Admin
const sendTestEmail = async (req, res, next) => {
    try {
        const targetEmail = (req.body?.email || process.env.ADMIN_EMAIL || process.env.EMAIL_USER || '').trim();
        if (!targetEmail) {
            res.status(400);
            throw new Error('Please enter an email address to send the test email to');
        }
        if (!isEmailConfigured()) {
            res.status(503);
            throw new Error('Email is not configured yet. Add EMAIL_USER and EMAIL_PASS to server/.env.');
        }

        const result = await sendDirectCustomerMessage({
            email: targetEmail,
            customerName: 'Bosal Admin',
            subject: 'Bosal Email Configuration Test',
            body: 'Your Bosal Stores & Kitchen email service is connected and working! Customers will now automatically receive payment receipts, order status updates, and admin messages.',
        });

        if (!result.sent) {
            res.status(500);
            throw new Error(`SMTP test failed: ${result.reason || 'Check EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASS'}`);
        }

        res.json({ message: `Test email sent successfully to ${targetEmail}` });
    } catch (error) {
        next(error);
    }
};

module.exports = { getRestaurantStatus, updateRestaurantStatus, sendTestEmail };
