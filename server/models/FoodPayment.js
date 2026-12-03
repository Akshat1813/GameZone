
import mongoose from "mongoose";

const foodPaymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
    },

    items: [
      {
        menuItem: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "FoodMenuItem",
          required: true,
        },
        name: {
          type: String,
          required: true,
        },
        unitPrice: {
          type: Number,
          required: true,
          min: 0,
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        subtotal: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    notes: {
      type: String,
      default: "",
      maxlength: 100,
    },

    status: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Expired"],
      default: "Pending",
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    foodOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoodOrder",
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
      orderAmount: {
        type: Number,
        default: null,
      },
      orderStatus: {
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
      orderCreatedAt: {
        type: Date,
        default: null,
      },
      verifiedAt: {
        type: Date,
        default: null,
      },
      additionalSuccessfulPayments: [
        {
          cfPaymentId: {
            type: String,
            required: true,
          },
          paymentAmount: {
            type: Number,
            required: true,
            min: 0,
          },
          paymentCurrency: {
            type: String,
            required: true,
          },
          paymentStatus: {
            type: String,
            default: "SUCCESS",
          },
          recordedAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
      reconciliationStatus: {
        type: String,
        enum: ["Not Required", "Review Required", "Resolved"],
        default: "Not Required",
      },
      reconciliationNote: {
        type: String,
        default: "",
      },
      reconciliationUpdatedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  },
);

foodPaymentSchema.index({ user: 1, createdAt: -1 });

foodPaymentSchema.index(
  { "cashfree.orderId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      "cashfree.orderId": { $type: "string" },
    },
  },
);

const FoodPayment = mongoose.model("FoodPayment", foodPaymentSchema);

export default FoodPayment;
