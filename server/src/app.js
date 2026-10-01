const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { errorHandler, notFound } = require('./middlewares/errorHandler');

const app = express();

// Middlewares
app.use(helmet());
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






