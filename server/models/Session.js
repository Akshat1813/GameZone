import mongoose from "mongoose";

const sessionAccessorySchema = new mongoose.Schema(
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

const sessionSchema = new mongoose.Schema(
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
    games: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Game",
      required: true,
    },

    scheduledDate: {
      type: Date,
      required: true,
    },
    actualStartTime: {
      type: Date,
      default: null,
    },
    actualEndTime: {
      type: Date,
      default: null,
    },

    reminderEmailSent: {
      type: Boolean,
      default: false,
    },
    durationInMinutes: {
      type: Number,
      required: true,
      enum: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360],
    },

    otp: {
      startOtp: {
        type: String,
        default: null,
      },
      startOtpExpiresAt: {
        type: Date,
        default: null,
      },
      endOtpExpiresAt: {
        type: Date,
        default: null,
      },
      startOtpLastSentAt: {
        type: Date,
        default: null,
      },
      endOtpLastSentAt: {
        type: Date,
        default: null,
      },
      endOtp: {
        type: String,
        default: null,
      },
      startVerified: {
        type: Boolean,
        default: false,
      },
      endVerified: {
        type: Boolean,
        default: false,
      },
    },

    hourlyRate: {
      type: Number,
      required: true,
    },
    halfHourlyRate: {
      type: Number,
      required: true,
    },
    halfCostPerController: {
      type: Number,
      required: true,
    },
    fullCostPerController: {
      type: Number,
      required: true,
    },

    accessories: {
      type: [sessionAccessorySchema],
      default: [],
    },

    payment: {
      gamingAmount: {
        type: Number,
        required: true,
      },
      accessoryAmount: {
        type: Number,
        default: 0,
      },
      discount: {
        type: Number,
        default: 0,
      },
      foodAmount: {
        type: Number,
        default: 0,
      },
      totalAmount: {
        type: Number,
        required: true,
      },
      paidAmount: {
        type: Number,
        required: true,
      },
      pendingAmount: {
        type: Number,
        required: true,
      },
      status: {
        type: String,
        enum: ["Pending", "Paid", "Refunded"],
        default: "Pending",
      },
      receivedAt: {
        type: Date,
        default: null,
      },
      paymentMode: {
        type: String,
        enum: ["Online", "At Lounge"],
        default: "At Lounge",
      },
      paymentMethod: {
        type: String,
        enum: ["Cash", "Card", "UPI", "Wallet", "Net Banking", "Other"],
        default: "Cash",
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

        // Duplicate successful payments requiring reconciliation.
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

        // Overall duplicate-payment reconciliation status.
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

    sessionStatus: {
      type: String,
      enum: ["Pending", "Active", "Completed", "Cancelled", "No Show"],
      default: "Pending",
    },

    extensions: [
      {
        minutes: {
          type: Number,
          enum: [30, 60, 90, 120],
          required: true,
        },
        amount: {
          type: Number,
          required: true,
        },
        accessoryAmount: {
          type: Number,
          default: 0,
        },
        paid: {
          type: Boolean,
          default: false,
        },
        receivedAt: {
          type: Date,
          default: null,
        },
        extendedAt: {
          type: Date,
          default: Date.now,
        },
        approvedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      },
    ],

    notes: {
      type: String,
      default: "",
    },
    cancellationReason: {
      type: String,
      default: "",
      trim: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    startedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    endedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    paymentHistory: [
      {
        amount: {
          type: Number,
          required: true,
        },
        paymentMethod: {
          type: String,
          enum: ["Cash", "Card", "UPI", "Wallet", "Net Banking", "Other"],
          default: "Cash",
        },
        paymentGateway: {
          type: String,
          enum: ["Cashfree"],
          default: null,
        },
        gatewayOrderId: {
          type: String,
          default: null,
        },
        gatewayPaymentId: {
          type: String,
          default: null,
        },
        type: {
          type: String,
          enum: ["booking", "food", "extension", "refund"],
          required: true,
        },
        receivedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        receivedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    extraControllers: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

sessionSchema.index({
  user: 1,
});

sessionSchema.index({
  station: 1,
});

sessionSchema.index({
  sessionStatus: 1,
});

sessionSchema.index({
  scheduledDate: 1,
});

const Session = mongoose.model("Session", sessionSchema);

export default Session;
