const nodemailer = require('nodemailer');

const isEmailConfigured = () => {
    const user = (process.env.EMAIL_USER || '').trim();
    const pass = (process.env.EMAIL_PASS || '').trim();
    return Boolean(
        user &&
        pass &&
        !user.includes('your_email') &&
        !pass.includes('your_email')
    );
};

let cachedTransporter = null;
let cachedAuthSignature = '';

const getTransporter = () => {
    const host = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
    const port = Number(process.env.EMAIL_PORT) || 587;
    const user = (process.env.EMAIL_USER || '').trim();
    const pass = (process.env.EMAIL_PASS || '').trim();
    const sig = `${host}:${port}:${user}:${pass}`;

    if (cachedTransporter && cachedAuthSignature === sig) {
        return cachedTransporter;
    }

    cachedAuthSignature = sig;
    cachedTransporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465, // true for 465 (SSL), false for 587 (STARTTLS)
        pool: true, // Keep authenticated SMTP connection warm for fast subsequent sends
        maxConnections: 3,
        family: 4, // Force IPv4 to avoid Windows IPv6 SMTP timeout delays
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 25000,
        auth: { user, pass },
    });
    return cachedTransporter;
};

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const wrapBosalTemplate = ({ title, subtitle = '', bodyHtml }) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0; padding:0; background-color:#f6f3eb; font-family: Arial, Helvetica, sans-serif; color:#1b3a2d;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px; background:#ffffff; border-radius:20px; overflow:hidden; box-shadow:0 6px 24px rgba(27,58,45,0.08);">
          <tr>
            <td style="background:#1b3a2d; padding:26px 32px; text-align:left;">
              <div style="font-size:24px; font-weight:bold; color:#f6f3eb; letter-spacing:-0.5px;">Bosal <span style="font-size:12px; font-weight:normal; color:#2ecc71; text-transform:uppercase; letter-spacing:2px;">Stores / Kitchen</span></div>
              <div style="font-size:18px; font-weight:bold; color:#ffffff; margin-top:10px;">${title}</div>
              ${subtitle ? `<div style="font-size:13px; color:#d8e6df; margin-top:4px;">${subtitle}</div>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px; font-size:15px; line-height:1.65; color:#1b3a2d;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f9f7f2; padding:18px 32px; font-size:12px; color:#6b7c73; text-align:center; border-top:1px solid #ece7da;">
              Bosal Stores &amp; Kitchen • Thank you for dining with us.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const formatItemsTable = (items = []) => {
    if (!items.length) return '';
    const rows = items
        .map(
            (i) => `
        <tr>
          <td style="padding:8px 0; border-bottom:1px solid #ece7da; font-size:14px;">
            <strong>${i.quantity}x</strong> ${escapeHtml(i.name)}
          </td>
          <td align="right" style="padding:8px 0; border-bottom:1px solid #ece7da; font-size:14px; font-weight:bold;">
            ₦${((i.priceAtPurchase || 0) * (i.quantity || 1)).toLocaleString()}
          </td>
        </tr>`
        )
        .join('');

    return `<table width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0;">${rows}</table>`;
};

const sendEmail = async ({ email, subject, message, replyTo }) => {
    if (!isEmailConfigured()) {
        return { sent: false, reason: 'Email credentials not configured' };
    }

    try {
        const transporter = getTransporter();
        const fromAddress =
            process.env.EMAIL_FROM || `Bosal Stores & Kitchen <${process.env.EMAIL_USER.trim()}>`;

        await transporter.sendMail({
            from: fromAddress,
            to: email,
            replyTo: replyTo || process.env.ADMIN_EMAIL || process.env.EMAIL_USER.trim(),
            subject,
            html: message,
        });
        console.log('Email sent to:', email, '| Subject:', subject);
        return { sent: true };
    } catch (error) {
        console.error('Email sending failed:', error.message);
        return { sent: false, reason: error.message };
    }
};

const sendDirectCustomerMessage = async ({ email, customerName = 'Customer', subject, body }) => {
    const html = wrapBosalTemplate({
        title: escapeHtml(subject),
        subtitle: 'Message from Bosal Stores & Kitchen',
        bodyHtml: `
            <p style="margin-top:0;">Hi <strong>${escapeHtml(customerName)}</strong>,</p>
            <div style="background:#f6f3eb; border-radius:14px; padding:18px 20px; margin:16px 0; white-space:pre-line;">
                ${escapeHtml(body).replace(/\n/g, '<br/>')}
            </div>
            <p style="font-size:13px; color:#556b60; margin-bottom:0;">You can reply directly to this email if you have any questions.</p>
        `,
    });

    return sendEmail({ email, subject, message: html });
};

const STATUS_DESCRIPTIONS = {
    Pending: 'We have received your order and it is awaiting confirmation.',
    Confirmed: 'Your order has been confirmed and sent to our kitchen.',
    Preparing: 'Our chefs are currently preparing your meal fresh!',
    'Out for Delivery': 'Your order is on the way! Keep your phone nearby.',
    Delivered: 'Your order has been delivered. Enjoy your meal!',
    Cancelled: 'Your order has been cancelled. Contact us if you need any help.',
};

const sendOrderStatusEmail = async (order, { statusChanged = false, paymentConfirmed = false } = {}) => {
    const recipientEmail = order.user?.email || order.guestInfo?.email;
    if (!recipientEmail || !isEmailConfigured()) {
        return { sent: false, reason: 'No recipient email or SMTP not configured' };
    }

    const customerName = order.user?.name || order.guestInfo?.name || 'Valued Customer';
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const trackUrl = `${clientUrl}/track-order/${encodeURIComponent(order.orderId)}`;

    const subject = paymentConfirmed
        ? `Payment Confirmed & Receipt — Order ${order.orderId} (Bosal)`
        : `Order ${order.orderId} is now ${order.orderStatus} — Bosal`;

    const title = paymentConfirmed
        ? `Payment Confirmed!`
        : `Order Status: ${escapeHtml(order.orderStatus)}`;

    const intro = paymentConfirmed
        ? `We have received and confirmed your payment of <strong>₦${(order.total || 0).toLocaleString()}</strong> for order <strong>${escapeHtml(order.orderId)}</strong>.`
        : STATUS_DESCRIPTIONS[order.orderStatus] || `Your order status has been updated to <strong>${escapeHtml(order.orderStatus)}</strong>.`;

    const html = wrapBosalTemplate({
        title,
        subtitle: `Order ${escapeHtml(order.orderId)}`,
        bodyHtml: `
            <p style="margin-top:0;">Hi <strong>${escapeHtml(customerName)}</strong>,</p>
            <p>${intro}</p>

            <div style="background:#f6f3eb; border-radius:14px; padding:18px 20px; margin:20px 0;">
                <table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px; margin-bottom:8px;">
                    <tr>
                        <td style="padding:4px 0; color:#556b60;">Order ID</td>
                        <td align="right" style="padding:4px 0; font-family:monospace; font-weight:bold;">${escapeHtml(order.orderId)}</td>
                    </tr>
                    <tr>
                        <td style="padding:4px 0; color:#556b60;">Order Status</td>
                        <td align="right" style="padding:4px 0; font-weight:bold;">${escapeHtml(order.orderStatus)}</td>
                    </tr>
                    <tr>
                        <td style="padding:4px 0; color:#556b60;">Payment Status</td>
                        <td align="right" style="padding:4px 0; font-weight:bold; color:${order.paymentStatus === 'Successful' ? '#16a34a' : '#d97706'};">${escapeHtml(order.paymentStatus)}</td>
                    </tr>
                    ${
                        order.paystackReference
                            ? `<tr><td style="padding:4px 0; color:#556b60;">Payment Reference</td><td align="right" style="padding:4px 0; font-family:monospace; font-size:12px;">${escapeHtml(order.paystackReference)}</td></tr>`
                            : ''
                    }
                </table>

                ${formatItemsTable(order.items)}

                <table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px; margin-top:8px;">
                    <tr>
                        <td style="padding:3px 0; color:#556b60;">Subtotal</td>
                        <td align="right" style="padding:3px 0;">₦${(order.subtotal || 0).toLocaleString()}</td>
                    </tr>
                    ${
                        order.deliveryFee > 0
                            ? `<tr><td style="padding:3px 0; color:#556b60;">Delivery Fee</td><td align="right" style="padding:3px 0;">₦${order.deliveryFee.toLocaleString()}</td></tr>`
                            : ''
                    }
                    <tr>
                        <td style="padding:8px 0 0; font-weight:bold; font-size:16px;">Total</td>
                        <td align="right" style="padding:8px 0 0; font-weight:bold; font-size:16px; color:#16a34a;">₦${(order.total || 0).toLocaleString()}</td>
                    </tr>
                </table>
            </div>

            <p style="text-align:center; margin:24px 0 8px;">
                <a href="${trackUrl}" style="display:inline-block; background:#1b3a2d; color:#f6f3eb; padding:13px 28px; border-radius:999px; text-decoration:none; font-weight:bold; font-size:14px;">
                    Track Your Order Live
                </a>
            </p>
        `,
    });

    return sendEmail({ email: recipientEmail, subject, message: html });
};

const sendAdminOrderAlertEmail = async (order, { eventLabel = 'New Order Placed' } = {}) => {
    const adminEmail = (process.env.ADMIN_EMAIL || process.env.EMAIL_USER || '').trim();
    if (!adminEmail || !isEmailConfigured()) {
        return { sent: false, reason: 'Admin email not configured' };
    }

    const customerName = order.user?.name || order.guestInfo?.name || 'Guest Customer';
    const customerPhone = order.user?.phone || order.guestInfo?.phone || 'N/A';
    const customerEmail = order.user?.email || order.guestInfo?.email || 'N/A';
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const adminOrdersUrl = `${clientUrl}/admin/orders`;

    const html = wrapBosalTemplate({
        title: `${escapeHtml(eventLabel)} — ${escapeHtml(order.orderId)}`,
        subtitle: `Total: ₦${(order.total || 0).toLocaleString()} • Payment: ${escapeHtml(order.paymentStatus)}`,
        bodyHtml: `
            <div style="background:#f6f3eb; border-radius:14px; padding:16px 20px; margin-bottom:18px; font-size:14px;">
                <p style="margin:4px 0;"><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
                <p style="margin:4px 0;"><strong>Phone:</strong> ${escapeHtml(customerPhone)}</p>
                <p style="margin:4px 0;"><strong>Email:</strong> ${escapeHtml(customerEmail)}</p>
                <p style="margin:4px 0;"><strong>Method:</strong> ${order.fulfilmentMethod === 'delivery' ? 'Delivery' : 'Store Pickup'}</p>
                ${order.deliveryInfo?.address ? `<p style="margin:4px 0;"><strong>Address:</strong> ${escapeHtml(order.deliveryInfo.address)}</p>` : ''}
                <p style="margin:4px 0;"><strong>Payment Method:</strong> ${order.paymentMethod === 'transfer' ? 'Bank Transfer' : 'Paystack'}</p>
                ${order.transferAccountName ? `<p style="margin:4px 0;"><strong>Transfer Sender Name:</strong> ${escapeHtml(order.transferAccountName)}</p>` : ''}
            </div>

            ${formatItemsTable(order.items)}

            <p style="font-size:16px; font-weight:bold; text-align:right; margin-top:8px;">
                Total: <span style="color:#16a34a;">₦${(order.total || 0).toLocaleString()}</span>
            </p>

            <p style="text-align:center; margin:24px 0 8px;">
                <a href="${adminOrdersUrl}" style="display:inline-block; background:#1b3a2d; color:#f6f3eb; padding:13px 28px; border-radius:999px; text-decoration:none; font-weight:bold; font-size:14px;">
                    Open Admin Orders
                </a>
            </p>
        `,
    });

    return sendEmail({
        email: adminEmail,
        subject: `[Bosal] ${eventLabel}: ${order.orderId} (₦${(order.total || 0).toLocaleString()})`,
        message: html,
    });
};

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendDirectCustomerMessage = sendDirectCustomerMessage;
module.exports.sendOrderStatusEmail = sendOrderStatusEmail;
module.exports.sendAdminOrderAlertEmail = sendAdminOrderAlertEmail;
module.exports.isEmailConfigured = isEmailConfigured;
