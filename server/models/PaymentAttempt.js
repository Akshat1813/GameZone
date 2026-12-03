import mongoose from "mongoose";

const paymentAttemptAccessorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      enum: ["VR Headset", "Racing Wheel"],
    },
    hourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    halfHourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const paymentAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    station: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Station",
      required: true,
    },
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Game",
      required: true,
    },

    scheduledDate: {
      type: Date,
      required: true,
    },
    durationInMinutes: {
      type: Number,
      required: true,
      enum: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360],
    },

    hourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    halfHourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    halfCostPerController: {
      type: Number,
      required: true,
      min: 0,
    },
    fullCostPerController: {
      type: Number,
      required: true,
      min: 0,
    },

    accessories: {
      type: [paymentAttemptAccessorySchema],
      default: [],
    },
    extraControllers: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    },

    pricing: {
      gamingAmount: {
        type: Number,
        required: true,
        min: 0,
      },
      accessoryAmount: {
        type: Number,
        default: 0,
        min: 0,
      },
      discount: {
        type: Number,
        default: 0,
        min: 0,
      },
      foodAmount: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalAmount: {
        type: Number,
        required: true,
        min: 0,
      },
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
          refundStatus: {
            type: String,
            enum: ["Not Initiated", "Refund Initiated", "Refunded"],
            default: "Not Initiated",
          },
          refundConfirmedAt: {
            type: Date,
            default: null,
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

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

paymentAttemptSchema.index({ user: 1, createdAt: -1 });
paymentAttemptSchema.index({ station: 1, scheduledDate: 1, status: 1 });
paymentAttemptSchema.index(
  { "cashfree.orderId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      "cashfree.orderId": { $type: "string" },
    },
  },
);

const PaymentAttempt = mongoose.model("PaymentAttempt", paymentAttemptSchema);

export default PaymentAttempt;
