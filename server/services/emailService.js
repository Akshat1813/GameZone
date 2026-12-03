import emailTransporter from "../config/email.js";

export const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await emailTransporter.sendMail({
      from: `"GameZone" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
      text,
    });

    console.log("Email sent successfully:", info.messageId);

    return info;
  } catch (error) {
    console.error("Email sending failed:", error.message);
    throw error;
  }
};