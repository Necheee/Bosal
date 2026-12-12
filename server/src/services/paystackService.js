const axios = require('axios');

const isPaystackConfigured = () => {
    const key = process.env.PAYSTACK_SECRET_KEY;
    return Boolean(key && key.startsWith('sk_') && !key.includes('xxxx'));
};

const getPaystackClient = () =>
    axios.create({
        baseURL: 'https://api.paystack.co',
        headers: {
            Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY,
            'Content-Type': 'application/json',
        },
    });

const initializePayment = async (email, amount, orderId) => {
    if (!isPaystackConfigured()) {
        throw new Error('Paystack is not configured. Please set PAYSTACK_SECRET_KEY in server/.env');
    }

    const clientBaseUrl = (
        process.env.CLIENT_URL ||
        process.env.FRONTEND_URL ||
        'http://localhost:5173'
    ).replace(/\/+$/, '');

    try {
        const paystackApi = getPaystackClient();
        const response = await paystackApi.post('/transaction/initialize', {
            email: email,
            amount: Math.round(amount * 100),
            reference: orderId,
            callback_url: `${clientBaseUrl}/payment-verification`,
        });
        return response.data.data;
    } catch (error) {
        const paystackMsg = error.response?.data?.message || error.message;
        console.error('Paystack init error:', error.response ? error.response.data : error.message);
        throw new Error(`Could not initialize payment with Paystack: ${paystackMsg}`);
    }
};

const verifyPayment = async (reference) => {
    if (!isPaystackConfigured()) {
        throw new Error('Paystack is not configured');
    }

    try {
        const paystackApi = getPaystackClient();
        const response = await paystackApi.get('/transaction/verify/' + encodeURIComponent(reference));
        return response.data.data;
    } catch (error) {
        const paystackMsg = error.response?.data?.message || error.message;
        console.error('Paystack verify error:', error.response ? error.response.data : error.message);
        throw new Error(`Could not verify payment with Paystack: ${paystackMsg}`);
    }
};

module.exports = { isPaystackConfigured, initializePayment, verifyPayment };
