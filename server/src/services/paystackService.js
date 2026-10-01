const axios = require('axios');

const paystackApi = axios.create({
    baseURL: 'https://api.paystack.co',
    headers: {
        Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY,
        'Content-Type': 'application/json'
    }
});

const initializePayment = async (email, amount, orderId) => {
    try {
        const response = await paystackApi.post('/transaction/initialize', {
            email: email,
            amount: amount * 100,
            reference: orderId,
            callback_url: process.env.FRONTEND_URL + '/payment-verification'
        });
        return response.data.data;
    } catch (error) {
        console.error('Paystack int error:', error.response ? error.response.data : error.message);
        throw new Error('Could not initialize payment with Paystack');
    }
};

const verifyPayment = async (reference) => {
    try {
        const response = await paystackApi.get('/transaction/verify/' + reference);
        return response.data.data;
    } catch (error) {
        console.error('Paystack ver error:', error.response ? error.response.data : error.message);
        throw new Error('Could not verify payment with Paystack');
    }
};

module.exports = { initializePayment, verifyPayment };
