
import {
  createFoodCashfreeOrderService,
  verifyFoodCashfreePaymentService,
} from "../services/foodCashfreePaymentService.js";

const handleError = (res, error) => {
  console.error("Food Cashfree payment error:", error);

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "An unexpected payment error occurred.",
  });
};

export const createFoodCashfreeOrder = async (req, res) => {
  try {
    const result = await createFoodCashfreeOrderService(
      req.body,
      req.user._id,
    );

    res.status(200).json({
      success: true,
      message: "Food payment order created successfully.",
      data: result,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const verifyFoodCashfreePayment = async (req, res) => {
  try {
    const result = await verifyFoodCashfreePaymentService(
      req.params.orderId,
      req.user._id,
    );

    res.status(200).json({
      success: true,
      message: result.message,
      alreadyVerified: result.alreadyVerified,
      requiresReconciliation: result.requiresReconciliation,
      data: result.foodOrder,
    });
  } catch (error) {
    handleError(res, error);
  }
};
