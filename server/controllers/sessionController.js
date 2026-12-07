import {
  cancelSessionService,
  cancelMyBookingService,
  createSessionService,
  extendSessionService,
  getAllSessionsService,
  getMySessionsService,
  getSessionByIdService,
  regenerateOtpService,
  updatePaymentService,
  updateMyBookingTimeService,
  verifyEndOtpService,
  verifyStartOtpService,
  markSessionNoShowService,
} from "../services/sessionService.js";

export const createSession = async (req, res) => {
  try {
    const session = await createSessionService(req.body, req.user._id);
    res.status(201).json({
      message: "Session created successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const updatePayment = async (req, res) => {
  try {
    const session = await updatePaymentService(
      req.params.sessionId,
      req.body,
      req.user._id,
    );
    res.status(200).json({
      message: "Payment updated successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const verifyStartOtp = async (req, res) => {
  try {
    const { startOtp } = req.body;
    const session = await verifyStartOtpService(
      req.params.sessionId,
      startOtp,
      req.user._id,
    );
    res.status(200).json({
      message: "OTP verified successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const extendSession = async (req, res) => {
  try {
    const { additionalDuration } = req.body;
    const session = await extendSessionService(
      req.params.sessionId,
      additionalDuration,
      req.user._id,
    );
    res.status(200).json({
      message: "Session extended successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const verifyEndOtp = async (req, res) => {
  try {
    const { endOtp } = req.body;
    const session = await verifyEndOtpService(
      req.params.sessionId,
      endOtp,
      req.user._id,
    );
    res.status(200).json({
      message: "Session completed successfully",
      data: session,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
      ...(error.pendingFoodOrders && {
        pendingFoodOrders: error.pendingFoodOrders,
      }),
    });
  }
};

export const cancelSession = async (req, res) => {
  try {
    const session = await cancelSessionService(
      req.params.sessionId,
      req.user._id,
      req.body.cancellationReason,
    );

    res.status(200).json({
      message: "Session cancelled successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const markSessionNoShow = async (req, res) => {
  try {
    const session = await markSessionNoShowService(req.params.sessionId);

    res.status(200).json({
      message: "Session marked as No Show successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const cancelMyBooking = async (req, res) => {
  try {
    const session = await cancelMyBookingService(
      req.params.sessionId,
      req.user._id,
    );

    res.status(200).json({
      message: "Booking cancelled successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const updateMyBookingTime = async (req, res) => {
  try {
    const { scheduledDate } = req.body;

    const session = await updateMyBookingTimeService(
      req.params.sessionId,
      scheduledDate,
      req.user._id,
    );

    res.status(200).json({
      message: "Booking time updated successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getMySessions = async (req, res) => {
  try {
    // console.log("getMySessions called");
    // console.log(req.user._id);
    const sessions = await getMySessionsService(req.user._id);
    res.status(200).json({
      message: "Sessions fetched successfully",
      data: sessions,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getAllSessions = async (req, res) => {
  try {
    const sessions = await getAllSessionsService();
    res.status(200).json({
      message: "Sessions fetched successfully",
      data: sessions,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getSessionById = async (req, res) => {
  try {
    const session = await getSessionByIdService(
      req.params.sessionId,
      req.user._id,
      req.user.role,
    );
    res.status(200).json({
      message: "Session fetched successfully",
      data: session,
    });
  } catch (error) {
    const statusCode = error.message === "Session not found" ? 404 : 400;

    res.status(statusCode).json({ message: error.message });
  }
};

export const regenerateOtp = async (req, res) => {
  try {
    const { otpType } = req.body;
    const session = await regenerateOtpService(req.params.sessionId, otpType);
    res.status(200).json({
      message: "OTP regenerated successfully",
      data: session,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
