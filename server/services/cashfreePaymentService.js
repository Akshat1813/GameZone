import PaymentAttempt from "../models/PaymentAttempt.js";
import { createPaymentAttemptService } from "./sessionService.js";
import cashfree from "../config/cashfree.js";
import Session from "../models/Session.js";
import { withTransaction } from "../utils/withTransaction.js";
import { createOtpDetails } from "../utils/createOtpDetails.js";
import Station from "../models/Station.js";
import { sendEmail } from "./emailService.js";

const getGameZonePaymentMethod = (paymentGroup) => {
  const group = paymentGroup?.toLowerCase();

  const paymentMethodMap = {
    upi: "UPI",
    credit_card: "Card",
    debit_card: "Card",
    prepaid_card: "Card",
    card: "Card",
    wallet: "Wallet",
    net_banking: "Net Banking",
    netbanking: "Net Banking",
  };

  return paymentMethodMap[group] || "Other";
};

const roundMoney = (amount) =>
  Math.round((Number(amount) + Number.EPSILON) * 100) / 100;

const getSafeSessionData = (session) => ({
  _id: session._id,
  sessionStatus: session.sessionStatus,
  payment: {
    status: session.payment.status,
    paidAmount: session.payment.paidAmount,
    pendingAmount: session.payment.pendingAmount,
    paymentGateway: session.payment.paymentGateway,
    receivedAt: session.payment.receivedAt,
  },
});

const recordAdditionalPayments = (
  paymentAttempt,
  payments,
  primaryPaymentId,
  now,
) => {
  const existingPaymentIds = new Set(
    (paymentAttempt.cashfree.additionalSuccessfulPayments || []).map(
      (payment) => payment.cfPaymentId,
    ),
  );

  let addedCount = 0;

  for (const payment of payments) {
    const paymentId = payment.cf_payment_id;

    if (paymentId === primaryPaymentId || existingPaymentIds.has(paymentId)) {
      continue;
    }

    const paymentAmount = Number(payment.payment_amount);

    if (
      !paymentId ||
      !Number.isFinite(paymentAmount) ||
      paymentAmount <= 0 ||
      !payment.payment_currency
    ) {
      throw new Error(
        "An additional successful payment contains incomplete details. Administrator review is required.",
      );
    }

    paymentAttempt.cashfree.additionalSuccessfulPayments.push({
      cfPaymentId: paymentId,
      paymentAmount: roundMoney(paymentAmount),
      paymentCurrency: payment.payment_currency,
      paymentStatus: payment.payment_status,
      recordedAt: now,
      refundStatus: "Not Initiated",
      refundConfirmedAt: null,
    });

    existingPaymentIds.add(paymentId);
    addedCount += 1;
  }

  if (addedCount > 0) {
    paymentAttempt.cashfree.reconciliationStatus = "Review Required";

    paymentAttempt.cashfree.reconciliationNote =
      "Multiple successful Cashfree payments were detected for this payment attempt. Additional charges require administrator review and reconciliation.";

    paymentAttempt.cashfree.reconciliationUpdatedAt = now;
  }

  return addedCount;
};

const terminateCashfreeOrder = async (orderId) => {
  const clientId = process.env.CASHFREE_CLIENT_ID;
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Cashfree API credentials are missing.");
  }

  // This URL matches the SANDBOX environment currently configured
  // in server/config/cashfree.js.
  const response = await fetch(
    `https://sandbox.cashfree.com/pg/orders/${encodeURIComponent(orderId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
        "x-api-version": "2025-01-01",
      },
      body: JSON.stringify({
        order_status: "TERMINATED",
      }),
    },
  );

  const responseData = await response.json();

  if (!response.ok) {
    throw new Error(
      responseData.message ||
        responseData.type ||
        "Unable to terminate Cashfree order.",
    );
  }

  return responseData;
};

export const createCashfreeOrderService = async (bookingData, userId) => {
  let paymentAttempt;
  let cashfreeOrderRequestStarted = false;

  try {
    // 1. Create a temporary booking reservation.
    // This validates the booking, checks slot availability,
    // calculates pricing, and reserves the slot for 15 minutes.
    paymentAttempt = await createPaymentAttemptService(bookingData, userId);

    const customer = paymentAttempt.user;

    // 2. Validate customer details required by Cashfree.
    if (!customer.phone || !/^\d{10}$/.test(customer.phone)) {
      throw new Error("A valid 10-digit phone number is required for payment.");
    }

    const customerName =
      customer.name.replace(/[^a-zA-Z ]/g, "").trim() || "GameZone Customer";

    // 3. Generate a unique Cashfree order ID.
    const orderId = `GZ_${paymentAttempt._id}_${Date.now()}`;

    // Save the order ID before contacting Cashfree.
    // This allows us to locate the attempt if the API response is lost.
    paymentAttempt.cashfree.orderId = orderId;
    await paymentAttempt.save();

    // 4. Use the amount calculated and stored by the backend.
    const amount = roundMoney(paymentAttempt.pricing.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Invalid payment amount.");
    }

    const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";

    const request = {
      order_id: orderId,
      order_amount: amount,
      order_currency: "INR",

      customer_details: {
        customer_id: customer._id.toString(),
        customer_name: customerName,
        customer_email: customer.email,
        customer_phone: customer.phone,
      },

      order_meta: {
        return_url: `${frontendUrl}/payment/return?order_id={order_id}`,
      },

      order_note: `GameZone booking ${paymentAttempt._id}`,
    };

    // 5. Create the Cashfree order.
    cashfreeOrderRequestStarted = true;
    const response = await cashfree.PGCreateOrder(request);
    const order = response.data;

    // 6. Save Cashfree references against the PaymentAttempt.
    paymentAttempt.cashfree.orderId = order.order_id;
    paymentAttempt.cashfree.paymentSessionId = order.payment_session_id;
    paymentAttempt.cashfree.orderAmount = order.order_amount;
    paymentAttempt.cashfree.orderStatus = order.order_status;
    paymentAttempt.cashfree.cfPaymentId = null;
    paymentAttempt.cashfree.orderCreatedAt = new Date();
    paymentAttempt.cashfree.verifiedAt = null;

    try {
      await paymentAttempt.save();
    } catch (saveError) {
      // The Cashfree order exists. Try to recover its details in MongoDB.
      try {
        const recoveredAttempt = await PaymentAttempt.findOneAndUpdate(
          {
            _id: paymentAttempt._id,
            status: "Pending",
            "cashfree.orderId": order.order_id,
          },
          {
            $set: {
              "cashfree.paymentSessionId": order.payment_session_id,
              "cashfree.orderAmount": order.order_amount,
              "cashfree.orderStatus": order.order_status,
              "cashfree.orderCreatedAt": new Date(),
            },
          },
          {
            new: true,
            runValidators: true,
          },
        );

        if (!recoveredAttempt) {
          throw new Error("PaymentAttempt recovery update did not match.");
        }

        // Recovery succeeded, so the frontend can proceed to checkout.
        return {
          paymentAttemptId: recoveredAttempt._id,
          orderId: order.order_id,
          paymentSessionId: order.payment_session_id,
          amount: order.order_amount,
          currency: order.order_currency,
          expiresAt: recoveredAttempt.expiresAt,
        };
      } catch (recoveryError) {
        console.error(
          "Failed to persist Cashfree order details for recovery:",
          recoveryError.message,
        );

        throw saveError;
      }
    }
    // 7. Return the information required by the frontend.
    return {
      paymentAttemptId: paymentAttempt._id,
      orderId: order.order_id,
      paymentSessionId: order.payment_session_id,
      amount: order.order_amount,
      currency: order.order_currency,
      expiresAt: paymentAttempt.expiresAt,
    };
  } catch (error) {
    console.error(
      "Cashfree order creation error:",
      error.response?.data || error.message,
    );

    // Release the reservation only if the Cashfree order request
    // was never started. Once started, its outcome may be uncertain.
    if (paymentAttempt?._id) {
      try {
        if (!cashfreeOrderRequestStarted) {
          await PaymentAttempt.findOneAndUpdate(
            {
              _id: paymentAttempt._id,
              status: "Pending",
            },
            {
              $set: {
                status: "Failed",
              },
            },
          );
        } else {
          console.error(
            `Cashfree order outcome requires reconciliation. Order ID: ${paymentAttempt.cashfree.orderId}`,
          );
        }
      } catch (updateError) {
        console.error(
          "Failed to update PaymentAttempt after Cashfree error:",
          updateError.message,
        );
      }
    }

    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Unable to create Cashfree payment order.",
    );
  }
};

export const cancelCashfreePaymentService = async (orderId, userId) => {
  // 1. Find the customer's payment attempt.
  const paymentAttempt = await PaymentAttempt.findOne({
    user: userId,
    "cashfree.orderId": orderId,
  });

  if (!paymentAttempt) {
    throw new Error("Payment attempt or Cashfree order not found.");
  }

  // 2. Always check the latest status directly with Cashfree.
  let orderResponse = await cashfree.PGFetchOrder(orderId);
  let order = orderResponse.data;

  if (order.order_status === "PAID") {
    const verificationResult = await verifyCashfreePaymentService(
      orderId,
      userId,
    );

    return {
      ...verificationResult,
      cancelled: false,
      status: "PAID",
    };
  }

  // 3. If Cashfree has already closed the order, update our attempt.
  if (order.order_status === "TERMINATED" || order.order_status === "EXPIRED") {
    const status = order.order_status === "TERMINATED" ? "Failed" : "Expired";

    const updatedAttempt = await PaymentAttempt.findOneAndUpdate(
      {
        _id: paymentAttempt._id,
        status: "Pending",
      },
      {
        $set: {
          status,
          "cashfree.orderStatus": order.order_status,
        },
      },
      { new: true },
    );

    return {
      cancelled: true,
      status: updatedAttempt?.status || paymentAttempt.status,
      message: "Payment checkout is closed. No booking was created.",
      session: null,
    };
  }

  // 4. Request termination only for an active order.
  let terminationError = null;

  if (order.order_status === "ACTIVE") {
    try {
      await terminateCashfreeOrder(orderId);
    } catch (error) {
      terminationError = error;
    }
  }

  // 5. Fetch the order again. Never assume termination succeeded.
  orderResponse = await cashfree.PGFetchOrder(orderId);
  order = orderResponse.data;

  // 6. Payment may have succeeded while cancellation was in progress.
  if (order.order_status === "PAID") {
    const verificationResult = await verifyCashfreePaymentService(
      orderId,
      userId,
    );

    return {
      ...verificationResult,
      cancelled: false,
      status: "PAID",
    };
  }

  // 7. Release the reservation only after confirmed closure.
  if (order.order_status === "TERMINATED" || order.order_status === "EXPIRED") {
    const status = order.order_status === "TERMINATED" ? "Failed" : "Expired";

    const updatedAttempt = await PaymentAttempt.findOneAndUpdate(
      {
        _id: paymentAttempt._id,
        status: "Pending",
      },
      {
        $set: {
          status,
          "cashfree.orderStatus": order.order_status,
        },
      },
      { new: true },
    );

    return {
      cancelled: true,
      status: updatedAttempt?.status || paymentAttempt.status,
      message: "Payment checkout is closed. No booking was created.",
      session: null,
    };
  }

  // 8. Termination may still be processing at Cashfree.
  if (order.order_status === "TERMINATION_REQUESTED") {
    await PaymentAttempt.findOneAndUpdate(
      {
        _id: paymentAttempt._id,
        status: "Pending",
      },
      {
        $set: {
          "cashfree.orderStatus": order.order_status,
        },
      },
    );

    return {
      cancelled: false,
      status: "TERMINATION_REQUESTED",
      message:
        "Checkout cancellation is being processed. Your reservation has not yet been released.",
      session: null,
    };
  }

  // 9. If termination failed and the order remains active, do not
  // release the reservation.
  if (terminationError) {
    throw new Error(
      terminationError.message ||
        "Unable to cancel Cashfree checkout. Please try again.",
    );
  }

  return {
    cancelled: false,
    status: "Pending",
    message:
      "Cashfree checkout is still active. Your reservation has not yet been released.",
    session: null,
  };
};

export const verifyCashfreePaymentService = async (orderId, userId) => {
  try {
    // 1. Find the PaymentAttempt belonging to the logged-in customer.
    const existingAttempt = await PaymentAttempt.findOne({
      user: userId,
      "cashfree.orderId": orderId,
    });

    if (!existingAttempt) {
      throw new Error("Payment attempt or Cashfree order not found.");
    }

    // 2. Fetch the latest order status directly from Cashfree.
    const orderResponse = await cashfree.PGFetchOrder(orderId);
    const order = orderResponse.data;

    if (order.order_id !== orderId) {
      throw new Error("Cashfree order ID mismatch.");
    }

    if (order.order_status !== "PAID") {
      const now = new Date();

      if (existingAttempt.status === "Pending") {
        if (order.order_status === "EXPIRED") {
          existingAttempt.status = "Expired";
        } else if (order.order_status === "TERMINATED") {
          existingAttempt.status = "Failed";
        } else if (existingAttempt.expiresAt <= now) {
          existingAttempt.status = "Expired";
        }

        existingAttempt.cashfree.orderStatus = order.order_status;

        await existingAttempt.save();
      }

      throw new Error(
        order.order_status === "EXPIRED" ||
          order.order_status === "TERMINATED" ||
          existingAttempt.status === "Expired" ||
          existingAttempt.status === "Failed"
          ? "Payment failed or checkout expired. No booking was created."
          : "Payment has not been completed yet.",
      );
    }

    // 3. Fetch individual payment records for this order.
    const paymentsResponse = await cashfree.PGOrderFetchPayments(orderId);
    const payments = paymentsResponse.data;

    if (!Array.isArray(payments)) {
      throw new Error("Unable to retrieve Cashfree payment details.");
    }

    const successfulPayments = payments.filter(
      (payment) =>
        payment.order_id === orderId && payment.payment_status === "SUCCESS",
    );

    if (successfulPayments.length === 0) {
      throw new Error("No successful payment found for this order.");
    }

    // 4. Validate the original order amount and currency.
    // Use the backend-calculated booking amount as the source of truth.
    // cashfree.orderAmount may be missing if saving the Cashfree response failed.
    const storedOrderAmount = roundMoney(existingAttempt.pricing.totalAmount);

    const cashfreeOrderAmount = roundMoney(order.order_amount);

    const previouslyStoredOrderAmount =
      existingAttempt.cashfree.orderAmount == null
        ? null
        : roundMoney(existingAttempt.cashfree.orderAmount);

    if (
      !Number.isFinite(storedOrderAmount) ||
      storedOrderAmount <= 0 ||
      cashfreeOrderAmount !== storedOrderAmount ||
      (previouslyStoredOrderAmount !== null &&
        previouslyStoredOrderAmount !== storedOrderAmount) ||
      order.order_currency !== "INR"
    ) {
      throw new Error("Payment order verification failed.");
    }

    // 5. Validate successful payment records.
    const paymentIds = new Set();

    for (const payment of successfulPayments) {
      if (!payment.cf_payment_id) {
        throw new Error("Cashfree payment ID is missing.");
      }

      if (paymentIds.has(payment.cf_payment_id)) {
        continue;
      }

      paymentIds.add(payment.cf_payment_id);

      if (
        !Number.isFinite(Number(payment.payment_amount)) ||
        Number(payment.payment_amount) <= 0 ||
        !payment.payment_currency
      ) {
        throw new Error(
          "Cashfree returned incomplete successful payment details.",
        );
      }
    }

    const uniqueSuccessfulPayments = successfulPayments.filter(
      (payment, index, array) =>
        array.findIndex(
          (item) => item.cf_payment_id === payment.cf_payment_id,
        ) === index,
    );

    const validPayments = uniqueSuccessfulPayments.filter((payment) => {
      const paymentOrderAmount = roundMoney(payment.order_amount);
      const actualPaymentAmount = roundMoney(payment.payment_amount);

      return (
        payment.payment_currency === "INR" &&
        (!payment.order_currency || payment.order_currency === "INR") &&
        paymentOrderAmount === storedOrderAmount &&
        actualPaymentAmount === storedOrderAmount
      );
    });

    if (validPayments.length === 0) {
      throw new Error(
        "No successful payment matches the booking amount and currency. Administrator verification is required.",
      );
    }

    // The first valid successful payment is the primary booking payment.
    const primaryPayment = validPayments[0];

    // 6. Update the PaymentAttempt and create the Session transactionally.
    const verificationResult = await withTransaction(async (mongoSession) => {
      const paymentAttempt = await PaymentAttempt.findOne({
        _id: existingAttempt._id,
        user: userId,
        "cashfree.orderId": orderId,
      }).session(mongoSession);

      if (!paymentAttempt) {
        throw new Error("Payment attempt not found.");
      }

      const now = new Date();

      // Restore Cashfree order details if the original database save failed.
      paymentAttempt.cashfree.paymentSessionId =
        paymentAttempt.cashfree.paymentSessionId ||
        order.payment_session_id ||
        null;

      paymentAttempt.cashfree.orderAmount = storedOrderAmount;
      paymentAttempt.cashfree.orderStatus = order.order_status;

      if (!paymentAttempt.cashfree.orderCreatedAt && order.created_at) {
        paymentAttempt.cashfree.orderCreatedAt = new Date(order.created_at);
      }

      // 7. Handle verification retries.
      if (paymentAttempt.cashfree.verifiedAt) {
        if (
          paymentAttempt.cashfree.cfPaymentId !== primaryPayment.cf_payment_id
        ) {
          throw new Error(
            "The primary Cashfree payment does not match the previously verified payment. Administrator review is required.",
          );
        }

        recordAdditionalPayments(
          paymentAttempt,
          uniqueSuccessfulPayments,
          paymentAttempt.cashfree.cfPaymentId,
          now,
        );

        await paymentAttempt.save({ session: mongoSession });

        const existingSession = paymentAttempt.session
          ? await Session.findById(paymentAttempt.session).session(mongoSession)
          : null;

        return {
          alreadyVerified: true,
          requiresReconciliation:
            paymentAttempt.cashfree.reconciliationStatus === "Review Required",
          message: existingSession
            ? paymentAttempt.cashfree.reconciliationStatus === "Review Required"
              ? "Payment has been verified. Additional successful payment(s) require administrator review."
              : "Payment has already been verified."
            : "Payment was successful, but the booking requires administrator review because its reserved slot could not be confirmed.",
          session: existingSession ? getSafeSessionData(existingSession) : null,
        };
      }

      // 8. Find the primary payment method.
      const paymentMethod = getGameZonePaymentMethod(
        primaryPayment.payment_group,
      );

      // 9. Lock the station before checking availability.
      const lockedStation = await Station.findOneAndUpdate(
        {
          _id: paymentAttempt.station,
          status: {
            $nin: ["Inactive", "Maintenance"],
          },
        },
        {
          $inc: { __v: 1 },
        },
        {
          new: true,
          session: mongoSession,
        },
      );

      const requestedStart = new Date(paymentAttempt.scheduledDate);

      const requestedEnd = new Date(
        requestedStart.getTime() + paymentAttempt.durationInMinutes * 60 * 1000,
      );

      let hasConflict = !lockedStation;

      // 10. Recheck existing Sessions and other active reservations.
      if (lockedStation) {
        const existingSessions = await Session.find({
          station: paymentAttempt.station,
          sessionStatus: {
            $in: ["Pending", "Active"],
          },
          $or: [
            { scheduledDate: { $lt: requestedEnd } },
            { actualStartTime: { $lt: requestedEnd } },
          ],
        })
          .select(
            "scheduledDate actualStartTime durationInMinutes sessionStatus",
          )
          .session(mongoSession);

        const existingPaymentAttempts = await PaymentAttempt.find({
          _id: { $ne: paymentAttempt._id },
          station: paymentAttempt.station,
          status: "Pending",
          expiresAt: { $gt: now },
          scheduledDate: { $lt: requestedEnd },
        })
          .select("scheduledDate durationInMinutes")
          .session(mongoSession);

        const hasSessionConflict = existingSessions.some((existingSession) => {
          const existingStart =
            existingSession.sessionStatus === "Active" &&
            existingSession.actualStartTime
              ? new Date(existingSession.actualStartTime)
              : new Date(existingSession.scheduledDate);

          const existingEnd = new Date(
            existingStart.getTime() +
              existingSession.durationInMinutes * 60 * 1000,
          );

          return existingStart < requestedEnd && existingEnd > requestedStart;
        });

        const hasPaymentAttemptConflict = existingPaymentAttempts.some(
          (attempt) => {
            const attemptStart = new Date(attempt.scheduledDate);

            const attemptEnd = new Date(
              attemptStart.getTime() + attempt.durationInMinutes * 60 * 1000,
            );

            return attemptStart < requestedEnd && attemptEnd > requestedStart;
          },
        );

        hasConflict = hasSessionConflict || hasPaymentAttemptConflict;
      }

      // 11. Record the successful payment even if the slot is no longer
      // available. Never silently discard a confirmed successful charge.
      if (hasConflict) {
        recordAdditionalPayments(
          paymentAttempt,
          uniqueSuccessfulPayments,
          primaryPayment.cf_payment_id,
          now,
        );

        paymentAttempt.status = "Paid";
        paymentAttempt.cashfree.orderStatus = order.order_status;
        paymentAttempt.cashfree.cfPaymentId = primaryPayment.cf_payment_id;
        paymentAttempt.cashfree.paymentGroup =
          primaryPayment.payment_group || null;
        paymentAttempt.cashfree.verifiedAt = now;

        paymentAttempt.cashfree.reconciliationStatus = "Review Required";

        paymentAttempt.cashfree.reconciliationNote =
          "Cashfree payment succeeded, but the original station/time slot is no longer available. Administrator review and customer resolution are required.";

        paymentAttempt.cashfree.reconciliationUpdatedAt = now;

        await paymentAttempt.save({ session: mongoSession });

        return {
          alreadyVerified: false,
          requiresReconciliation: true,
          message:
            "Payment was successful, but the reserved slot is no longer available. Your payment has been recorded and requires administrator review.",
          session: null,
        };
      }

      // 12. Prepare the paid Session.
      const gamingAmount = paymentAttempt.pricing.gamingAmount;
      const accessoryAmount = paymentAttempt.pricing.accessoryAmount;
      const discount = paymentAttempt.pricing.discount;
      const foodAmount = paymentAttempt.pricing.foodAmount;
      const totalAmount = paymentAttempt.pricing.totalAmount;

      const additionalPayments = uniqueSuccessfulPayments.filter(
        (payment) => payment.cf_payment_id !== primaryPayment.cf_payment_id,
      );

      recordAdditionalPayments(
        paymentAttempt,
        additionalPayments,
        primaryPayment.cf_payment_id,
        now,
      );

      const cashfreeDetails = {
        orderId: paymentAttempt.cashfree.orderId,
        paymentSessionId: paymentAttempt.cashfree.paymentSessionId,
        orderAmount: storedOrderAmount,
        orderStatus: order.order_status,
        cfPaymentId: primaryPayment.cf_payment_id,
        paymentGroup: primaryPayment.payment_group || null,
        orderCreatedAt: paymentAttempt.cashfree.orderCreatedAt,
        verifiedAt: now,
        additionalSuccessfulPayments:
          paymentAttempt.cashfree.additionalSuccessfulPayments,
        reconciliationStatus: paymentAttempt.cashfree.reconciliationStatus,
        reconciliationNote: paymentAttempt.cashfree.reconciliationNote,
        reconciliationUpdatedAt:
          paymentAttempt.cashfree.reconciliationUpdatedAt,
      };

      // 13. Generate the booking start OTP.
      const startOtpDetails = createOtpDetails();

      const sessionData = {
        user: paymentAttempt.user,
        station: paymentAttempt.station,
        games: paymentAttempt.game,
        scheduledDate: paymentAttempt.scheduledDate,
        durationInMinutes: paymentAttempt.durationInMinutes,

        hourlyRate: paymentAttempt.hourlyRate,
        halfHourlyRate: paymentAttempt.halfHourlyRate,
        halfCostPerController: paymentAttempt.halfCostPerController,
        fullCostPerController: paymentAttempt.fullCostPerController,

        notes: paymentAttempt.notes || "",
        extraControllers: paymentAttempt.extraControllers || 0,
        accessories: paymentAttempt.accessories,

        payment: {
          gamingAmount,
          accessoryAmount,
          discount,
          foodAmount,
          totalAmount,
          paidAmount: storedOrderAmount,
          pendingAmount: 0,
          status: "Paid",
          paymentMode: "Online",
          paymentMethod,
          paymentGateway: "Cashfree",
          receivedAt: now,
          cashfree: cashfreeDetails,
        },

        paymentHistory: [
          {
            amount: storedOrderAmount,
            type: "booking",
            paymentMethod,
            paymentGateway: "Cashfree",
            gatewayOrderId: orderId,
            gatewayPaymentId: primaryPayment.cf_payment_id,
            receivedAt: now,
          },
        ],

        otp: {
          startOtp: startOtpDetails.otp,
          startOtpExpiresAt: startOtpDetails.expiresAt,
          startOtpLastSentAt: startOtpDetails.sentAt,
          startVerified: false,
          endOtp: null,
          endVerified: false,
        },

        sessionStatus: "Pending",
        createdBy: userId,
      };

      // 14. Create the Session only after successful payment verification.
      const [session] = await Session.create([sessionData], {
        session: mongoSession,
      });

      // 15. Link the PaymentAttempt to its successfully created Session.
      paymentAttempt.status = "Paid";
      paymentAttempt.session = session._id;
      paymentAttempt.cashfree.orderStatus = order.order_status;
      paymentAttempt.cashfree.cfPaymentId = primaryPayment.cf_payment_id;
      paymentAttempt.cashfree.paymentGroup =
        primaryPayment.payment_group || null;
      paymentAttempt.cashfree.verifiedAt = now;

      await paymentAttempt.save({ session: mongoSession });

      // 16. Return safe booking information without exposing OTPs.
      return {
        alreadyVerified: false,
        requiresReconciliation:
          paymentAttempt.cashfree.reconciliationStatus === "Review Required",
        message:
          paymentAttempt.cashfree.reconciliationStatus === "Review Required"
            ? "Payment verified successfully. Additional successful payment(s) require administrator review."
            : "Cashfree payment verified and booking created successfully.",
        session: getSafeSessionData(session),
      };
    });
    if (
      !verificationResult.alreadyVerified &&
      verificationResult.session?._id
    ) {
      try {
        const createdSession = await Session.findById(
          verificationResult.session._id,
        )
          .populate("user", "name email")
          .populate("station", "stationNumber name")
          .populate("games", "name");

        if (createdSession?.user?.email) {
          const scheduledDateIST = `${new Date(
            createdSession.scheduledDate,
          ).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
          })} IST`;
          await sendEmail({
            to: createdSession.user.email,
            subject: "Your GameZone booking is confirmed!",
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
                <h1 style="color: #c7ff39;">Booking Confirmed!</h1>
                <p>Hi ${createdSession.user.name},</p>
                <p>Your online payment was successful and your gaming session is confirmed.</p>
                <h3 style="color: #c7ff39;">Booking Details</h3>
                <p><strong>Station:</strong> ${createdSession.station.name || createdSession.station.stationNumber}</p>
                <p><strong>Game:</strong> ${createdSession.games.name}</p>
                <p><strong>Scheduled Date & Time:</strong> ${scheduledDateIST}</p>
                <p><strong>Duration:</strong> ${createdSession.durationInMinutes / 60} hour(s)</p>
                <p><strong>Notes:</strong> ${createdSession?.notes || "None"}</p>
                <p><strong>Payment Mode:</strong> Online</p>
                <p><strong>Payment Status:</strong> Paid</p>
                <p><strong>Total Amount:</strong> ₹${createdSession.payment.totalAmount}</p>
                <p style="color: #c7ff39; font-weight: bold;">Get ready to play!</p>
                <p style="color: #999999;">The GameZone Team</p>
              </div>
            `,
            text: `Hi ${createdSession.user.name}, your GameZone booking is confirmed. Game: ${createdSession.games.name}. Scheduled: ${scheduledDateIST}. Duration: ${createdSession.durationInMinutes} minutes. Payment Mode: Online. Payment Status: Paid. Total: ₹${createdSession.payment.totalAmount}.`,
          });
        }
      } catch (emailError) {
        console.error(
          "Cashfree booking confirmation email failed:",
          emailError.message,
        );
      }
    }

    return verificationResult;
  } catch (error) {
    console.error(
      "Cashfree payment verification error:",
      error.response?.data || error.message,
    );

    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Unable to verify Cashfree payment.",
    );
  }
};
