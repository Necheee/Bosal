const axios = require('axios');

const isPaystackConfigured = () => {
    const key = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    return Boolean(key && (key.startsWith('sk_test_') || key.startsWith('sk_live_')) && !key.includes('xxxx'));
};

const isPaystackTestMode = () => {
    const key = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    return key.startsWith('sk_test_');
};

const getPaystackClient = () =>
    axios.create({
        baseURL: 'https://api.paystack.co',
        timeout: 15000,
        headers: {
            Authorization: 'Bearer ' + (process.env.PAYSTACK_SECRET_KEY || '').trim(),
            'Content-Type': 'application/json',
        },
    });

const initializePayment = async ({ email, amount, reference, orderId, customerName = '', phone = '', items = [] }) => {
    if (!isPaystackConfigured()) {
        throw new Error('Paystack is not configured. Please set PAYSTACK_SECRET_KEY in server/.env');
    }

    const clientBaseUrl = (
        process.env.CLIENT_URL ||
        process.env.FRONTEND_URL ||
        'http://localhost:5173'
    ).replace(/\/+$/, '');

    const txRef = reference || orderId;
    const amountInKobo = Math.round(Number(amount) * 100);

    try {
        const paystackApi = getPaystackClient();
        const response = await paystackApi.post('/transaction/initialize', {
            email,
            amount: amountInKobo,
            currency: 'NGN',
            reference: txRef,
            callback_url: `${clientBaseUrl}/payment-verification`,
            channels: ['card', 'bank', 'ussd', 'bank_transfer', 'mobile_money'],
            metadata: {
                orderId,
                customerName,
                phone,
                itemCount: items.reduce((sum, i) => sum + (i.quantity || 1), 0),
                custom_fields: [
                    { display_name: 'Order ID', variable_name: 'order_id', value: orderId },
                    ...(customerName
                        ? [{ display_name: 'Customer', variable_name: 'customer_name', value: customerName }]
                        : []),
                    ...(phone
                        ? [{ display_name: 'Phone', variable_name: 'phone', value: phone }]
                        : []),
                ],
            },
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

module.exports = {
    isPaystackConfigured,
    isPaystackTestMode,
    initializePayment,
    verifyPayment,
};
