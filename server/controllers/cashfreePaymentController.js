import {
  createCashfreeOrderService,
  verifyCashfreePaymentService,
  cancelCashfreePaymentService,
} from "../services/cashfreePaymentService.js";

export const createCashfreeOrder = async (req, res) => {
  try {
    const result = await createCashfreeOrderService(
      req.body,
      req.user._id,
    );

    res.status(200).json({
      success: true,
      message: "Cashfree payment order created successfully.",
      data: result,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const verifyCashfreePayment = async (req, res) => {
  try {
    const result = await verifyCashfreePaymentService(
      req.params.orderId,
      req.user._id,
    );

    res.status(200).json({
      success: true,
      message: result.message,
      alreadyVerified: result.alreadyVerified,
      requiresReconciliation: result.requiresReconciliation,
      data: result.session,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};


export const cancelCashfreePayment = async (req, res) => {
  try {
    const result = await cancelCashfreePaymentService(
      req.params.orderId,
      req.user._id,
    );

    res.status(200).json({
      success: true,
      message: result.message,
      cancelled: result.cancelled,
      status: result.status,
      data: result.session,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
