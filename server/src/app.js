const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { errorHandler, notFound } = require('./middlewares/errorHandler');

const app = express();

// Middlewares
app.use(helmet({
    crossOriginResourcePolicy: false // Allow images to be loaded by frontend
}));
const rateLimit = require('express-rate-limit');

// Security Hardening: Rate Limiting (generous in local dev so admin/tracking never gets throttled)
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 300 : 3000,
    message: { message: 'Too many requests from this IP, please try again shortly.' }
});
app.use('/api', apiLimiter);

const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 20 : 200,
    message: { message: 'Too many login attempts from this IP, please try again later.' }
});
app.use('/api/auth', authLimiter);

app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json({
    verify: (req, res, buf) => {
        // Preserve raw body buffer for cryptographic Paystack webhook verification
        req.rawBody = buf;
    }
}));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Static uploads serving
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const deliveryZoneRoutes = require('./routes/deliveryZoneRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');
const orderRoutes = require('./routes/orderRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const uploadRoutes = require('./routes/uploadRoutes');

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/delivery-zones', deliveryZoneRoutes);
app.use('/api/restaurant', restaurantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'success', message: 'API is running' });
});

// Error Handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
