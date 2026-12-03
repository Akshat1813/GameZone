
import cashfree from "../config/cashfree.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import { verifyCashfreePaymentService } from "../services/cashfreePaymentService.js";

export const handleCashfreeWebhook = async (req, res) => {
  try {
    // 1. Read Cashfree webhook signature headers.
    const signature = req.headers["x-webhook-signature"];
    const timestamp = req.headers["x-webhook-timestamp"];

    if (!signature || !timestamp) {
      return res.status(400).json({
        success: false,
        message: "Missing Cashfree webhook signature headers.",
      });
    }

    // 2. Ensure the original request body is available.
    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Original webhook request body is unavailable.",
      });
    }

    const rawBody = req.body.toString("utf8");

    // 3. Verify the signature.
    await cashfree.PGVerifyWebhookSignature(
      signature,
      rawBody,
      timestamp,
    );

    // 4. Parse the body only after signature verification.
    const event = JSON.parse(rawBody);

    // 5. Process successful payment events only.
    if (event.type !== "PAYMENT_SUCCESS_WEBHOOK") {
      return res.status(200).json({
        success: true,
        message: "Webhook received. No action required.",
      });
    }

    const orderId = event.data?.order?.order_id;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Cashfree order ID is missing from webhook.",
      });
    }

    // 6. Find the payment attempt associated with this order.
    const paymentAttempt = await PaymentAttempt.findOne({
      "cashfree.orderId": orderId,
    }).select("user");

    if (!paymentAttempt) {
      console.error(
        "Cashfree webhook received for an unknown order:",
        orderId,
      );

      return res.status(200).json({
        success: true,
        message: "Webhook received. No matching payment attempt found.",
      });
    }

    // 7. Verify the payment directly with Cashfree.
    const result = await verifyCashfreePaymentService(
      orderId,
      paymentAttempt.user,
    );

    console.log("Cashfree webhook processed:", {
      orderId,
      alreadyVerified: result.alreadyVerified,
      requiresReconciliation: result.requiresReconciliation,
    });

    return res.status(200).json({
      success: true,
      message: "Cashfree webhook processed successfully.",
    });
  } catch (error) {
    console.error(
      "Cashfree webhook processing error:",
      error.response?.data || error.message,
    );

    return res.status(500).json({
      success: false,
      message: "Unable to process Cashfree webhook.",
    });
  }
};
