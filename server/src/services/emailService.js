const nodemailer = require('nodemailer');

const isEmailConfigured = () =>
    Boolean(
        process.env.EMAIL_USER &&
        process.env.EMAIL_PASS &&
        !process.env.EMAIL_USER.includes('your_email') &&
        !process.env.EMAIL_PASS.includes('your_email')
    );

const getTransporter = () =>
    nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: Number(process.env.EMAIL_PORT) || 587,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });

const sendEmail = async (options) => {
    if (!isEmailConfigured()) {
        return false;
    }

    try {
        const transporter = getTransporter();
        const mailOptions = {
            from: process.env.EMAIL_FROM || 'Bosal Stores & Kitchen <noreply@bosal.com>',
            to: options.email,
            subject: options.subject,
            html: options.message,
        };
        await transporter.sendMail(mailOptions);
        console.log('Email sent to: ' + options.email);
        return true;
    } catch (error) {
        console.error('Email sending failed:', error.message);
        return false;
    }
};

const sendOrderStatusEmail = async (order, { statusChanged = false, paymentConfirmed = false } = {}) => {
    const recipientEmail = order.user?.email || order.guestInfo?.email;
    if (!recipientEmail || !isEmailConfigured()) {
        return false;
    }

    const customerName = order.user?.name || order.guestInfo?.name || 'Valued Customer';
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const trackUrl = `${clientUrl}/track-order/${encodeURIComponent(order.orderId)}`;

    const subject = paymentConfirmed
        ? `Payment Confirmed for Order ${order.orderId} — Bosal`
        : `Order ${order.orderId} is now ${order.orderStatus} — Bosal`;

    const headline = paymentConfirmed
        ? `We've confirmed your payment for order ${order.orderId}!`
        : `Your order ${order.orderId} status has been updated to: ${order.orderStatus}`;

    const message = `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1b3a2d;">
            <h2 style="margin-bottom: 8px;">Bosal Stores &amp; Kitchen</h2>
            <p>Hi ${customerName},</p>
            <p style="font-size: 16px;"><strong>${headline}</strong></p>
            <div style="background: #f6f3eb; border-radius: 12px; padding: 16px; margin: 20px 0;">
                <p style="margin: 4px 0;"><strong>Order ID:</strong> ${order.orderId}</p>
                <p style="margin: 4px 0;"><strong>Order Status:</strong> ${order.orderStatus}</p>
                <p style="margin: 4px 0;"><strong>Payment Status:</strong> ${order.paymentStatus}</p>
                <p style="margin: 4px 0;"><strong>Total:</strong> ₦${(order.total || 0).toLocaleString()}</p>
            </div>
            <p>
                <a href="${trackUrl}" style="display: inline-block; background: #1b3a2d; color: #f6f3eb; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
                    Track Your Order Live
                </a>
            </p>
            <p style="font-size: 12px; color: #666; margin-top: 24px;">Thank you for ordering from Bosal!</p>
        </div>
    `;

    return sendEmail({ email: recipientEmail, subject, message });
};

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendOrderStatusEmail = sendOrderStatusEmail;
module.exports.isEmailConfigured = isEmailConfigured;
