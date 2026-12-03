import { createOtpDetails } from "../utils/createOtpDetails.js";
import { OTP_RESEND_COOLDOWN_SECONDS } from "../utils/otpConfig.js";

export const regenarateStartOtp = (session) => {
    const now = new Date();
    if(session.otp.startOtpLastSentAt && (now.getTime() - session.otp.startOtpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_SECONDS * 1000)) {
        throw new Error(`You can request a new OTP after ${OTP_RESEND_COOLDOWN_SECONDS - Math.floor((now.getTime() - session.otp.startOtpLastSentAt.getTime()) / 1000)} seconds`);
    }

    const otp = createOtpDetails();
    session.otp.startOtp = otp.otp;
    session.otp.startOtpExpiresAt = otp.expiresAt;
    session.otp.startOtpLastSentAt = otp.sentAt;
    return otp.otp;
};

export const regenarateEndOtp = (session) => {
    const now = new Date();
    if(session.otp.endOtpLastSentAt && (now.getTime() - session.otp.endOtpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_SECONDS * 1000)) {
        throw new Error(`You can request a new OTP after ${OTP_RESEND_COOLDOWN_SECONDS - Math.floor((now.getTime() - session.otp.endOtpLastSentAt.getTime()) / 1000)} seconds`);
    }
    const otp = createOtpDetails();
    session.otp.endOtp = otp.otp;
    session.otp.endOtpExpiresAt = otp.expiresAt;
    session.otp.endOtpLastSentAt = otp.sentAt;
    return otp.otp;
}