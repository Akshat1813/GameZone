// import Station from "../models/Station.js";
import FoodOrder from "../models/FoodOrder.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import Session from "../models/Session.js";
// import Game from "../models/Game.js";

// Admin: retrieve aggregate booking analytics.
// Date filters apply to the session's scheduled date.
export const getBookingAnalytics = async ({ startDate, endDate } = {}) => {
  const match = {};

  if (startDate || endDate) {
    match.scheduledDate = {};

    if (startDate) {
      const parsedStartDate = new Date(startDate);

      if (Number.isNaN(parsedStartDate.getTime())) {
        throw new Error("Invalid start date");
      }

      match.scheduledDate.$gte = parsedStartDate;
    }

    if (endDate) {
      const parsedEndDate = new Date(endDate);

      if (Number.isNaN(parsedEndDate.getTime())) {
        throw new Error("Invalid end date");
      }

      match.scheduledDate.$lte = parsedEndDate;
    }

    if (
      match.scheduledDate.$gte &&
      match.scheduledDate.$lte &&
      match.scheduledDate.$gte > match.scheduledDate.$lte
    ) {
      throw new Error("Start date cannot be after end date");
    }
  }

  const [result] = await Session.aggregate([
    {
      $match: match,
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalBookings: { $sum: 1 },
              averageDurationInMinutes: {
                $avg: "$durationInMinutes",
              },
              totalScheduledMinutes: {
                $sum: "$durationInMinutes",
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalBookings: 1,
              averageDurationInMinutes: {
                $round: ["$averageDurationInMinutes", 2],
              },
              totalScheduledMinutes: 1,
            },
          },
        ],

        statusBreakdown: [
          {
            $group: {
              _id: "$sessionStatus",
              count: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              status: "$_id",
              count: 1,
            },
          },
          {
            $sort: {
              status: 1,
            },
          },
        ],
      },
    },
  ]);

  return {
    totalBookings: result?.summary?.[0]?.totalBookings || 0,
    averageDurationInMinutes:
      result?.summary?.[0]?.averageDurationInMinutes || 0,
    totalScheduledMinutes: result?.summary?.[0]?.totalScheduledMinutes || 0,
    statusBreakdown: result?.statusBreakdown || [],
    dateRange: {
      startDate: startDate || null,
      endDate: endDate || null,
      basedOn: "scheduledDate",
    },
  };
};

// Admin: retrieve revenue and payment analytics.
// Transaction date filters apply to the date money was recorded,
// not the session's scheduled date.
export const getRevenueAnalytics = async ({ startDate, endDate } = {}) => {
  const dateFilter = {};

  if (startDate) {
    const parsedStartDate = new Date(startDate);

    if (Number.isNaN(parsedStartDate.getTime())) {
      throw new Error("Invalid start date");
    }

    dateFilter.$gte = parsedStartDate;
  }

  if (endDate) {
    const parsedEndDate = new Date(endDate);

    if (Number.isNaN(parsedEndDate.getTime())) {
      throw new Error("Invalid end date");
    }

    dateFilter.$lte = parsedEndDate;
  }

  if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
    throw new Error("Start date cannot be after end date");
  }

  const hasDateFilter = Object.keys(dateFilter).length > 0;

  // 1. Aggregate recorded session collections and refunds.
  const sessionMatch = hasDateFilter
    ? { "paymentHistory.receivedAt": dateFilter }
    : {};

  const sessionTransactions = await Session.aggregate([
    {
      $unwind: "$paymentHistory",
    },
    {
      $match: sessionMatch,
    },
    {
      $group: {
        _id: "$paymentHistory.type",
        transactionCount: { $sum: 1 },
        totalAmount: { $sum: "$paymentHistory.amount" },
      },
    },
  ]);

  const transactionTotals = {
    bookingCollections: 0,
    foodCollections: 0,
    extensionCollections: 0,
    recordedRefunds: 0,
    bookingTransactionCount: 0,
    foodTransactionCount: 0,
    extensionTransactionCount: 0,
    refundTransactionCount: 0,
  };

  for (const transaction of sessionTransactions) {
    const amount = transaction.totalAmount || 0;
    const count = transaction.transactionCount || 0;

    switch (transaction._id) {
      case "booking":
        transactionTotals.bookingCollections = amount;
        transactionTotals.bookingTransactionCount = count;
        break;

      case "food":
        transactionTotals.foodCollections = amount;
        transactionTotals.foodTransactionCount = count;
        break;

      case "extension":
        transactionTotals.extensionCollections = amount;
        transactionTotals.extensionTransactionCount = count;
        break;

      case "refund":
        transactionTotals.recordedRefunds = amount;
        transactionTotals.refundTransactionCount = count;
        break;

      default:
        break;
    }
  }

  // 2. Aggregate additional successful Cashfree payments.
  // These payments are stored on PaymentAttempt, not Session.
  const additionalPaymentMatch = {
    "cashfree.additionalSuccessfulPayments.paymentStatus": "SUCCESS",
  };

  if (hasDateFilter) {
    additionalPaymentMatch["cashfree.additionalSuccessfulPayments.recordedAt"] =
      dateFilter;
  }

  const [additionalPaymentResult] = await PaymentAttempt.aggregate([
    {
      $unwind: "$cashfree.additionalSuccessfulPayments",
    },
    {
      $match: additionalPaymentMatch,
    },
    {
      $group: {
        _id: null,

        successfulPaymentCount: { $sum: 1 },

        successfulPaymentAmount: {
          $sum: "$cashfree.additionalSuccessfulPayments.paymentAmount",
        },

        refundedPaymentCount: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$cashfree.additionalSuccessfulPayments.refundStatus",
                  "Refunded",
                ],
              },
              1,
              0,
            ],
          },
        },

        refundedPaymentAmount: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$cashfree.additionalSuccessfulPayments.refundStatus",
                  "Refunded",
                ],
              },
              "$cashfree.additionalSuccessfulPayments.paymentAmount",
              0,
            ],
          },
        },

        refundInitiatedCount: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$cashfree.additionalSuccessfulPayments.refundStatus",
                  "Refund Initiated",
                ],
              },
              1,
              0,
            ],
          },
        },

        refundInitiatedAmount: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$cashfree.additionalSuccessfulPayments.refundStatus",
                  "Refund Initiated",
                ],
              },
              "$cashfree.additionalSuccessfulPayments.paymentAmount",
              0,
            ],
          },
        },
      },
    },
  ]);

  const additionalPayments = {
    successfulPaymentCount:
      additionalPaymentResult?.successfulPaymentCount || 0,

    successfulPaymentAmount:
      additionalPaymentResult?.successfulPaymentAmount || 0,

    refundedPaymentCount: additionalPaymentResult?.refundedPaymentCount || 0,

    refundedPaymentAmount: additionalPaymentResult?.refundedPaymentAmount || 0,

    refundInitiatedCount: additionalPaymentResult?.refundInitiatedCount || 0,

    refundInitiatedAmount: additionalPaymentResult?.refundInitiatedAmount || 0,
  };

  // 3. Find successful primary Cashfree payments for which
  // no Session was created because the reserved slot became unavailable.
  // These are not present in Session.paymentHistory.
  const unallocatedPaymentMatch = {
    status: "Paid",
    session: null,
    "cashfree.verifiedAt": { $ne: null },
  };

  if (hasDateFilter) {
    unallocatedPaymentMatch["cashfree.verifiedAt"] = dateFilter;
  }

  const [unallocatedPaymentResult] = await PaymentAttempt.aggregate([
    {
      $match: unallocatedPaymentMatch,
    },
    {
      $group: {
        _id: null,
        paymentCount: { $sum: 1 },
        totalAmount: { $sum: "$pricing.totalAmount" },
      },
    },
  ]);

  const unallocatedPayments = {
    count: unallocatedPaymentResult?.paymentCount || 0,
    amount: unallocatedPaymentResult?.totalAmount || 0,
  };

  // 4. Calculate current outstanding session balances.
  // This is a current snapshot and is intentionally not date-filtered.
  const [outstandingResult] = await Session.aggregate([
    {
      $match: {
        sessionStatus: { $in: ["Pending", "Active"] },
        "payment.status": "Pending",
        "payment.pendingAmount": { $gt: 0 },
      },
    },
    {
      $group: {
        _id: null,
        outstandingAmount: { $sum: "$payment.pendingAmount" },
        sessionsWithOutstandingBalance: { $sum: 1 },
      },
    },
  ]);

  const outstanding = {
    amount: outstandingResult?.outstandingAmount || 0,
    sessionCount: outstandingResult?.sessionsWithOutstandingBalance || 0,
  };

  // 5. Count payments requiring administrator reconciliation.
  const reconciliationMatch = {
    status: "Paid",
    "cashfree.reconciliationStatus": "Review Required",
  };

  if (hasDateFilter) {
    reconciliationMatch["cashfree.verifiedAt"] = dateFilter;
  }

  const reconciliationCount =
    await PaymentAttempt.countDocuments(reconciliationMatch);

  // 6. Calculate totals.
  const regularCollections =
    transactionTotals.bookingCollections +
    transactionTotals.foodCollections +
    transactionTotals.extensionCollections;

  const totalSuccessfulCollections =
    regularCollections +
    additionalPayments.successfulPaymentAmount +
    unallocatedPayments.amount;

  const totalRecordedRefunds =
    transactionTotals.recordedRefunds +
    additionalPayments.refundedPaymentAmount;

  const netAfterRecordedRefunds =
    totalSuccessfulCollections - totalRecordedRefunds;

  return {
    collections: {
      booking: transactionTotals.bookingCollections,
      food: transactionTotals.foodCollections,
      extensions: transactionTotals.extensionCollections,
      additionalCashfreePayments: additionalPayments.successfulPaymentAmount,
      unallocatedSuccessfulPayments: unallocatedPayments.amount,
      totalSuccessfulCollections,
    },

    refunds: {
      recordedSessionRefunds: transactionTotals.recordedRefunds,
      refundedAdditionalCashfreePayments:
        additionalPayments.refundedPaymentAmount,
      totalRecordedRefunds,
      additionalPaymentRefundsInitiated:
        additionalPayments.refundInitiatedAmount,
    },

    netAfterRecordedRefunds,

    transactionCounts: {
      booking: transactionTotals.bookingTransactionCount,
      food: transactionTotals.foodTransactionCount,
      extensions: transactionTotals.extensionTransactionCount,
      refunds: transactionTotals.refundTransactionCount,
      additionalCashfreePayments: additionalPayments.successfulPaymentCount,
      unallocatedSuccessfulPayments: unallocatedPayments.count,
    },

    outstanding,

    reconciliation: {
      attemptsRequiringReview: reconciliationCount,
      additionalPaymentRefundsInitiated:
        additionalPayments.refundInitiatedCount,
    },

    dateRange: {
      startDate: startDate || null,
      endDate: endDate || null,
      basedOn: "transactionRecordedAt",
      outstandingBasedOn: "currentBalance",
    },

    notes: [
      "Food collections are counted from Session.paymentHistory only to avoid double-counting FoodOrder amounts.",
      "Session refunds represent recorded refund entries and do not independently confirm that money was returned.",
      "Additional Cashfree payments are counted separately from primary booking payments.",
      "Unallocated successful payments are successful primary payments without a created booking session.",
      "Current outstanding balances are not restricted by the selected transaction date range.",
      "Additional Cashfree payment refund status is based on its stored reconciliation record.",
    ],
  };
};

// Admin: retrieve aggregate food order analytics.
// Date filters apply to the order creation date.
export const getFoodOrderAnalytics = async ({ startDate, endDate } = {}) => {
  const match = {};

  if (startDate || endDate) {
    match.createdAt = {};

    if (startDate) {
      const parsedStartDate = new Date(startDate);

      if (Number.isNaN(parsedStartDate.getTime())) {
        throw new Error("Invalid start date");
      }

      match.createdAt.$gte = parsedStartDate;
    }

    if (endDate) {
      const parsedEndDate = new Date(endDate);

      if (Number.isNaN(parsedEndDate.getTime())) {
        throw new Error("Invalid end date");
      }

      match.createdAt.$lte = parsedEndDate;
    }

    if (
      match.createdAt.$gte &&
      match.createdAt.$lte &&
      match.createdAt.$gte > match.createdAt.$lte
    ) {
      throw new Error("Start date cannot be after end date");
    }
  }

  const [result] = await FoodOrder.aggregate([
    {
      $match: match,
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,

              totalOrders: { $sum: 1 },

              totalOrderValue: {
                $sum: "$totalAmount",
              },

              averageOrderValue: {
                $avg: "$totalAmount",
              },

              cancelledOrders: {
                $sum: {
                  $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0],
                },
              },

              cancelledOrderValue: {
                $sum: {
                  $cond: [{ $eq: ["$status", "Cancelled"] }, "$totalAmount", 0],
                },
              },

              nonCancelledOrderValue: {
                $sum: {
                  $cond: [{ $ne: ["$status", "Cancelled"] }, "$totalAmount", 0],
                },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalOrders: 1,
              totalOrderValue: 1,
              averageOrderValue: {
                $round: ["$averageOrderValue", 2],
              },
              cancelledOrders: 1,
              cancelledOrderValue: 1,
              nonCancelledOrderValue: 1,
            },
          },
        ],

        orderStatusBreakdown: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              orderValue: { $sum: "$totalAmount" },
            },
          },
          {
            $project: {
              _id: 0,
              status: "$_id",
              count: 1,
              orderValue: 1,
            },
          },
          {
            $sort: {
              status: 1,
            },
          },
        ],

        paymentStatusBreakdown: [
          {
            $group: {
              _id: "$payment.status",
              count: { $sum: 1 },
              orderValue: { $sum: "$totalAmount" },
              paidAmount: { $sum: "$payment.paidAmount" },
            },
          },
          {
            $project: {
              _id: 0,
              status: "$_id",
              count: 1,
              orderValue: 1,
              paidAmount: 1,
            },
          },
          {
            $sort: {
              status: 1,
            },
          },
        ],

        popularItems: [
          {
            $match: {
              status: { $ne: "Cancelled" },
            },
          },
          {
            $unwind: "$items",
          },
          {
            $group: {
              _id: "$items.name",
              quantitySold: {
                $sum: "$items.quantity",
              },
              totalItemValue: {
                $sum: "$items.subtotal",
              },
              orderCount: {
                $sum: 1,
              },
            },
          },
          {
            $project: {
              _id: 0,
              itemName: "$_id",
              quantitySold: 1,
              totalItemValue: 1,
              orderCount: 1,
            },
          },
          {
            $sort: {
              quantitySold: -1,
              totalItemValue: -1,
            },
          },
          {
            $limit: 5,
          },
        ],
      },
    },
  ]);

  const summary = result?.summary?.[0] || {};

  return {
    summary: {
      totalOrders: summary.totalOrders || 0,
      totalOrderValue: summary.totalOrderValue || 0,
      averageOrderValue: summary.averageOrderValue || 0,
      cancelledOrders: summary.cancelledOrders || 0,
      cancelledOrderValue: summary.cancelledOrderValue || 0,
      nonCancelledOrderValue: summary.nonCancelledOrderValue || 0,
    },

    orderStatusBreakdown: result?.orderStatusBreakdown || [],

    paymentStatusBreakdown: result?.paymentStatusBreakdown || [],

    popularItems: result?.popularItems || [],

    dateRange: {
      startDate: startDate || null,
      endDate: endDate || null,
      basedOn: "createdAt",
    },

    notes: [
      "Order value represents the value of food orders, not necessarily money collected.",
      "Payment status breakdown includes the recorded payment status of each order.",
      "Cancelled orders are excluded from the popular-items ranking.",
      "Food collections are tracked separately in revenue analytics to avoid double-counting.",
    ],
  };
};

// Admin: retrieve station booking-utilization analytics.
// Utilization is based on booked hours, not actual physical usage.

// Admin: retrieve station booking-utilization analytics.
// Utilization is based on booked hours, not actual physical usage.
export const getStationUtilizationAnalytics = async ({
  startDate,
  endDate,
} = {}) => {
  const now = new Date();

  const rangeEnd = endDate ? new Date(endDate) : now;
  const rangeStart = startDate
    ? new Date(startDate)
    : new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
    throw new Error("Invalid date range");
  }

  if (rangeStart > rangeEnd) {
    throw new Error("Start date cannot be after end date");
  }

  const operatingHoursPerDay = 14;
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  // Count calendar days touched by the requested date range.
  const startDay = new Date(rangeStart);
  startDay.setHours(0, 0, 0, 0);

  const endDay = new Date(rangeEnd);
  endDay.setHours(0, 0, 0, 0);

  const totalDays = Math.floor((endDay - startDay) / millisecondsPerDay) + 1;

  const operatingHoursPerStation = totalDays * operatingHoursPerDay;

  // Reuse the existing station service.
  const { getAllStationsService } = await import("./stationService.js");
  const stations = await getAllStationsService();

  const stationAnalytics = await Session.aggregate([
    {
      $match: {
        scheduledDate: {
          $gte: rangeStart,
          $lte: rangeEnd,
        },
        sessionStatus: {
          $in: ["Pending", "Active", "Completed"],
        },
      },
    },
    {
      $group: {
        _id: "$station",
        totalSessions: { $sum: 1 },
        totalBookedMinutes: {
          $sum: "$durationInMinutes",
        },
        averageSessionMinutes: {
          $avg: "$durationInMinutes",
        },
      },
    },
    {
      $project: {
        _id: 1,
        totalSessions: 1,
        totalBookedHours: {
          $round: [{ $divide: ["$totalBookedMinutes", 60] }, 2],
        },
        averageSessionMinutes: {
          $round: ["$averageSessionMinutes", 2],
        },
      },
    },
  ]);

  const analyticsMap = new Map(
    stationAnalytics.map((item) => [String(item._id), item]),
  );

  // Maintenance and inactive stations are excluded from operating capacity.
  const operationalStatuses = ["Available", "Occupied"];

  const stationResults = stations.map((station) => {
    const analytics = analyticsMap.get(String(station._id));

    const totalSessions = analytics?.totalSessions || 0;
    const totalBookedHours = analytics?.totalBookedHours || 0;

    const isOperational = operationalStatuses.includes(station.status);

    const utilizationPercentage =
      isOperational && operatingHoursPerStation > 0
        ? Number(
            ((totalBookedHours / operatingHoursPerStation) * 100).toFixed(2),
          )
        : null;

    return {
      stationNumber: station.stationNumber,
      stationName: station.name,
      platform: station.platform?.name || "Unknown",
      status: station.status,
      totalSessions,
      totalBookedHours,
      averageSessionMinutes: analytics?.averageSessionMinutes || 0,
      utilizationPercentage,
      includedInOperatingCapacity: isOperational,
    };
  });

  stationResults.sort((a, b) => {
    if (a.utilizationPercentage === null) return 1;
    if (b.utilizationPercentage === null) return -1;

    return b.utilizationPercentage - a.utilizationPercentage;
  });

  const operationalStations = stationResults.filter(
    (station) => station.includedInOperatingCapacity,
  );

  const totalSessions = operationalStations.reduce(
    (sum, station) => sum + station.totalSessions,
    0,
  );

  const totalBookedHours = operationalStations.reduce(
    (sum, station) => sum + station.totalBookedHours,
    0,
  );

  const totalStationOperatingHours =
    operatingHoursPerStation * operationalStations.length;

  const overallUtilization =
    totalStationOperatingHours > 0
      ? Number(
          ((totalBookedHours / totalStationOperatingHours) * 100).toFixed(2),
        )
      : 0;

  return {
    summary: {
      totalStations: stations.length,
      capacityEligibleStations: operationalStations.length,
      totalSessions,
      totalBookedHours: Number(totalBookedHours.toFixed(2)),
      operatingHoursPerDay,
      totalDays,
      totalStationOperatingHours,
      overallUtilizationPercentage: overallUtilization,
    },

    stations: stationResults,

    dateRange: {
      startDate: rangeStart,
      endDate: rangeEnd,
      basedOn: "scheduledDate",
    },

    notes: [
      "Utilization represents booked time, not verified physical usage.",
      "Pending, Active, and Completed sessions are included.",
      "Cancelled and No Show sessions are excluded.",
      "Operating hours are assumed to be 9 AM to 11 PM every day.",
      "Only Available and Occupied stations are included in operating capacity.",
      "Maintenance and Inactive stations remain visible but have no utilization percentage.",
      "Extensions are included through the updated session duration.",
      "Capacity uses calendar days touched by the date range; partial days are not prorated.",
      "Station closures and maintenance periods within the selected date range are not individually accounted for.",
    ],
  };
};

// Admin: retrieve game popularity and booking analytics.

export const getGameAnalytics = async ({ startDate, endDate } = {}) => {
  const now = new Date();

  const rangeEnd = endDate ? new Date(endDate) : now;
  const rangeStart = startDate
    ? new Date(startDate)
    : new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
    throw new Error("Invalid date range");
  }

  if (rangeStart > rangeEnd) {
    throw new Error("Start date cannot be after end date");
  }

  const { getAllGamesService } = await import("./gameService.js");
  const games = await getAllGamesService();

  const sessionMatch = {
    scheduledDate: {
      $gte: rangeStart,
      $lte: rangeEnd,
    },
    sessionStatus: {
      $in: ["Pending", "Active", "Completed"],
    },
  };

  const gameAnalytics = await Session.aggregate([
    {
      $match: sessionMatch,
    },
    {
      $group: {
        _id: "$games",
        totalBookings: { $sum: 1 },
        totalBookedMinutes: { $sum: "$durationInMinutes" },
        averageSessionMinutes: { $avg: "$durationInMinutes" },
      },
    },
    {
      $project: {
        _id: 1,
        totalBookings: 1,
        totalBookedHours: {
          $round: [{ $divide: ["$totalBookedMinutes", 60] }, 2],
        },
        averageSessionMinutes: {
          $round: ["$averageSessionMinutes", 2],
        },
      },
    },
  ]);

  const analyticsMap = new Map(
    gameAnalytics.map((item) => [String(item._id), item]),
  );

  const gameResults = games
    .filter((game) => !game.isDeleted)
    .map((game) => {
      const analytics = analyticsMap.get(String(game._id));

      return {
        gameName: game.name,
        genres: game.genre || [],
        platforms: (game.platforms || []).map((platform) => platform.name),
        available: game.available,
        totalBookings: analytics?.totalBookings || 0,
        totalBookedHours: analytics?.totalBookedHours || 0,
        averageSessionMinutes: analytics?.averageSessionMinutes || 0,
      };
    });

  gameResults.sort(
    (a, b) =>
      b.totalBookings - a.totalBookings ||
      b.totalBookedHours - a.totalBookedHours,
  );

  const bookedGames = gameResults.filter((game) => game.totalBookings > 0);

  const unbookedGames = gameResults
    .filter((game) => game.totalBookings === 0)
    .map((game) => game.gameName);

  const totalBookings = gameResults.reduce(
    (sum, game) => sum + game.totalBookings,
    0,
  );

  const totalBookedHours = gameResults.reduce(
    (sum, game) => sum + game.totalBookedHours,
    0,
  );

  // Group bookings by the actual platform of the booked station.
  const platformBreakdown = await Session.aggregate([
    {
      $match: sessionMatch,
    },
    {
      $lookup: {
        from: "stations",
        localField: "station",
        foreignField: "_id",
        as: "stationData",
      },
    },
    {
      $unwind: {
        path: "$stationData",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: "platforms",
        localField: "stationData.platform",
        foreignField: "_id",
        as: "platformData",
      },
    },
    {
      $unwind: {
        path: "$platformData",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $group: {
        _id: {
          $ifNull: ["$platformData.name", "Unknown"],
        },
        totalBookings: { $sum: 1 },
        totalBookedMinutes: { $sum: "$durationInMinutes" },
      },
    },
    {
      $project: {
        _id: 0,
        platform: "$_id",
        totalBookings: 1,
        totalBookedHours: {
          $round: [{ $divide: ["$totalBookedMinutes", 60] }, 2],
        },
      },
    },
    {
      $sort: {
        totalBookings: -1,
      },
    },
  ]);

  return {
    summary: {
      totalGames: gameResults.length,
      availableGames: gameResults.filter((game) => game.available).length,
      unavailableGames: gameResults.filter((game) => !game.available).length,
      bookedGames: bookedGames.length,
      unbookedGames: unbookedGames.length,
      totalBookings,
      totalBookedHours: Number(totalBookedHours.toFixed(2)),
    },

    popularGames: bookedGames,
    unbookedGames,
    platformBreakdown,

    dateRange: {
      startDate: rangeStart,
      endDate: rangeEnd,
      basedOn: "scheduledDate",
    },

    notes: [
      "Only Pending, Active, and Completed sessions are included.",
      "Cancelled and No Show sessions are excluded.",
      "Platform breakdown is based on the actual platform of the station used for each session.",
      "Sessions with missing station or platform references are grouped under Unknown.",
      "Unbooked games are based on the current non-deleted game catalogue.",
      "Unavailable games can still appear if they have historical bookings in the selected period.",
    ],
  };
};

