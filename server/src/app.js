const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { errorHandler, notFound } = require('./middlewares/errorHandler');

const app = express();

// Middlewares
app.use(helmet());
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');

// Security Hardening: Sanitize data
app.use(mongoSanitize());
app.use(xss());

// Security Hardening: Rate Limiting
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP'
});
app.use('/api', apiLimiter);

const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts from this IP'
});
app.use('/api/auth', authLimiter);

app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

const authRoutes = require('./routes/authRoutes');

const menuRoutes = require('./routes/menuRoutes');
const deliveryZoneRoutes = require('./routes/deliveryZoneRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');

const orderRoutes = require('./routes/orderRoutes');

const webhookRoutes = require('./routes/webhookRoutes');

const uploadRoutes = require('./routes/uploadRoutes');

// Routes Placeholder
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'success', message: 'API is running' });
});

// Error Handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;







