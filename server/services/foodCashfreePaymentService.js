
import mongoose from "mongoose";
import { randomBytes } from "crypto";

import cashfree from "../config/cashfree.js";
import FoodPayment from "../models/FoodPayment.js";
import FoodOrder from "../models/FoodOrder.js";
import FoodMenuItem from "../models/FoodMenuItem.js";
import FoodCategory from "../models/FoodCategory.js";
import Session from "../models/Session.js";
import User from "../models/User.js";
import { sendEmail } from "./emailService.js";

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const roundMoney = (amount) =>
  Math.round((Number(amount) + Number.EPSILON) * 100) / 100;

const ensureValidId = (id, label) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label} ID`);
  }
};

const getPaymentMethod = (paymentGroup) => {
  const group = String(paymentGroup || "").toLowerCase();

  if (group === "upi") return "UPI";
  if (["credit_card", "debit_card", "prepaid_card", "card"].includes(group)) {
    return "Card";
  }
  if (group === "wallet") return "Wallet";
  if (["net_banking", "netbanking"].includes(group)) return "Net Banking";

  return "Other";
};

const getSuccessfulPayments = (payments) =>
  (Array.isArray(payments) ? payments : []).filter(
    (payment) =>
      String(payment.payment_status || "").toUpperCase() === "SUCCESS",
  );

// Create a Cashfree payment attempt for a food order.
export const createFoodCashfreeOrderService = async (
  paymentData,
  userId,
) => {
  ensureValidId(paymentData.sessionId, "session");

  if (!Array.isArray(paymentData.items) || paymentData.items.length === 0) {
    throw createError("Your cart is empty");
  }

  const gamingSession = await Session.findOne({
    _id: paymentData.sessionId,
    user: userId,
    sessionStatus: "Active",
  });

  if (!gamingSession) {
    throw createError(
      "You must have an active gaming session to order food",
      403,
    );
  }

  const user = await User.findById(userId).select("name email phone");

  if (!user) {
    throw createError("User not found", 404);
  }

  if (!/^\d{10}$/.test(user.phone || "")) {
    throw createError(
      "A valid 10-digit phone number is required for online payment",
    );
  }

  // Combine duplicate menu item IDs.
  const quantities = new Map();

  for (const requestedItem of paymentData.items) {
    ensureValidId(requestedItem.menuItemId, "menu item");

    const quantity = Number(requestedItem.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw createError("Item quantity must be a positive whole number");
    }

    const id = requestedItem.menuItemId;
    const newQuantity = (quantities.get(id) || 0) + quantity;

    if (newQuantity > 50) {
      throw createError("Maximum quantity per menu item is 50");
    }

    quantities.set(id, newQuantity);
  }

  const menuItemIds = [...quantities.keys()];

  const menuItems = await FoodMenuItem.find({
    _id: { $in: menuItemIds },
    isAvailable: true,
    isDeleted: false,
  });

  if (menuItems.length !== menuItemIds.length) {
    throw createError("One or more menu items are unavailable");
  }

  const categoryIds = [
    ...new Set(menuItems.map((item) => item.category.toString())),
  ];

  const activeCategories = await FoodCategory.find({
    _id: { $in: categoryIds },
    isActive: true,
  }).select("_id");

  const activeCategoryIds = new Set(
    activeCategories.map((category) => category._id.toString()),
  );

  const orderItems = [];
  let totalAmount = 0;

  for (const menuItem of menuItems) {
    const menuItemId = menuItem._id.toString();
    const quantity = quantities.get(menuItemId);

    if (!activeCategoryIds.has(menuItem.category.toString())) {
      throw createError(
        `${menuItem.name} belongs to an inactive category`,
      );
    }

    if (Number(menuItem.stockQuantity) < quantity) {
      throw createError(
        `Insufficient stock for ${menuItem.name}`,
        409,
      );
    }

    const unitPrice = Number(menuItem.price);
    const subtotal = roundMoney(unitPrice * quantity);

    orderItems.push({
      menuItem: menuItem._id,
      name: menuItem.name,
      unitPrice,
      quantity,
      subtotal,
    });

    totalAmount += subtotal;
  }

  totalAmount = roundMoney(totalAmount);

  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw createError("Invalid food order amount");
  }

  const orderId = `GZF_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  // Save the attempt before contacting Cashfree so the order can be
  // reconciled if the Cashfree request has an uncertain outcome.
  const foodPayment = await FoodPayment.create({
    user: userId,
    session: gamingSession._id,
    items: orderItems,
    totalAmount,
    notes: paymentData.notes || "",
    status: "Pending",
    expiresAt,
    cashfree: {
      orderId,
      orderAmount: totalAmount,
      orderCreatedAt: new Date(),
    },
  });

  const clientUrl = (
    process.env.CLIENT_URL || "http://localhost:5173"
  ).replace(/\/$/, "");

  try {
    const response = await cashfree.PGCreateOrder({
      order_id: orderId,
      order_amount: totalAmount,
      order_currency: "INR",
      customer_details: {
        customer_id: user._id.toString(),
        customer_name: user.name,
        customer_email: user.email,
        customer_phone: user.phone,
      },
      order_meta: {
        return_url: `${clientUrl}/payment/return?order_id={order_id}&type=food`,
      },
    });

    const cashfreeData = response.data;

    if (!cashfreeData?.payment_session_id) {
      throw new Error("Cashfree did not return a payment session ID");
    }

    foodPayment.cashfree.paymentSessionId =
      cashfreeData.payment_session_id;
    foodPayment.cashfree.orderStatus =
      cashfreeData.order_status || "ACTIVE";

    await foodPayment.save();

    return {
      foodPaymentId: foodPayment._id,
      orderId,
      paymentSessionId: cashfreeData.payment_session_id,
      amount: totalAmount,
      currency: "INR",
      expiresAt,
    };
  } catch (error) {
    // The request may have reached Cashfree even if the response failed.
    // Keep the attempt available for reconciliation instead of assuming
    // that no Cashfree order was created.
    await FoodPayment.findByIdAndUpdate(foodPayment._id, {
      $set: {
        "cashfree.reconciliationStatus": "Review Required",
        "cashfree.reconciliationNote":
          `Cashfree order creation outcome needs verification: ${error.message}`,
        "cashfree.reconciliationUpdatedAt": new Date(),
      },
    });

    throw createError(
      "Unable to confirm the Cashfree checkout order. Please contact the lounge administrator before retrying.",
      502,
    );
  }
};

// Verify a food payment directly with Cashfree.
export const verifyFoodCashfreePaymentService = async (
  orderId,
  userId,
) => {
  if (!orderId || typeof orderId !== "string") {
    throw createError("Invalid Cashfree order ID");
  }

  const foodPayment = await FoodPayment.findOne({
    "cashfree.orderId": orderId,
    user: userId,
  });

  if (!foodPayment) {
    throw createError("Food payment attempt not found", 404);
  }

  // Return the existing order when verification is retried.
  if (foodPayment.foodOrder) {
    const existingOrder = await FoodOrder.findById(foodPayment.foodOrder);

    return {
      message: "Food payment has already been verified.",
      foodOrder: existingOrder,
      alreadyVerified: true,
      requiresReconciliation:
        foodPayment.cashfree.reconciliationStatus === "Review Required",
    };
  }

  const [orderResponse, paymentsResponse] = await Promise.all([
    cashfree.PGFetchOrder(orderId),
    cashfree.PGOrderFetchPayments(orderId),
  ]);

  const cashfreeOrder = orderResponse.data;
  const cashfreePayments = paymentsResponse.data;

  if (
    !cashfreeOrder ||
    cashfreeOrder.order_id !== orderId
  ) {
    throw createError("Cashfree order details could not be verified", 400);
  }

  const successfulPayments = getSuccessfulPayments(cashfreePayments);

  if (
    String(cashfreeOrder.order_status || "").toUpperCase() !== "PAID" ||
    successfulPayments.length === 0
  ) {
    throw createError("Cashfree payment has not been completed", 400);
  }

  const validPayments = successfulPayments.filter((payment) => {
    return (
      payment.order_id === orderId &&
      String(payment.payment_currency || "").toUpperCase() === "INR" &&
      roundMoney(payment.payment_amount) ===
        roundMoney(foodPayment.totalAmount)
    );
  });

  if (validPayments.length === 0) {
    await FoodPayment.findByIdAndUpdate(foodPayment._id, {
      $set: {
        "cashfree.reconciliationStatus": "Review Required",
        "cashfree.reconciliationNote":
          "Cashfree reported a successful payment, but its amount, currency, or order reference did not match the food payment attempt.",
        "cashfree.reconciliationUpdatedAt": new Date(),
        "cashfree.orderStatus": cashfreeOrder.order_status,
      },
    });

    throw createError(
      "A payment was reported by Cashfree, but its details need administrator review.",
      409,
    );
  }

  const primaryPayment = validPayments[0];
  const additionalPayments = validPayments.slice(1);

  const paymentMethod = getPaymentMethod(primaryPayment.payment_group);
  const now = new Date();

  const dbSession = await mongoose.startSession();

  let result;

  try {
    await dbSession.withTransaction(async () => {
      const currentPayment = await FoodPayment.findById(
        foodPayment._id,
      ).session(dbSession);

      if (!currentPayment) {
        throw createError("Food payment attempt not found", 404);
      }

      if (currentPayment.foodOrder) {
        const existingOrder = await FoodOrder.findById(
          currentPayment.foodOrder,
        ).session(dbSession);

        result = {
          message: "Food payment has already been verified.",
          foodOrder: existingOrder,
          alreadyVerified: true,
          requiresReconciliation:
            currentPayment.cashfree.reconciliationStatus ===
            "Review Required",
        };

        return;
      }

      const gamingSession = await Session.findOne({
        _id: currentPayment.session,
        user: userId,
        sessionStatus: "Active",
      }).session(dbSession);

      const reconciliationReasons = [];

      if (!gamingSession) {
        reconciliationReasons.push(
          "The associated gaming session is no longer active or available.",
        );
      }

      const menuItemIds = currentPayment.items.map(
        (item) => item.menuItem,
      );

      const menuItems = await FoodMenuItem.find({
        _id: { $in: menuItemIds },
        isAvailable: true,
        isDeleted: false,
      }).session(dbSession);

      if (menuItems.length !== menuItemIds.length) {
        reconciliationReasons.push(
          "One or more menu items are no longer available.",
        );
      }

      const categoryIds = [
        ...new Set(menuItems.map((item) => item.category.toString())),
      ];

      const activeCategories = await FoodCategory.find({
        _id: { $in: categoryIds },
        isActive: true,
      })
        .select("_id")
        .session(dbSession);

      const activeCategoryIds = new Set(
        activeCategories.map((category) => category._id.toString()),
      );

      for (const item of currentPayment.items) {
        const menuItem = menuItems.find(
          (entry) => entry._id.toString() === item.menuItem.toString(),
        );

        if (!menuItem) continue;

        if (!activeCategoryIds.has(menuItem.category.toString())) {
          reconciliationReasons.push(
            `${item.name} belongs to an inactive category.`,
          );
        }

        if (Number(menuItem.stockQuantity) < item.quantity) {
          reconciliationReasons.push(
            `Insufficient stock for ${item.name}.`,
          );
        }
      }

      const extraPaymentRecords = additionalPayments.map((payment) => ({
        cfPaymentId: String(payment.cf_payment_id),
        paymentAmount: Number(payment.payment_amount),
        paymentCurrency: payment.payment_currency,
        paymentStatus: payment.payment_status,
        recordedAt: now,
      }));

      // The customer has been charged, but the order cannot safely be
      // fulfilled. Preserve the payment and flag it for administrator review.
      if (reconciliationReasons.length > 0) {
        currentPayment.status = "Paid";
        currentPayment.cashfree.cfPaymentId = String(
          primaryPayment.cf_payment_id,
        );
        currentPayment.cashfree.paymentGroup =
          primaryPayment.payment_group || null;
        currentPayment.cashfree.orderStatus =
          cashfreeOrder.order_status;
        currentPayment.cashfree.verifiedAt = now;
        currentPayment.cashfree.additionalSuccessfulPayments =
          extraPaymentRecords;
        currentPayment.cashfree.reconciliationStatus =
          "Review Required";
        currentPayment.cashfree.reconciliationNote =
          reconciliationReasons.join(" ");
        currentPayment.cashfree.reconciliationUpdatedAt = now;

        await currentPayment.save({ session: dbSession });

        result = {
          message:
            "Your payment was received, but the order requires administrator review. Please contact the lounge administrator.",
          foodOrder: null,
          alreadyVerified: false,
          requiresReconciliation: true,
        };

        return;
      }

      // Deduct stock only after Cashfree confirms payment.
      for (const item of currentPayment.items) {
        const stockUpdate = await FoodMenuItem.updateOne(
          {
            _id: item.menuItem,
            isAvailable: true,
            isDeleted: false,
            stockQuantity: { $gte: item.quantity },
          },
          {
            $inc: { stockQuantity: -item.quantity },
          },
          { session: dbSession },
        );

        if (stockUpdate.modifiedCount !== 1) {
          throw createError(
            `Stock changed during payment verification for ${item.name}`,
            409,
          );
        }
      }

      const [createdOrder] = await FoodOrder.create(
        [
          {
            session: currentPayment.session,
            user: currentPayment.user,
            items: currentPayment.items,
            totalAmount: currentPayment.totalAmount,
            notes: currentPayment.notes,
            status: "Placed",
            payment: {
              status: "Paid",
              paidAmount: currentPayment.totalAmount,
              paymentMethod,
              paymentGateway: "Cashfree",
              cashfree: {
                orderId,
                paymentSessionId:
                  currentPayment.cashfree.paymentSessionId,
                cfPaymentId: String(primaryPayment.cf_payment_id),
                paymentGroup: primaryPayment.payment_group || null,
                verifiedAt: now,
              },
              receivedAt: now,
            },
          },
        ],
        { session: dbSession },
      );

      // Add the already-paid food amount to the session.
      // Do not change pendingAmount or booking-level Cashfree metadata.
      gamingSession.payment.foodAmount = roundMoney(
        Number(gamingSession.payment.foodAmount || 0) +
          currentPayment.totalAmount,
      );

      gamingSession.payment.totalAmount = roundMoney(
        Number(gamingSession.payment.totalAmount || 0) +
          currentPayment.totalAmount,
      );

      gamingSession.payment.paidAmount = roundMoney(
        Number(gamingSession.payment.paidAmount || 0) +
          currentPayment.totalAmount,
      );

      gamingSession.payment.status =
        Number(gamingSession.payment.pendingAmount || 0) > 0
          ? "Pending"
          : "Paid";

      gamingSession.paymentHistory.push({
        type: "food",
        amount: currentPayment.totalAmount,
        paymentMethod,
        paymentGateway: "Cashfree",
        gatewayOrderId: orderId,
        gatewayPaymentId: String(primaryPayment.cf_payment_id),
        receivedAt: now,
      });

      currentPayment.status = "Paid";
      currentPayment.foodOrder = createdOrder._id;
      currentPayment.cashfree.cfPaymentId = String(
        primaryPayment.cf_payment_id,
      );
      currentPayment.cashfree.paymentGroup =
        primaryPayment.payment_group || null;
      currentPayment.cashfree.orderStatus = cashfreeOrder.order_status;
      currentPayment.cashfree.verifiedAt = now;
      currentPayment.cashfree.additionalSuccessfulPayments =
        extraPaymentRecords;

      if (additionalPayments.length > 0) {
        currentPayment.cashfree.reconciliationStatus =
          "Review Required";
        currentPayment.cashfree.reconciliationNote =
          "Multiple successful Cashfree payments were detected for this food order. Additional charge(s) require administrator review.";
        currentPayment.cashfree.reconciliationUpdatedAt = now;
      }

      await gamingSession.save({ session: dbSession });
      await currentPayment.save({ session: dbSession });

      result = {
        message: "Your food payment has been verified and your order has been placed.",
        foodOrder: createdOrder,
        alreadyVerified: false,
        requiresReconciliation: additionalPayments.length > 0,
      };
    });
  } catch (error) {
    // Cashfree has confirmed the charge. If the database transaction fails,
    // retain the successful payment for administrator reconciliation.
    await FoodPayment.findByIdAndUpdate(foodPayment._id, {
      $set: {
        status: "Paid",
        "cashfree.cfPaymentId": String(primaryPayment.cf_payment_id),
        "cashfree.paymentGroup": primaryPayment.payment_group || null,
        "cashfree.orderStatus": cashfreeOrder.order_status,
        "cashfree.verifiedAt": now,
        "cashfree.reconciliationStatus": "Review Required",
        "cashfree.reconciliationNote":
          `Cashfree confirmed payment, but order processing failed: ${error.message}`,
        "cashfree.reconciliationUpdatedAt": new Date(),
      },
    });

    throw createError(
      "Your payment was received, but we could not complete the food order automatically. Please contact the lounge administrator.",
      409,
    );
  
  } finally {
    await dbSession.endSession();
  }

  // Send confirmation only for a newly created food order.
  // This runs after the database transaction has committed.
  if (!result.alreadyVerified && result.foodOrder?._id) {
    try {
      const createdOrder = await FoodOrder.findById(result.foodOrder._id)
        .populate("user", "name email")
        .populate("session", "scheduledDate");

      if (createdOrder?.user?.email) {
        const itemsHtml = createdOrder.items
          .map(
            (item) => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #333;">
                  ${item.name}
                </td>
                <td style="padding: 10px; text-align: center; border-bottom: 1px solid #333;">
                  ${item.quantity}
                </td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #333;">
                  ₹${item.unitPrice}
                </td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid #333;">
                  ₹${item.subtotal}
                </td>
              </tr>
            `,
          )
          .join("");

        const orderDate = new Date(createdOrder.createdAt).toLocaleString(
          "en-IN",
        );

        await sendEmail({
          to: createdOrder.user.email,
          subject: "Your GameZone food order is confirmed!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
              <h1 style="color: #c7ff39;">Food Order Confirmed!</h1>

              <p>Hi ${createdOrder.user.name},</p>

              <p>Your Cashfree payment was successful and your food order has been placed.</p>

              <h3 style="color: #c7ff39;">Order Details</h3>

              <p><strong>Order Reference:</strong> ${createdOrder._id}</p>
              <p><strong>Gaming Session:</strong> ${createdOrder.session?._id || "N/A"}</p>
              <p><strong>Order Date:</strong> ${orderDate}</p>

              <table style="width: 100%; border-collapse: collapse; margin: 20px 0; color: #ffffff;">
                <thead>
                  <tr style="color: #c7ff39; text-align: left;">
                    <th style="padding: 10px;">Item</th>
                    <th style="padding: 10px; text-align: center;">Qty</th>
                    <th style="padding: 10px; text-align: right;">Price</th>
                    <th style="padding: 10px; text-align: right;">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>

              <h3 style="color: #c7ff39;">Payment Details</h3>
              <p><strong>Payment Method:</strong> Cashfree Online</p>
              <p><strong>Payment Status:</strong> Paid</p>
              <p><strong>Notes:</strong> ${createdOrder?.notes || "None"}</p>
              <p><strong>Total Amount:</strong> ₹${createdOrder.totalAmount}</p>

              <p style="color: #c7ff39; font-weight: bold;">Thank you for ordering with GameZone!</p>
              <p style="color: #999999;">The GameZone Team</p>
            </div>
          `,
          text: `
Hi ${createdOrder.user.name},

Your GameZone food order has been confirmed.

Order Reference: ${createdOrder._id}
Order Date: ${orderDate}

Items:
${createdOrder.items
  .map(
    (item) =>
      `${item.name} x ${item.quantity} - ₹${item.subtotal}`,
  )
  .join("\n")}

Payment Method: Cashfree Online
Payment Status: Paid
Total Amount: ₹${createdOrder.totalAmount}

Thank you for ordering with GameZone!
The GameZone Team.
          `.trim(),
        });
      }
    } catch (emailError) {
      console.error(
        "Cashfree food order confirmation email failed:",
        emailError.message,
      );
    }
  }

  return result;
};

