import { sendEmail } from "./emailService.js";
import Station from "../models/Station.js";
import User from "../models/User.js";
import Game from "../models/Game.js";
import Session from "../models/Session.js";
import calculateSessionAmount from "../utils/calculateSessionAmount.js";
// import generateOTP from "../utils/generateOTP.js";
import { withTransaction } from "../utils/withTransaction.js";
import { createOtpDetails } from "../utils/createOtpDetails.js";
import { regenarateEndOtp, regenarateStartOtp } from "./otpService.js";
import FoodOrder from "../models/FoodOrder.js";
import Platform from "../models/Platform.js";
import PaymentAttempt from "../models/PaymentAttempt.js";

const hasStationBookingConflict = async ({
  stationId,
  requestedStart,
  requestedEnd,
  mongoSession = null,
}) => {
  const sessionQuery = Session.find({
    station: stationId,
    sessionStatus: {
      $in: ["Pending", "Active"],
    },
    $or: [
      { scheduledDate: { $lt: requestedEnd } },
      { actualStartTime: { $lt: requestedEnd } },
    ],
  }).select("scheduledDate actualStartTime durationInMinutes sessionStatus");

  const paymentAttemptQuery = PaymentAttempt.find({
    station: stationId,
    status: "Pending",
    expiresAt: { $gt: new Date() },
    scheduledDate: { $lt: requestedEnd },
  }).select("scheduledDate durationInMinutes");

  if (mongoSession) {
    sessionQuery.session(mongoSession);
    paymentAttemptQuery.session(mongoSession);
  }

  const [existingSessions, existingPaymentAttempts] = await Promise.all([
    sessionQuery,
    paymentAttemptQuery,
  ]);

  const hasSessionConflict = existingSessions.some((existingSession) => {
    const existingStart =
      existingSession.sessionStatus === "Active" &&
      existingSession.actualStartTime
        ? new Date(existingSession.actualStartTime)
        : new Date(existingSession.scheduledDate);

    const existingEnd = new Date(
      existingStart.getTime() + existingSession.durationInMinutes * 60 * 1000,
    );

    return existingStart < requestedEnd && existingEnd > requestedStart;
  });

  const hasPaymentAttemptConflict = existingPaymentAttempts.some((attempt) => {
    const attemptStart = new Date(attempt.scheduledDate);

    const attemptEnd = new Date(
      attemptStart.getTime() + attempt.durationInMinutes * 60 * 1000,
    );

    return attemptStart < requestedEnd && attemptEnd > requestedStart;
  });

  return hasSessionConflict || hasPaymentAttemptConflict;
};

export const checkStationAvailabilityService = async ({
  stationId,
  scheduledDate,
  durationInMinutes,
}) => {
  if (!stationId) {
    throw new Error("Station is required");
  }

  if (
    typeof scheduledDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(scheduledDate)
  ) {
    throw new Error("Invalid scheduled date");
  }

  const requestedStart = new Date(scheduledDate);

  if (Number.isNaN(requestedStart.getTime())) {
    throw new Error("Invalid scheduled date");
  }

  if (requestedStart <= new Date()) {
    throw new Error("Scheduled date must be in the future");
  }

  if (
    !Number.isInteger(durationInMinutes) ||
    durationInMinutes < 30 ||
    durationInMinutes > 360 ||
    durationInMinutes % 30 !== 0
  ) {
    throw new Error("Invalid session duration");
  }

  const station = await Station.findById(stationId).select(
    "name stationNumber status",
  );

  if (!station) {
    throw new Error("Station not found");
  }

  if (["Inactive", "Maintenance"].includes(station.status)) {
    return {
      available: false,
      station: station.name || `Station ${station.stationNumber}`,
      reason:
        station.status === "Maintenance"
          ? "This station is currently under maintenance."
          : "This station is currently inactive.",
    };
  }

  const requestedEnd = new Date(
    requestedStart.getTime() + durationInMinutes * 60 * 1000,
  );

  const hasConflict = await hasStationBookingConflict({
    stationId,
    requestedStart,
    requestedEnd,
  });

  return {
    available: !hasConflict,
    station: station.name || `Station ${station.stationNumber}`,
    reason: hasConflict
      ? "This station is already booked for the selected time slot."
      : "This station appears to be available for the selected time slot.",
  };
};

export const createSessionService = async (sessionData, userId) => {
  const {
    station: stationId,
    game,
    scheduledDate,
    durationInMinutes,
    paymentMethod = "Cash",
    paymentMode = "At Lounge",
    notes,
    payNow = false,
    extraControllers = 0,
    accessories = [],
  } = sessionData;

  if (!["Online", "At Lounge"].includes(paymentMode)) {
    throw new Error("Invalid payment mode");
  }
  if (!Array.isArray(accessories)) {
    throw new Error("Invalid accessories selection");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error("User not found");
  }

  const station = await Station.findById(stationId);
  if (!station) {
    throw new Error("Station not found");
  }

  if (station.status === "Inactive" || station.status === "Maintenance") {
    throw new Error(
      `Station is currently ${station.status === "Inactive" ? "Inactive" : "Under Maintenance"}. Please choose another station.`,
    );
  }

  const gameData = await Game.findById(game);
  if (!gameData) {
    throw new Error("Game not found");
  }

  const supportedPlatforms = gameData.platforms || [];

  const isPlatformSupported = supportedPlatforms.some((platform) =>
    platform.equals(station.platform),
  );

  if (!isPlatformSupported) {
    const platformData = await Platform.findById(station.platform).select(
      "name",
    );

    throw new Error(
      `${gameData.name} does not support ${platformData?.name || "this platform"}. Please choose a compatible game or station.`,
    );
  }

  if (extraControllers > 0 && extraControllers < 4) {
    if (extraControllers + 1 > gameData.localMultiplayer) {
      throw new Error(
        `Game ${gameData.name} does not support ${extraControllers + 1} controllers. Maximum supported is ${gameData.localMultiplayer}`,
      );
    }
  }

  if (new Date(scheduledDate) < new Date()) {
    throw new Error("Scheduled date cannot be in the past");
  }

  if (
    durationInMinutes < 30 ||
    durationInMinutes > 360 ||
    durationInMinutes % 30 !== 0
  ) {
    throw new Error("Invalid session duration");
  }

  const requestedStart = new Date(scheduledDate);

  const requestedEnd = new Date(
    requestedStart.getTime() + durationInMinutes * 60 * 1000,
  );

  const createdSessionId = await withTransaction(async (mongoSession) => {
    // Atomically lock the station document for this transaction.
    const lockedStation = await Station.findOneAndUpdate(
      {
        _id: stationId,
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

    if (!lockedStation) {
      throw new Error(
        "Station is no longer available. Please choose another station.",
      );
    }

    const hasConflict = await hasStationBookingConflict({
      stationId,
      requestedStart,
      requestedEnd,
      mongoSession,
    });

    if (hasConflict) {
      throw new Error(
        "This station is already booked for the selected time slot. Please choose another time or station.",
      );
    }

    const hoursPlayed = Math.floor(durationInMinutes / 60);
    const halfHoursPlayed = durationInMinutes % 60 !== 0 ? 1 : 0;

    // Calculate the existing station + controller charges.
    const baseGamingAmount = calculateSessionAmount(
      hoursPlayed,
      halfHoursPlayed,
      lockedStation.hourlyRate,
      lockedStation.halfHourlyRate,
      extraControllers,
      lockedStation.halfCostPerController,
      lockedStation.fullCostPerController,
    );

    // Validate selected accessories against the locked station configuration.
    const selectedAccessoryNames = new Set();

    const accessorySnapshots = accessories.map((requestedAccessory) => {
      if (
        typeof requestedAccessory !== "string" ||
        !["VR Headset", "Racing Wheel"].includes(requestedAccessory)
      ) {
        throw new Error("Invalid accessory selection");
      }

      const name = requestedAccessory;

      if (selectedAccessoryNames.has(name)) {
        throw new Error(`Duplicate accessory selected: ${name}`);
      }

      selectedAccessoryNames.add(name);

      // Validate that the selected game supports this accessory.
      if (!(gameData.supportedAccessories || []).includes(name)) {
        throw new Error(`${gameData.name} does not support the ${name}.`);
      }

      const availableAccessory = (lockedStation.accessories || []).find(
        (accessory) => accessory.name === name,
      );

      if (!availableAccessory) {
        throw new Error(`${name} is not available on this station`);
      }

      const hourlyRate = Number(availableAccessory.hourlyRate);
      const halfHourlyRate = Number(availableAccessory.halfHourlyRate);

      if (
        !Number.isFinite(hourlyRate) ||
        hourlyRate < 0 ||
        !Number.isFinite(halfHourlyRate) ||
        halfHourlyRate < 0
      ) {
        throw new Error(`${name} has invalid rental pricing`);
      }

      const amount =
        hoursPlayed * hourlyRate + halfHoursPlayed * halfHourlyRate;

      return {
        name,
        hourlyRate,
        halfHourlyRate,
        amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      };
    });

    const accessoryAmount =
      Math.round(
        (accessorySnapshots.reduce(
          (total, accessory) => total + accessory.amount,
          0,
        ) +
          Number.EPSILON) *
          100,
      ) / 100;

    // Keep station + extra controller charges separate from accessories.
    const gamingAmount = baseGamingAmount;

    // Total includes all charge components.
    const foodAmount = 0;
    const discount = 0;

    const totalAmount = gamingAmount + accessoryAmount;
    if (totalAmount < 0) {
      throw new Error("Total amount cannot be negative");
    }

    const [session] = await Session.create(
      [
        {
          user: userId,
          station: stationId,
          games: game,
          scheduledDate,
          durationInMinutes,
          hourlyRate: lockedStation.hourlyRate,
          halfHourlyRate: lockedStation.halfHourlyRate,
          halfCostPerController: lockedStation.halfCostPerController,
          fullCostPerController: lockedStation.fullCostPerController,
          notes: notes || "",
          extraControllers: extraControllers || 0,

          // Save the selected accessories with locked rates and amounts.
          accessories: accessorySnapshots,

          payment: {
            gamingAmount,
            accessoryAmount,
            discount,
            foodAmount,
            totalAmount,
            paidAmount: 0,
            pendingAmount: totalAmount,
            status: "Pending",
            paymentMode,
            paymentMethod: "Cash",
            receivedAt: null,
          },

          otp: {
            startOtp: null,
            startVerified: false,
            endOtp: null,
            endVerified: false,
          },

          sessionStatus: "Pending",
          createdBy: userId,
        },
      ],
      {
        session: mongoSession,
      },
    );

    return session._id;
  });

  const createdSession = await Session.findById(createdSessionId)
    .populate("user", "name email phone")
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: { path: "platform", select: "name" },
    })
    .populate({
      path: "games",
      populate: { path: "platforms", select: "name" },
    });
  const scheduledDateIST = `${new Date(
    createdSession.scheduledDate,
  ).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  })} IST`;
  try {
    await sendEmail({
      to: createdSession.user.email,
      subject: "Your GameZone booking is confirmed!",
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
        <h1 style="color: #c7ff39;">Booking Confirmed!</h1>
        <p>Hi ${createdSession.user.name},</p>
        <p>Your gaming session has been successfully booked.</p>
        <h3 style="color: #c7ff39;">Booking Details</h3>
        <p><strong>Station:</strong> ${createdSession.station.name || createdSession.station.stationNumber}</p>
        <p><strong>Game:</strong> ${createdSession.games.name}</p>
        <p><strong>Scheduled Date & Time:</strong> ${scheduledDateIST}</p>
        <p><strong>Duration:</strong> ${createdSession.durationInMinutes / 60} hour(s)</p>
        <p><strong>Payment Mode:</strong> ${createdSession.payment?.paymentMode || "At Lounge"}</p>
        <p><strong>Total Amount:</strong> ₹${createdSession.payment.totalAmount}</p>
        <p style="color: #c7ff39; font-weight: bold;">Get ready to play!</p>
        <p style="color: #999999;">The GameZone Team</p>
      </div>
    `,
      text: `Hi ${createdSession.user.name}, your GameZone booking has been confirmed. Game: ${createdSession.games.name}. Scheduled: ${scheduledDateIST}. Duration: ${createdSession.durationInMinutes} minutes. Total: ₹${createdSession.payment.totalAmount}.`,
    });
  } catch (emailError) {
    console.error("Booking confirmation email failed:", emailError.message);
  }

  return createdSession;
};

export const createPaymentAttemptService = async (sessionData, userId) => {
  const {
    station: stationId,
    game,
    scheduledDate,
    durationInMinutes,
    notes,
    paymentMode,
    extraControllers = 0,
    accessories = [],
  } = sessionData;

  if (paymentMode !== "Online") {
    throw new Error("Invalid payment mode for online booking.");
  }

  if (typeof notes === "string" && notes.length > 100) {
    throw new Error("Notes cannot exceed 100 characters.");
  }

  if (
    typeof scheduledDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(scheduledDate)
  ) {
    throw new Error("Invalid scheduled date");
  }

  const requestedStart = new Date(scheduledDate);

  if (Number.isNaN(requestedStart.getTime())) {
    throw new Error("Invalid scheduled date");
  }

  if (requestedStart < new Date()) {
    throw new Error("Scheduled date cannot be in the past");
  }

  if (
    !Number.isInteger(durationInMinutes) ||
    durationInMinutes < 30 ||
    durationInMinutes > 360 ||
    durationInMinutes % 30 !== 0
  ) {
    throw new Error("Invalid session duration");
  }

  if (!Array.isArray(accessories)) {
    throw new Error("Invalid accessories selection");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error("User not found");
  }

  const station = await Station.findById(stationId);
  if (!station) {
    throw new Error("Station not found");
  }

  if (station.status === "Inactive" || station.status === "Maintenance") {
    throw new Error(
      `Station is currently ${station.status === "Inactive" ? "Inactive" : "Under Maintenance"}. Please choose another station.`,
    );
  }

  const gameData = await Game.findById(game);
  if (!gameData) {
    throw new Error("Game not found");
  }

  const supportedPlatforms =
    gameData.platforms?.length > 0
      ? gameData.platforms
      : gameData.platform
        ? [gameData.platform]
        : [];

  const isPlatformSupported = supportedPlatforms.some((platform) =>
    platform.equals(station.platform),
  );

  if (!isPlatformSupported) {
    const platformData = await Platform.findById(station.platform).select(
      "name",
    );

    throw new Error(
      `${gameData.name} does not support ${platformData?.name || "this platform"}. Please choose a compatible game or station.`,
    );
  }

  if (
    !Number.isInteger(extraControllers) ||
    extraControllers < 0 ||
    extraControllers > 3
  ) {
    throw new Error("Invalid extra controllers selection");
  }

  if (extraControllers > 0 && extraControllers < 4) {
    if (extraControllers + 1 > gameData.localMultiplayer) {
      throw new Error(
        `Game ${gameData.name} does not support ${extraControllers + 1} controllers. Maximum supported is ${gameData.localMultiplayer}`,
      );
    }
  }

  const requestedEnd = new Date(
    requestedStart.getTime() + durationInMinutes * 60 * 1000,
  );

  const createdAttemptId = await withTransaction(async (mongoSession) => {
    const lockedStation = await Station.findOneAndUpdate(
      {
        _id: stationId,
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

    if (!lockedStation) {
      throw new Error(
        "Station is no longer available. Please choose another station.",
      );
    }

    const hasConflict = await hasStationBookingConflict({
      stationId,
      requestedStart,
      requestedEnd,
      mongoSession,
    });

    if (hasConflict) {
      throw new Error(
        "This station is already booked for the selected time slot. Please choose another time or station.",
      );
    }

    const hoursPlayed = Math.floor(durationInMinutes / 60);
    const halfHoursPlayed = durationInMinutes % 60 !== 0 ? 1 : 0;

    const gamingAmount = calculateSessionAmount(
      hoursPlayed,
      halfHoursPlayed,
      lockedStation.hourlyRate,
      lockedStation.halfHourlyRate,
      extraControllers,
      lockedStation.halfCostPerController,
      lockedStation.fullCostPerController,
    );

    const selectedAccessoryNames = new Set();

    const accessorySnapshots = accessories.map((requestedAccessory) => {
      if (
        typeof requestedAccessory !== "string" ||
        !["VR Headset", "Racing Wheel"].includes(requestedAccessory)
      ) {
        throw new Error("Invalid accessory selection");
      }

      const name = requestedAccessory;

      if (selectedAccessoryNames.has(name)) {
        throw new Error(`Duplicate accessory selected: ${name}`);
      }

      selectedAccessoryNames.add(name);

      const availableAccessory = (lockedStation.accessories || []).find(
        (accessory) => accessory.name === name,
      );

      if (!availableAccessory) {
        throw new Error(`${name} is not available on this station`);
      }

      const hourlyRate = Number(availableAccessory.hourlyRate);
      const halfHourlyRate = Number(availableAccessory.halfHourlyRate);

      if (
        !Number.isFinite(hourlyRate) ||
        hourlyRate < 0 ||
        !Number.isFinite(halfHourlyRate) ||
        halfHourlyRate < 0
      ) {
        throw new Error(`${name} has invalid rental pricing`);
      }

      const amount =
        hoursPlayed * hourlyRate + halfHoursPlayed * halfHourlyRate;

      return {
        name,
        hourlyRate,
        halfHourlyRate,
        amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      };
    });

    const accessoryAmount =
      Math.round(
        (accessorySnapshots.reduce(
          (total, accessory) => total + accessory.amount,
          0,
        ) +
          Number.EPSILON) *
          100,
      ) / 100;

    const discount = 0;
    const foodAmount = 0;
    const totalAmount = gamingAmount + accessoryAmount;

    if (!Number.isFinite(totalAmount) || gamingAmount < 0 || totalAmount < 0) {
      throw new Error("Invalid booking amount");
    }

    const [attempt] = await PaymentAttempt.create(
      [
        {
          user: userId,
          station: stationId,
          game,
          scheduledDate: requestedStart,
          durationInMinutes,
          hourlyRate: lockedStation.hourlyRate,
          halfHourlyRate: lockedStation.halfHourlyRate,
          halfCostPerController: lockedStation.halfCostPerController,
          fullCostPerController: lockedStation.fullCostPerController,
          notes: notes || "",
          extraControllers: extraControllers || 0,
          accessories: accessorySnapshots,
          pricing: {
            gamingAmount,
            accessoryAmount,
            discount,
            foodAmount,
            totalAmount,
          },
          status: "Pending",
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      ],
      {
        session: mongoSession,
      },
    );

    return attempt._id;
  });

  return await PaymentAttempt.findById(createdAttemptId)
    .populate("user", "name email phone")
    .populate("station", "stationNumber name platform")
    .populate("game", "name");
};

export const updatePaymentService = async (
  sessionId,
  { paymentType, paymentMethod },
  adminId,
) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);

    if (!session) {
      throw new Error("Session not found");
    }

    if (["Completed", "Cancelled", "No Show"].includes(session.sessionStatus)) {
      throw new Error(
        `Cannot update payment for a ${session.sessionStatus} session`,
      );
    }

    if (!["booking", "extension", "food"].includes(paymentType)) {
      throw new Error("Invalid payment type");
    }

    const now = new Date();

    const roundMoney = (amount) =>
      Math.round((amount + Number.EPSILON) * 100) / 100;

    const generateStartOtp = () => {
      const startOtpDetails = createOtpDetails();

      session.otp.startOtp = startOtpDetails.otp;
      session.otp.startOtpExpiresAt = startOtpDetails.expiresAt;
      session.otp.startOtpLastSentAt = startOtpDetails.sentAt;
      session.otp.startVerified = false;
    };

    const generateEndOtp = () => {
      const endOtpDetails = createOtpDetails();

      session.otp.endOtp = endOtpDetails.otp;
      session.otp.endOtpExpiresAt = endOtpDetails.expiresAt;
      session.otp.endOtpLastSentAt = endOtpDetails.sentAt;
      session.otp.endVerified = false;
    };

    const updatePaymentStatus = () => {
      session.payment.pendingAmount = roundMoney(
        Math.max(0, session.payment.pendingAmount),
      );

      session.payment.paidAmount = roundMoney(session.payment.paidAmount);

      session.payment.status =
        session.payment.pendingAmount === 0 ? "Paid" : "Pending";
    };

    if (session.sessionStatus === "Pending") {
      if (paymentType !== "booking") {
        throw new Error(
          "Only booking payment can be collected for a pending session",
        );
      }

      if (session.payment.status === "Pending") {
        const amountToCollect = roundMoney(
          Number(session.payment.pendingAmount || 0),
        );

        if (amountToCollect <= 0) {
          throw new Error("No pending booking payment found");
        }

        session.payment.paidAmount = roundMoney(
          Number(session.payment.paidAmount || 0) + amountToCollect,
        );

        session.payment.pendingAmount = 0;
        session.payment.paymentMethod = paymentMethod;
        session.payment.receivedAt = now;

        session.paymentHistory.push({
          type: "booking",
          amount: amountToCollect,
          receivedBy: adminId,
          receivedAt: now,
          paymentMethod,
        });

        updatePaymentStatus();
      } else if (session.payment.status !== "Paid") {
        throw new Error("Booking payment cannot be collected");
      }

      generateStartOtp();

      await session.save({ session: mongoSession });
    } else if (session.sessionStatus === "Active") {
      if (paymentType === "food") {
        // Find all unpaid, non-cancelled food orders for this session.
        const pendingFoodOrders = await FoodOrder.find({
          session: session._id,
          status: { $ne: "Cancelled" },
          "payment.status": "Pending",
        }).session(mongoSession);

        if (pendingFoodOrders.length === 0) {
          throw new Error("No pending food payments found");
        }

        const totalFoodAmount = roundMoney(
          pendingFoodOrders.reduce((total, order) => {
            const outstandingAmount =
              Number(order.totalAmount || 0) -
              Number(order.payment?.paidAmount || 0);

            return total + outstandingAmount;
          }, 0),
        );

        if (totalFoodAmount <= 0) {
          throw new Error("No outstanding food payment amount found");
        }

        if (totalFoodAmount > Number(session.payment.pendingAmount || 0)) {
          throw new Error(
            "Food payment amount exceeds the session's pending balance",
          );
        }

        // Mark each outstanding food order as paid.
        for (const order of pendingFoodOrders) {
          order.payment.status = "Paid";
          order.payment.paidAmount = order.totalAmount;
          order.payment.paymentMethod = paymentMethod;
          order.payment.receivedAt = now;
          order.payment.receivedBy = adminId;

          await order.save({ session: mongoSession });
        }

        session.payment.paidAmount = roundMoney(
          Number(session.payment.paidAmount || 0) + totalFoodAmount,
        );

        session.payment.pendingAmount = roundMoney(
          Number(session.payment.pendingAmount || 0) - totalFoodAmount,
        );

        session.payment.paymentMethod = paymentMethod;
        session.payment.receivedAt = now;

        session.paymentHistory.push({
          type: "food",
          amount: totalFoodAmount,
          receivedBy: adminId,
          receivedAt: now,
          paymentMethod,
        });

        updatePaymentStatus();
      } else if (paymentType === "extension") {
        const pendingExtensions = (session.extensions || []).filter(
          (extension) => !extension.paid,
        );

        if (pendingExtensions.length === 0) {
          if (
            session.payment.status === "Paid" &&
            Number(session.payment.pendingAmount || 0) === 0
          ) {
            generateEndOtp();
            await session.save({ session: mongoSession });
          } else {
            throw new Error("No pending extension payments found");
          }
        } else {
          const totalPendingExtensionAmount = roundMoney(
            pendingExtensions.reduce(
              (total, extension) => total + Number(extension.amount || 0),
              0,
            ),
          );

          if (
            totalPendingExtensionAmount >
            Number(session.payment.pendingAmount || 0)
          ) {
            throw new Error(
              "Extension payment amount exceeds the session's pending balance",
            );
          }

          session.payment.paidAmount = roundMoney(
            Number(session.payment.paidAmount || 0) +
              totalPendingExtensionAmount,
          );

          session.payment.pendingAmount = roundMoney(
            Number(session.payment.pendingAmount || 0) -
              totalPendingExtensionAmount,
          );

          session.payment.paymentMethod = paymentMethod;
          session.payment.receivedAt = now;

          session.paymentHistory.push({
            type: "extension",
            amount: totalPendingExtensionAmount,
            receivedBy: adminId,
            receivedAt: now,
            paymentMethod,
          });

          pendingExtensions.forEach((extension) => {
            extension.paid = true;
            extension.receivedAt = now;
          });

          updatePaymentStatus();
        }
      }

      // Generate an end OTP only after every session charge is paid.
      const hasPendingExtension = (session.extensions || []).some(
        (extension) => !extension.paid,
      );

      if (
        session.payment.status === "Paid" &&
        Number(session.payment.pendingAmount || 0) === 0 &&
        !hasPendingExtension
      ) {
        generateEndOtp();
      } else {
        // Do not leave an old end OTP usable while payment is outstanding.
        session.otp.endOtp = null;
        session.otp.endOtpExpiresAt = null;
        session.otp.endOtpLastSentAt = null;
        session.otp.endVerified = false;
      }

      await session.save({ session: mongoSession });
    } else {
      throw new Error(
        `Cannot collect payment for a ${session.sessionStatus} session`,
      );
    }

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const verifyStartOtpService = async (sessionId, otp, adminId) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);
    if (!session) {
      throw new Error("Session not found");
    }
    if (session.otp.startVerified) {
      throw new Error("Start OTP is already verified");
    }
    if (session.sessionStatus !== "Pending") {
      throw new Error(
        `Cannot verify start OTP for a ${session.sessionStatus} session`,
      );
    }

    if (session.payment.status !== "Paid") {
      throw new Error(
        "Cannot verify start OTP for a session with pending payment",
      );
    }
    if (!session.otp.startOtp) {
      throw new Error("Start OTP is not generated yet");
    }

    if (new Date() > session.otp.startOtpExpiresAt) {
      throw new Error("Start OTP has expired. Please request a new OTP.");
    }

    if (session.otp.startOtp !== otp) {
      throw new Error("Invalid Start OTP");
    }

    const station = await Station.findById(session.station).session(
      mongoSession,
    );
    if (!station) {
      throw new Error("Station not found");
    }

    if (station.status !== "Available") {
      throw new Error(
        `Station is currently ${station.status}. Cannot start session.`,
      );
    }
    session.otp.startVerified = true;
    session.sessionStatus = "Active";
    station.status = "Occupied";
    station.currentSession = session._id;
    session.startedBy = adminId;
    session.actualStartTime = new Date();
    session.otp.startOtp = null;
    session.otp.startOtpExpiresAt = null;
    session.otp.startOtpLastSentAt = null;
    await station.save({ session: mongoSession });
    await session.save({ session: mongoSession });

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const extendSessionService = async (
  sessionId,
  additionalDuration,
  adminId,
) => {
  const session = await Session.findById(sessionId);

  if (!session) {
    throw new Error("Session not found");
  }

  if (session.sessionStatus !== "Active") {
    throw new Error(`Cannot extend a ${session.sessionStatus} session`);
  }

  if (
    additionalDuration < 30 ||
    additionalDuration > 360 ||
    additionalDuration % 30 !== 0
  ) {
    throw new Error("Invalid extension duration");
  }

  const hrsExtended = Math.floor(additionalDuration / 60);
  const halfHrsExtended = additionalDuration % 60 !== 0 ? 1 : 0;

  // Calculate station + extra controller charges.
  const baseExtensionAmount = calculateSessionAmount(
    hrsExtended,
    halfHrsExtended,
    session.hourlyRate,
    session.halfHourlyRate,
    session.extraControllers,
    session.halfCostPerController,
    session.fullCostPerController,
  );

  // Calculate accessory charges using the original booking snapshots.
  // Each selected accessory represents one unit.
  // Current station configuration is deliberately not used here.
  const extensionAccessoryAmount = (session.accessories || []).reduce(
    (total, accessory) => {
      const accessoryAmount =
        hrsExtended * accessory.hourlyRate +
        halfHrsExtended * accessory.halfHourlyRate;

      return total + accessoryAmount;
    },
    0,
  );

  const roundedAccessoryAmount =
    Math.round((extensionAccessoryAmount + Number.EPSILON) * 100) / 100;

  const extensionAmount =
    Math.round(
      (baseExtensionAmount + roundedAccessoryAmount + Number.EPSILON) * 100,
    ) / 100;

  session.extensions.push({
    minutes: additionalDuration,
    amount: extensionAmount,
    accessoryAmount: roundedAccessoryAmount,
    paid: false,
    approvedBy: adminId,
    extendedAt: new Date(),
  });

  session.durationInMinutes += additionalDuration;

  // Maintain separate gaming and accessory totals.
  session.payment.gamingAmount =
    Math.round(
      (Number(session.payment.gamingAmount || 0) +
        baseExtensionAmount +
        Number.EPSILON) *
        100,
    ) / 100;

  session.payment.totalAmount += extensionAmount;
  session.payment.pendingAmount += extensionAmount;

  // Maintain the cumulative accessory amount breakdown.
  session.payment.accessoryAmount =
    Math.round(
      (Number(session.payment.accessoryAmount || 0) +
        roundedAccessoryAmount +
        Number.EPSILON) *
        100,
    ) / 100;

  session.payment.status = "Pending";

  await session.save();

  return await Session.findById(session._id)
    .populate("user", "name email phone")
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: {
        path: "platform",
        select: "name",
      },
    })
    .populate({
      path: "games",
      populate: {
        path: "platforms",
        select: "name",
      },
    });
};

export const verifyEndOtpService = async (sessionId, otp, adminId) => {
  const completedSession = await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);

    if (!session) {
      throw new Error("Session not found");
    }

    if (session.sessionStatus !== "Active") {
      throw new Error(
        `Cannot verify end OTP for a ${session.sessionStatus} session`,
      );
    }

    if (
      session.payment.status !== "Paid" ||
      Number(session.payment.pendingAmount || 0) > 0
    ) {
      throw new Error("Cannot verify end OTP while session payment is pending");
    }

    if (!session.otp.endOtp) {
      throw new Error("End OTP is not generated yet");
    }

    if (new Date() > session.otp.endOtpExpiresAt) {
      throw new Error("End OTP has expired. Please request a new OTP.");
    }

    if (session.otp.endVerified) {
      throw new Error("End OTP is already verified");
    }

    if (session.otp.endOtp !== otp) {
      throw new Error("Invalid OTP");
    }

    const hasPendingExtension = session.extensions.some((ext) => !ext.paid);

    if (hasPendingExtension) {
      throw new Error("Cannot verify end OTP with pending extension payment");
    }

    const pendingFoodOrders = await FoodOrder.find({
      session: session._id,
      status: { $nin: ["Delivered", "Cancelled"] },
    })
      .select("_id items totalAmount status notes createdAt")
      .session(mongoSession)
      .lean();

    if (pendingFoodOrders.length > 0) {
      const error = new Error(
        "Cannot end session while food orders are still pending delivery or cancellation",
      );

      error.statusCode = 409;
      error.pendingFoodOrders = pendingFoodOrders;

      throw error;
    }

    const station = await Station.findById(session.station).session(
      mongoSession,
    );

    if (!station) {
      throw new Error("Station not found");
    }

    if (
      !station.currentSession ||
      station.currentSession.toString() !== session._id.toString()
    ) {
      throw new Error("This station is not linked to the active session.");
    }

    session.otp.endVerified = true;
    session.sessionStatus = "Completed";
    session.endedBy = adminId;
    session.actualEndTime = new Date();

    station.status = "Available";
    station.currentSession = null;

    session.otp.endOtp = null;
    session.otp.endOtpExpiresAt = null;
    session.otp.endOtpLastSentAt = null;

    await station.save({ session: mongoSession });
    await session.save({ session: mongoSession });

    return session._id;
  });

  try {
    const populatedSession = await Session.findById(completedSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });

    if (populatedSession?.user?.email) {
      await sendEmail({
        to: populatedSession.user.email,
        subject: "Your GameZone session has been completed!",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
            <h1 style="color: #c7ff39;">Session Completed!</h1>
            <p>Hi ${populatedSession.user.name},</p>
            <p>Your GameZone gaming session has been successfully completed. We hope you had a great experience!</p>
            <h3 style="color: #c7ff39;">Session Details</h3>
            <p><strong>Station:</strong> ${populatedSession.station?.name || populatedSession.station?.stationNumber || "N/A"}</p>
            <p><strong>Game:</strong> ${populatedSession.games?.name || "N/A"}</p>
            <p><strong>Scheduled Date:</strong> ${new Date(populatedSession.scheduledDate).toLocaleDateString("en-IN")}</p>
            <p><strong>Duration:</strong> ${populatedSession.durationInMinutes} minutes</p>
            <p><strong>Amount Paid:</strong> ₹${populatedSession.payment.totalAmount}</p>
            <p style="color: #c7ff39; font-weight: bold;">Thank you for gaming with us!</p>
            <p style="color: #999999;">The GameZone Team</p>
          </div>
        `,
        text: `Hi ${populatedSession.user.name}, your GameZone session has been completed. Station: ${populatedSession.station?.name || populatedSession.station?.stationNumber || "N/A"}. Game: ${populatedSession.games?.name || "N/A"}. Thank you for gaming with us!`,
      });
    }
  } catch (emailError) {
    console.error("Session completion email failed:", emailError.message);
  }

  return await Session.findById(completedSession)
    .populate("user", "name email phone")
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: {
        path: "platform",
        select: "name",
      },
    })
    .populate({
      path: "games",
      populate: {
        path: "platforms",
        select: "name",
      },
    });
};

export const cancelSessionService = async (
  sessionId,
  adminId,
  cancellationReason,
) => {
  if (typeof cancellationReason !== "string" || !cancellationReason.trim()) {
    throw new Error("Cancellation reason is required.");
  }

  return await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);

    if (!session) {
      throw new Error("Session not found");
    }

    if (["Completed", "Cancelled"].includes(session.sessionStatus)) {
      throw new Error(`Cannot cancel a ${session.sessionStatus} session`);
    }

    if (session.sessionStatus === "Active") {
      const station = await Station.findById(session.station).session(
        mongoSession,
      );

      if (!station) {
        throw new Error("Station not found");
      }

      if (
        !station.currentSession ||
        station.currentSession.toString() !== session._id.toString()
      ) {
        throw new Error("This station is not linked to the active session.");
      }

      station.status = "Available";
      station.currentSession = null;

      await station.save({ session: mongoSession });
    }

    session.sessionStatus = "Cancelled";
    session.cancellationReason = cancellationReason.trim();

    if (session.payment.status === "Paid") {
      session.payment.status = "Refunded";
      session.paymentHistory.push({
        amount: session.payment.paidAmount,
        paymentMethod: session.payment.paymentMethod,
        type: "refund",
        receivedBy: adminId,
        receivedAt: new Date(),
      });
    }

    session.otp.startOtp = null;
    session.otp.startOtpExpiresAt = null;
    session.otp.startOtpLastSentAt = null;
    session.otp.startVerified = false;
    session.otp.endOtp = null;
    session.otp.endOtpExpiresAt = null;
    session.otp.endOtpLastSentAt = null;
    session.otp.endVerified = false;

    await session.save({ session: mongoSession });

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const markSessionNoShowService = async (sessionId) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);

    if (!session) {
      throw new Error("Session not found");
    }

    if (session.sessionStatus !== "Pending") {
      throw new Error(
        `Cannot mark a ${session.sessionStatus} session as No Show`,
      );
    }

    const noShowAllowedAt =
      new Date(session.scheduledDate).getTime() + 30 * 60 * 1000;

    if (Date.now() < noShowAllowedAt) {
      throw new Error(
        "A session can only be marked No Show 30 minutes after its scheduled start time",
      );
    }

    session.sessionStatus = "No Show";
    session.cancellationReason = "No Show";

    session.otp.startOtp = null;
    session.otp.startOtpExpiresAt = null;
    session.otp.startOtpLastSentAt = null;
    session.otp.startVerified = false;

    session.otp.endOtp = null;
    session.otp.endOtpExpiresAt = null;
    session.otp.endOtpLastSentAt = null;
    session.otp.endVerified = false;

    await session.save({ session: mongoSession });

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const updateMyBookingTimeService = async (
  sessionId,
  scheduledDate,
  userId,
) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findOne({
      _id: sessionId,
      user: userId,
    }).session(mongoSession);

    if (!session) {
      throw new Error("Booking not found");
    }

    if (session.sessionStatus !== "Pending") {
      throw new Error(`Cannot edit a ${session.sessionStatus} booking`);
    }

    const now = new Date();
    const originalStart = new Date(session.scheduledDate);

    const hoursUntilOriginalStart =
      (originalStart.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilOriginalStart <= 12) {
      throw new Error(
        "Bookings can only be edited more than 12 hours before their start time",
      );
    }

    const newStart = new Date(scheduledDate);

    if (Number.isNaN(newStart.getTime())) {
      throw new Error("Invalid scheduled date");
    }

    if (newStart <= now) {
      throw new Error("New booking time must be in the future");
    }

    const stationId = session.station;

    // Lock the station to prevent concurrent booking modifications.
    const lockedStation = await Station.findOneAndUpdate(
      {
        _id: stationId,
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

    if (!lockedStation) {
      throw new Error(
        "Station is no longer available for booking modifications",
      );
    }

    const requestedEnd = new Date(
      newStart.getTime() + session.durationInMinutes * 60 * 1000,
    );

    const existingSessions = await Session.find({
      _id: { $ne: session._id },
      station: stationId,
      sessionStatus: {
        $in: ["Pending", "Active"],
      },
      $or: [
        { scheduledDate: { $lt: requestedEnd } },
        { actualStartTime: { $lt: requestedEnd } },
      ],
    })
      .select("scheduledDate actualStartTime durationInMinutes sessionStatus")
      .session(mongoSession);

    const hasConflict = existingSessions.some((existingSession) => {
      const existingStart =
        existingSession.sessionStatus === "Active" &&
        existingSession.actualStartTime
          ? new Date(existingSession.actualStartTime)
          : new Date(existingSession.scheduledDate);

      const existingEnd = new Date(
        existingStart.getTime() + existingSession.durationInMinutes * 60 * 1000,
      );

      return existingStart < requestedEnd && existingEnd > newStart;
    });

    if (hasConflict) {
      throw new Error(
        "This station is already booked for the selected time slot. Please choose another time.",
      );
    }

    session.scheduledDate = newStart;

    await session.save({ session: mongoSession });

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const cancelMyBookingService = async (sessionId, userId) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findOne({
      _id: sessionId,
      user: userId,
    }).session(mongoSession);

    if (!session) {
      throw new Error("Booking not found");
    }

    if (session.sessionStatus !== "Pending") {
      throw new Error(`Cannot cancel a ${session.sessionStatus} booking`);
    }

    const now = new Date();
    const scheduledStart = new Date(session.scheduledDate);

    const hoursUntilStart =
      (scheduledStart.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilStart < 24) {
      throw new Error(
        "Bookings can only be cancelled at least 24 hours before their start time",
      );
    }

    session.sessionStatus = "Cancelled";

    if (session.payment.status === "Paid") {
      session.payment.status = "Refunded";

      session.paymentHistory.push({
        amount: session.payment.paidAmount,
        paymentMethod: session.payment.paymentMethod,
        type: "refund",
        receivedAt: new Date(),
      });
    }

    // Clear any existing OTP information.
    session.otp.startOtp = null;
    session.otp.startOtpExpiresAt = null;
    session.otp.startOtpLastSentAt = null;
    session.otp.startVerified = false;

    session.otp.endOtp = null;
    session.otp.endOtpExpiresAt = null;
    session.otp.endOtpLastSentAt = null;
    session.otp.endVerified = false;
    session.cancellationReason = "Cancelled by user";

    await session.save({ session: mongoSession });

    return await Session.findById(session._id)
      .session(mongoSession)
      .populate("user", "name email phone")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      });
  });
};

export const getSessionByIdService = async (sessionId, userId, userRole) => {
  const query = { _id: sessionId };

  // Customers can only access their own bookings.
  // Admins can access bookings belonging to any customer.
  if (userRole !== "admin") {
    query.user = userId;
  }

  const session = await Session.findOne(query)
    .populate("user", "name email phone")
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: {
        path: "platform",
        select: "name",
      },
    })
    .populate({
      path: "games",
      populate: {
        path: "platforms",
        select: "name",
      },
    })
    .populate("createdBy", "name")
    .populate("startedBy", "name")
    .populate("endedBy", "name")
    .populate("extensions.approvedBy", "name")
    .populate("paymentHistory.receivedBy", "name");

  if (!session) {
    throw new Error("Session not found");
  }

  const pendingFoodOrders = await FoodOrder.find({
    session: sessionId,
    status: { $ne: "Cancelled" },
    "payment.status": "Pending",
  }).select("totalAmount payment");

  const pendingFoodAmount = pendingFoodOrders.reduce((total, order) => {
    const outstandingAmount =
      Number(order.totalAmount || 0) - Number(order.payment?.paidAmount || 0);

    return total + outstandingAmount;
  }, 0);

  return {
    ...session.toObject(),
    pendingFoodAmount:
      Math.round((pendingFoodAmount + Number.EPSILON) * 100) / 100,
  };
};

export const getMySessionsService = async (userId) => {
  return await Session.find({ user: userId })
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: {
        path: "platform",
        select: "name",
      },
    })
    .populate({
      path: "games",
      populate: {
        path: "platforms",
        select: "name",
      },
    })
    .populate("createdBy", "gamerTag")
    .sort({ createdAt: -1 });
};

export const getAllSessionsService = async () => {
  return await Session.find()
    .populate("user", "name email phone")
    .populate({
      path: "station",
      select: "stationNumber name platform",
      populate: {
        path: "platform",
        select: "name",
      },
    })
    .populate({
      path: "games",
      populate: {
        path: "platforms",
        select: "name",
      },
    })
    .sort({ createdAt: -1 });
};

export const regenerateOtpService = async (sessionId, otpType) => {
  return await withTransaction(async (mongoSession) => {
    const session = await Session.findById(sessionId).session(mongoSession);
    if (!session) {
      throw new Error("Session not found");
    }
    if (otpType === "start") {
      if (session.sessionStatus !== "Pending") {
        throw new Error(
          `Cannot regenerate start OTP for a ${session.sessionStatus} session`,
        );
      }
      regenarateStartOtp(session);
    } else if (otpType === "end") {
      if (session.sessionStatus !== "Active") {
        throw new Error(
          `Cannot regenerate end OTP for a ${session.sessionStatus} session`,
        );
      }
      regenarateEndOtp(session);
    } else {
      throw new Error("Invalid OTP type. Must be 'start' or 'end'");
    }
    await session.save({ session: mongoSession });
    return session;
  });
};
