const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// @desc    Register a new customer
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res, next) => {
    try {
        const { name, phone, email, address, password } = req.body;

        const lookup = [];
        if (phone) lookup.push({ phone });
        if (email) lookup.push({ email: email.toLowerCase() });

        if (lookup.length > 0) {
            const userExists = await User.findOne({ $or: lookup });
            if (userExists) {
                res.status(400);
                throw new Error('User with this phone or email already exists');
            }
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await User.create({
            name,
            phone: phone || '',
            email: email ? email.toLowerCase() : undefined,
            address: address || '',
            password: hashedPassword,
            role: 'customer',
        });

        if (user) {
            res.status(201).json({
                _id: user.id,
                name: user.name,
                phone: user.phone,
                email: user.email,
                address: user.address || '',
                role: user.role,
                token: generateToken(user._id),
            });
        } else {
            res.status(400);
            throw new Error('Invalid user data');
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Authenticate user & get token (supports email or phone)
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
    try {
        const { email, phone, password } = req.body;
        const identifier = (email || phone || '').trim();

        const user = await User.findOne({
            $or: [{ email: identifier.toLowerCase() }, { phone: identifier }],
        });

        if (user && (await bcrypt.compare(password, user.password))) {
            res.json({
                _id: user.id,
                name: user.name,
                phone: user.phone,
                email: user.email,
                address: user.address || '',
                role: user.role,
                token: generateToken(user._id),
            });
        } else {
            res.status(401);
            throw new Error('Invalid credentials');
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
    try {
        res.status(200).json(req.user);
    } catch (error) {
        next(error);
    }
};

// @desc    Update logged-in user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateUserProfile = async (req, res, next) => {
    try {
        const userId = req.user?._id;
        if (!userId || userId === 'dev-admin-id') {
            res.status(401);
            throw new Error('Please sign in with an account to update your profile');
        }

        const user = await User.findById(userId);
        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        const { name, email, phone, address, password } = req.body;

        if (typeof name === 'string' && name.trim()) user.name = name.trim();
        if (typeof email === 'string' && email.trim()) user.email = email.trim().toLowerCase();
        if (typeof phone === 'string') user.phone = phone.trim();
        if (typeof address === 'string') user.address = address.trim();

        if (typeof password === 'string' && password.trim().length >= 6) {
            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(password.trim(), salt);
        }

        const updated = await user.save();
        res.json({
            _id: updated.id,
            name: updated.name,
            phone: updated.phone,
            email: updated.email,
            address: updated.address || '',
            role: updated.role,
            token: generateToken(updated._id),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { registerUser, loginUser, getMe, updateUserProfile };
