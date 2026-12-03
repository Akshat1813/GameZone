import mongoose from "mongoose";

const foodOrderItemSchema = new mongoose.Schema(
  {
    menuItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoodMenuItem",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, "Unit price cannot be negative"],
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Quantity must be at least 1"],
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, "Subtotal cannot be negative"],
    },
  },
  { _id: false },
);

const foodOrderSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    items: {
      type: [foodOrderItemSchema],
      required: true,
      validate: (items) => Array.isArray(items) && items.length > 0,
      message: "An order must contain at least one item",
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, "Total amount cannot be negative"],
    },

    payment: {
      status: {
        type: String,
        enum: ["Pending", "Paid", "Refunded", "Refund Initiated"],
        default: "Pending",
      },
      paidAmount: {
        type: Number,
        default: 0,
        min: [0, "Paid amount cannot be negative"],
      },
      paymentMethod: {
        type: String,
        enum: ["Cash", "Card", "UPI", "Wallet", "Net Banking", "Other"],
        default: null,
      },
      paymentGateway: {
        type: String,
        enum: ["Cashfree"],
        default: null,
      },
      cashfree: {
        orderId: {
          type: String,
          default: null,
        },
        paymentSessionId: {
          type: String,
          default: null,
        },
        cfPaymentId: {
          type: String,
          default: null,
        },
        paymentGroup: {
          type: String,
          default: null,
        },
        verifiedAt: {
          type: Date,
          default: null,
        },
      },
      receivedAt: {
        type: Date,
        default: null,
      },
      receivedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },

    status: {
      type: String,
      enum: [
        "Placed",
        "Accepted",
        "Preparing",
        "Ready",
        "Delivered",
        "Cancelled",
      ],
      default: "Placed",
      index: true,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Order notes cannot exceed 500 characters"],
      default: "",
    },

    acceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

foodOrderSchema.index({ session: 1, createdAt: -1 });
foodOrderSchema.index({ status: 1, createdAt: -1 });

const FoodOrder = mongoose.model("FoodOrder", foodOrderSchema);

export default FoodOrder;
