import generateOTP from "./generateOTP.js";
import { OTP_EXPIRY_MINUTES } from "./otpConfig.js";

export const createOtpDetails = () => {
    const now = new Date();
    return {
        otp: generateOTP(),
        expiresAt: new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60000), // OTP_EXPIRY_MINUTES is in minutes, convert to milliseconds
        sentAt: now,
    }
}