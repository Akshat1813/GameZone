
import mongoose from "mongoose";
import FoodOrder from "../models/FoodOrder.js";
import FoodMenuItem from "../models/FoodMenuItem.js";
import FoodCategory from "../models/FoodCategory.js";
import Session from "../models/Session.js";
import { sendEmail } from "./emailService.js";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const ensureValidId = (id, label) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label} ID`, 400);
  }
};

const roundMoney = (amount) =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

const ensureOrderExists = async (orderId, dbSession = null) => {
  ensureValidId(orderId, "food order");

  let query = FoodOrder.findById(orderId);

  if (dbSession) {
    query = query.session(dbSession);
  }

  const order = await query;

  if (!order) {
    throw createError("Food order not found", 404);
  }

  return order;
};

// Customer: place a food order during their own active session
export const createFoodOrderService = async (orderData, userId) => {
  ensureValidId(orderData.sessionId, "session");

  const dbSession = await mongoose.startSession();
  let createdOrder;

  try {
    await dbSession.withTransaction(async () => {
      const gamingSession = await Session.findOne({
        _id: orderData.sessionId,
        user: userId,
        sessionStatus: "Active",
      }).session(dbSession);

      if (!gamingSession) {
        throw createError(
          "You must have an active gaming session to order food",
          403,
        );
      }

      // Combine duplicate menu item IDs to avoid duplicate order lines.
      const quantities = new Map();

      for (const requestedItem of orderData.items) {
        ensureValidId(requestedItem.menuItemId, "menu item");

        const currentQuantity =
          quantities.get(requestedItem.menuItemId) || 0;

        const newQuantity = currentQuantity + requestedItem.quantity;

        if (newQuantity > 50) {
          throw createError(
            "Maximum quantity per menu item is 50",
            400,
          );
        }

        quantities.set(requestedItem.menuItemId, newQuantity);
      }

      const menuItemIds = [...quantities.keys()];

      const menuItems = await FoodMenuItem.find({
        _id: { $in: menuItemIds },
        isAvailable: true,
        isDeleted: false,
      }).session(dbSession);

      if (menuItems.length !== menuItemIds.length) {
        throw createError(
          "One or more menu items are unavailable",
          400,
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

      const orderItems = [];
      let totalAmount = 0;

      for (const menuItem of menuItems) {
        const menuItemId = menuItem._id.toString();
        const quantity = quantities.get(menuItemId);

        if (!activeCategoryIds.has(menuItem.category.toString())) {
          throw createError(
            `${menuItem.name} belongs to an inactive category`,
            400,
          );
        }

        const unitPrice = menuItem.price;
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

      // Deduct stock immediately when the customer places the order.
      for (const item of orderItems) {
        const result = await FoodMenuItem.updateOne(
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

        if (result.modifiedCount !== 1) {
          throw createError(
            `Insufficient stock or unavailable item: ${item.name}`,
            409,
          );
        }
      }

      const [order] = await FoodOrder.create(
        [
          {
            session: gamingSession._id,
            user: userId,
            items: orderItems,
            totalAmount,
            notes: orderData.notes || "",
            status: "Placed",
          },
        ],
        { session: dbSession },
      );

      // Add the new food charge to the active gaming session.
      gamingSession.payment.foodAmount = roundMoney(
        Number(gamingSession.payment.foodAmount || 0) + totalAmount,
      );

      gamingSession.payment.totalAmount = roundMoney(
        Number(gamingSession.payment.totalAmount || 0) + totalAmount,
      );

      gamingSession.payment.pendingAmount = roundMoney(
        Number(gamingSession.payment.pendingAmount || 0) + totalAmount,
      );

      gamingSession.payment.status = "Pending";

      await gamingSession.save({ session: dbSession });

      createdOrder = order;
    });
    } finally {
    await dbSession.endSession();
  }

  try {
    const populatedOrder = await FoodOrder.findById(createdOrder._id)
      .populate("user", "name email")
      .populate("session", "scheduledDate station")
      .populate({
        path: "session",
        populate: {
          path: "station",
          select: "stationNumber name",
        },
      });

    if (populatedOrder?.user?.email) {
      await sendEmail({
        to: populatedOrder.user.email,
        subject: "Your GameZone food order has been placed!",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
            <h1 style="color: #c7ff39;">Food Order Placed!</h1>
            <p>Hi ${populatedOrder.user.name},</p>
            <p>Your food order has been successfully placed.</p>
            <h3 style="color: #c7ff39;">Order Details</h3>
            ${populatedOrder.items
              .map(
                (item) => `
                  <p>${item.name} × ${item.quantity} — ₹${item.subtotal}</p>
                `,
              )
              .join("")}
            <p><strong>Total Amount:</strong> ₹${populatedOrder.totalAmount}</p>
            <p><strong>Station:</strong> ${populatedOrder.session?.station?.name || populatedOrder.session?.station?.stationNumber || "N/A"}</p>
            <p><strong>Notes:</strong> ${populatedOrder?.notes || "None"}</p>
            <p><strong>Order Status:</strong> ${populatedOrder.status}</p>
            <p style="color: #c7ff39; font-weight: bold;">Enjoy your food!</p>
            <p style="color: #999999;">The GameZone Team</p>
          </div>
        `,
        text: `Hi ${populatedOrder.user.name}, your food order has been placed. ${populatedOrder.items
          .map((item) => `${item.name} x ${item.quantity}`)
          .join(", ")}. Total: ₹${populatedOrder.totalAmount}. Station: ${populatedOrder.session?.station?.name || populatedOrder.session?.station?.stationNumber || "N/A"}.`,
      });
    }
  } catch (emailError) {
    console.error("Food order confirmation email failed:", emailError.message);
  }

  return createdOrder;
};

// Customer: retrieve their own orders
export const getMyFoodOrdersService = async (userId) => {
  return FoodOrder.find({ user: userId }).sort({ createdAt: -1 });
};

// Admin: retrieve all food orders

export const getAllFoodOrdersService = async (filters = {}) => {
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  return FoodOrder.find(query)
    .populate("user", "name email")
    .populate({
      path: "session",
      select: "sessionStatus scheduledDate station",
      populate: {
        path: "station",
        select: "stationNumber name",
      },
    })
    .populate("acceptedBy", "name email")
    .sort({ createdAt: -1 });
};


// Retrieve one order, checking customer ownership unless admin
export const getFoodOrderByIdService = async (
  orderId,
  userId,
  isAdmin = false,
) => {
  const order = await ensureOrderExists(orderId);

  if (!isAdmin && order.user.toString() !== userId.toString()) {
    throw createError("You are not authorized to view this order", 403);
  }

  return order;
};

// Admin: accept an order that has already had its stock deducted
export const acceptFoodOrderService = async (orderId, adminId) => {
  ensureValidId(orderId, "food order");

  const order = await FoodOrder.findOneAndUpdate(
    {
      _id: orderId,
      status: "Placed",
    },
    {
      $set: {
        status: "Accepted",
        acceptedBy: adminId,
        acceptedAt: new Date(),
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (order) {
    return order;
  }

  const currentOrder = await ensureOrderExists(orderId);

  throw createError(
    `Only placed orders can be accepted. Current status: ${currentOrder.status}`,
    400,
  );
};

// Admin: advance an accepted order through its preparation lifecycle
export const updateFoodOrderStatusService = async (
  orderId,
  newStatus,
) => {
  ensureValidId(orderId, "food order");

  const allowedTransitions = {
    Preparing: "Accepted",
    Ready: "Preparing",
    Delivered: "Ready",
  };

  const expectedStatus = allowedTransitions[newStatus];

  if (!expectedStatus) {
    throw createError("Invalid order status transition", 400);
  }

  const updateFields = {
    status: newStatus,
  };

  if (newStatus === "Delivered") {
    updateFields.deliveredAt = new Date();
  }

  // Update only if the order still has the expected previous status.
  const updatedOrder = await FoodOrder.findOneAndUpdate(
    {
      _id: orderId,
      status: expectedStatus,
    },
    {
      $set: updateFields,
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (updatedOrder) {
    return updatedOrder;
  }

  const currentOrder = await ensureOrderExists(orderId);

  throw createError(
    `Cannot change order status from ${currentOrder.status} to ${newStatus}`,
    400,
  );
};

// Customer or admin: cancel a placed order and restore its stock
export const cancelFoodOrderService = async (
  orderId,
  actorId,
  isAdmin = false,
) => {
  ensureValidId(orderId, "food order");

  const dbSession = await mongoose.startSession();
  let cancelledOrder;

  try {
    await dbSession.withTransaction(async () => {
      const currentOrder = await ensureOrderExists(orderId, dbSession);

      if (!isAdmin && currentOrder.user.toString() !== actorId.toString()) {
        throw createError(
          "You are not authorized to cancel this order",
          403,
        );
      }

      const filter = {
        _id: orderId,
        status: "Placed",
      };

      if (!isAdmin) {
        filter.user = actorId;
      }

      const order = await FoodOrder.findOneAndUpdate(
        filter,
        {
          $set: {
            status: "Cancelled",
            cancelledAt: new Date(),
            cancelledBy: actorId,
          },
        },
        {
          new: true,
          runValidators: true,
          session: dbSession,
        },
      );

      if (!order) {
        throw createError(
          `Only placed orders can be cancelled. Current status: ${currentOrder.status}`,
          400,
        );
      }

      // Restore the stock for every item in the cancelled order.
      for (const item of order.items) {
        const result = await FoodMenuItem.updateOne(
          {
            _id: item.menuItem,
          },
          {
            $inc: { stockQuantity: item.quantity },
          },
          { session: dbSession },
        );

        if (result.modifiedCount !== 1) {
          throw createError(
            `Unable to restore stock for ${item.name}`,
            500,
          );
        }
      }

      const gamingSession = await Session.findById(order.session).session(
        dbSession,
      );

      if (!gamingSession) {
        throw createError("Associated gaming session not found", 404);
      }

      const orderPaymentStatus = order.payment?.status || "Pending";

      if (orderPaymentStatus === "Pending") {
        // An unpaid order can be removed from the outstanding session balance.
        const foodAmount = Number(gamingSession.payment.foodAmount || 0);
        const totalAmount = Number(gamingSession.payment.totalAmount || 0);
        const pendingAmount = Number(
          gamingSession.payment.pendingAmount || 0,
        );

        if (
          foodAmount < order.totalAmount ||
          totalAmount < order.totalAmount ||
          pendingAmount < order.totalAmount
        ) {
          throw createError(
            "Unable to reverse this order because the session payment balance is inconsistent",
            409,
          );
        }

        gamingSession.payment.foodAmount = roundMoney(
          foodAmount - order.totalAmount,
        );

        gamingSession.payment.totalAmount = roundMoney(
          totalAmount - order.totalAmount,
        );

        gamingSession.payment.pendingAmount = roundMoney(
          pendingAmount - order.totalAmount,
        );

        gamingSession.payment.status =
          gamingSession.payment.pendingAmount > 0 ? "Pending" : "Paid";

        await gamingSession.save({ session: dbSession });
      } else if (orderPaymentStatus === "Paid") {
        // Do not reverse a paid charge until the admin confirms the refund.
        if (Number(order.payment.paidAmount || 0) < order.totalAmount) {
          throw createError(
            "Unable to initiate the refund because the order payment amount is inconsistent",
            409,
          );
        }

        order.payment.status = "Refund Initiated";
        await order.save({ session: dbSession });
      } else {
        throw createError(
          `This order cannot be cancelled with payment status: ${orderPaymentStatus}`,
          400,
        );
      }

      cancelledOrder = order;
    });
  } finally {
    await dbSession.endSession();
  }

  return cancelledOrder;
};

// Admin: confirm that a pending food order refund has actually been returned
export const confirmFoodOrderRefundService = async (
  orderId,
  adminId,
) => {
  ensureValidId(orderId, "food order");

  const dbSession = await mongoose.startSession();
  let refundedOrder;

  try {
    await dbSession.withTransaction(async () => {
      const order = await ensureOrderExists(orderId, dbSession);

      if (order.status !== "Cancelled") {
        throw createError(
          "Only cancelled food orders can be refunded",
          400,
        );
      }

      if (order.payment?.status !== "Refund Initiated") {
        throw createError(
          `Only orders with Refund Initiated status can be confirmed. Current status: ${order.payment?.status || "Pending"}`,
          400,
        );
      }

      const refundAmount = roundMoney(Number(order.totalAmount));

      if (
        !Number.isFinite(refundAmount) ||
        refundAmount <= 0 ||
        Number(order.payment.paidAmount || 0) < refundAmount
      ) {
        throw createError(
          "Unable to confirm refund because the order payment amount is inconsistent",
          409,
        );
      }

      const gamingSession = await Session.findById(order.session).session(
        dbSession,
      );

      if (!gamingSession) {
        throw createError("Associated gaming session not found", 404);
      }

      const foodAmount = Number(gamingSession.payment.foodAmount || 0);
      const totalAmount = Number(gamingSession.payment.totalAmount || 0);
      const paidAmount = Number(gamingSession.payment.paidAmount || 0);

      if (
        foodAmount < refundAmount ||
        totalAmount < refundAmount ||
        paidAmount < refundAmount
      ) {
        throw createError(
          "Unable to confirm refund because the session payment balance is inconsistent",
          409,
        );
      }

      const now = new Date();

      // Update the session totals only after the refund is confirmed.
      gamingSession.payment.foodAmount = roundMoney(
        foodAmount - refundAmount,
      );

      gamingSession.payment.totalAmount = roundMoney(
        totalAmount - refundAmount,
      );

      gamingSession.payment.paidAmount = roundMoney(
        paidAmount - refundAmount,
      );

      gamingSession.payment.status =
        Number(gamingSession.payment.pendingAmount || 0) > 0
          ? "Pending"
          : "Paid";

      gamingSession.paymentHistory.push({
        type: "refund",
        amount: refundAmount,
        receivedBy: adminId,
        receivedAt: now,
        paymentMethod: order.payment.paymentMethod,
      });

      // Mark the food order refunded only after all balance checks pass.
      order.payment.status = "Refunded";

      await gamingSession.save({ session: dbSession });
      await order.save({ session: dbSession });

      refundedOrder = order;
    });
  } finally {
    await dbSession.endSession();
  }

  return refundedOrder;
};