const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.mailtrap.io',
    port: process.env.EMAIL_PORT || 2525,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendEmail = async (options) => {
    try {
        const mailOptions = {
            from: 'Bosal <noreply@bosal.com>',
            to: options.email,
            subject: options.subject,
            html: options.message
        };
        await transporter.sendMail(mailOptions);
        console.log('Email sent to: ' + options.email);
    } catch (error) {
        console.error('Email sending failed:', error);
    }
};

module.exports = sendEmail;
