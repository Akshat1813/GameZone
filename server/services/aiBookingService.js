import { randomBytes, createHash, timingSafeEqual } from "crypto";
import { getAllGamesService } from "./gameService.js";
import { getAllStationsService } from "./stationService.js";
import calculateSessionAmount from "../utils/calculateSessionAmount.js";
import {
  checkStationAvailabilityService,
  createSessionService,
} from "./sessionService.js";

// One active booking draft per authenticated customer.
const bookingDrafts = new Map();
const bookingConfirmations = new Set();

const DRAFT_EXPIRY_MS = 30 * 60 * 1000;
const CONFIRMATION_TOKEN_EXPIRY_MS = 2 * 60 * 1000;

const REQUIRED_FIELDS = [
  "game",
  "station",
  "scheduledDate",
  "durationInMinutes",
  "paymentMode",
];

const createError = (message) => ({
  success: false,
  error: message,
});

const getUserKey = (userId) => userId?.toString();

const removeExpiredDrafts = () => {
  const now = Date.now();

  for (const [userId, draft] of bookingDrafts.entries()) {
    if (now - draft.lastUpdatedAt > DRAFT_EXPIRY_MS) {
      bookingDrafts.delete(userId);
    }
  }
};

const refreshDraftExpiry = (draft) => {
  draft.lastUpdatedAt = Date.now();
};

const getDraft = (userId) => {
  const key = getUserKey(userId);

  if (!key) return null;

  removeExpiredDrafts();

  const draft = bookingDrafts.get(key);

  if (draft) {
    refreshDraftExpiry(draft);
  }

  return draft || null;
};

const createEmptyDraft = (userId) => {
  const draft = {
    userId: getUserKey(userId),

    preferredPlatform: null,
    game: null,
    station: null,

    scheduledDate: null,
    durationInMinutes: null,

    extraControllers: 0,
    accessories: [],

    paymentMode: null,
    notes: "",

    createdAt: Date.now(),
    lastUpdatedAt: Date.now(),
  };

  bookingDrafts.set(draft.userId, draft);

  return draft;
};

const getOrCreateDraft = (userId) => {
  return getDraft(userId) || createEmptyDraft(userId);
};

const getId = (value) => value?._id?.toString() || value?.toString();

const hashValue = (value) => createHash("sha256").update(value).digest("hex");

const getDraftSnapshot = (draft) =>
  JSON.stringify({
    game: getId(draft.game?._id),
    station: getId(draft.station?._id),
    scheduledDate: draft.scheduledDate,
    durationInMinutes: draft.durationInMinutes,
    extraControllers: draft.extraControllers,
    accessories: [...draft.accessories],
    paymentMode: draft.paymentMode,
    notes: draft.notes,
    preferredPlatform: draft.preferredPlatform,
  });

const normalizeText = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const normalizePlatformName = (value) => {
  const normalized = normalizeText(value);

  const aliases = {
    "playstation 5": "ps5",
    playstation5: "ps5",
    "playstation 4": "ps4",
    playstation4: "ps4",
    xbox: "xbox series x",
  };

  return aliases[normalized] || normalized;
};

const stationMatchesPreferredPlatform = (station, preferredPlatform) => {
  if (!preferredPlatform) return true;

  return (
    normalizePlatformName(station?.platform?.name) ===
    normalizePlatformName(preferredPlatform)
  );
};

const resolveGame = (games, value) => {
  if (!value) return null;

  const searchValue = value.toString().trim();

  return (
    games.find((game) => getId(game._id) === searchValue) ||
    games.find(
      (game) => normalizeText(game.name) === normalizeText(searchValue),
    ) ||
    null
  );
};

const resolveStation = (stations, value) => {
  if (value === undefined || value === null) return null;

  const searchValue = value.toString().trim();

  return (
    stations.find((station) => getId(station._id) === searchValue) ||
    stations.find(
      (station) => normalizeText(station.name) === normalizeText(searchValue),
    ) ||
    stations.find((station) => String(station.stationNumber) === searchValue) ||
    null
  );
};

const isStationCompatibleWithGame = (station, game) => {
  if (!station || !game) return false;

  const stationGameIds = (station.games || []).map(getId);

  const supportsGame = stationGameIds.includes(getId(game._id));

  const stationPlatform = normalizeText(station.platform?.name);

  const supportsPlatform = (game.platforms || []).some(
    (platform) => normalizeText(platform?.name) === stationPlatform,
  );

  return supportsGame && supportsPlatform;
};

const getMissingFields = (draft) => {
  return REQUIRED_FIELDS.filter((field) => {
    const value = draft[field];

    return value === null || value === undefined || value === "";
  });
};

const getBookingQuote = (draft) => {
  if (!draft.game || !draft.station || !draft.durationInMinutes) {
    return null;
  }

  const duration = draft.durationInMinutes;

  const hoursPlayed = Math.floor(duration / 60);

  const halfHoursPlayed = duration % 60 !== 0 ? 1 : 0;

  const station = draft.station;

  const gamingAmount = calculateSessionAmount(
    hoursPlayed,
    halfHoursPlayed,
    station.hourlyRate,
    station.halfHourlyRate,
    draft.extraControllers,
    station.halfCostPerController,
    station.fullCostPerController,
  );

  let accessoryAmount = 0;

  const accessoryBreakdown = [];

  for (const accessoryName of draft.accessories) {
    const accessory = (station.accessories || []).find(
      (item) => item.name === accessoryName,
    );

    if (!accessory) continue;

    const amount =
      hoursPlayed * accessory.hourlyRate +
      halfHoursPlayed * accessory.halfHourlyRate;

    const roundedAmount = Number(amount.toFixed(2));

    accessoryAmount += roundedAmount;

    accessoryBreakdown.push({
      name: accessory.name,
      amount: roundedAmount,
    });
  }

  accessoryAmount = Number(accessoryAmount.toFixed(2));

  const totalAmount = Number((gamingAmount + accessoryAmount).toFixed(2));

  return {
    gamingAmount: Number(gamingAmount.toFixed(2)),
    accessoryAmount,
    accessoryBreakdown,
    totalAmount,
  };
};

const getPublicDraft = (draft) => {
  if (!draft) return null;

  const missingFields = getMissingFields(draft);

  const quote = missingFields.length === 0 ? getBookingQuote(draft) : null;

  return {
    preferredPlatform: draft.preferredPlatform,
    game: draft.game
      ? {
          id: getId(draft.game._id),
          name: draft.game.name,
          coverImage: draft.game.coverImage || "",
          platforms: (draft.game.platforms || []).map(
            (platform) => platform.name,
          ),
        }
      : null,

    station: draft.station
      ? {
          id: getId(draft.station._id),
          name: draft.station.name || `Station ${draft.station.stationNumber}`,
          stationNumber: draft.station.stationNumber,
          platform: draft.station.platform?.name,
        }
      : null,

    scheduledDate: draft.scheduledDate,

    durationInMinutes: draft.durationInMinutes,

    extraControllers: draft.extraControllers,

    accessories: [...draft.accessories],

    paymentMode: draft.paymentMode,

    notes: draft.notes,

    missingFields,

    isComplete: missingFields.length === 0,

    quote,
  };
};

// Retrieve the customer's current booking draft.
export const getAiBookingDraft = (userId) => {
  if (!userId) return null;

  const draft = getDraft(userId);

  return draft ? getPublicDraft(draft) : null;
};

// Start a new draft or clear the customer's existing draft.
export const resetAiBookingDraft = (userId) => {
  if (!userId) {
    return createError("Authenticated user information is required.");
  }

  const key = getUserKey(userId);

  bookingDrafts.delete(key);

  const draft = createEmptyDraft(userId);

  return {
    success: true,
    message: "A new booking draft has been started.",
    draft: getPublicDraft(draft),
  };
};

// Update the customer's existing draft with newly collected details.
//
// Supported update fields:
// preferredPlatform, game, station, scheduledDate, durationInMinutes,
// extraControllers, accessories, paymentMode, notes
export const updateAiBookingDraft = async (userId, updates = {}) => {
  if (!userId) {
    return createError("Authenticated user information is required.");
  }

  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    return createError("Invalid booking details.");
  }

  const allowedFields = [
    "preferredPlatform",
    "game",
    "station",
    "scheduledDate",
    "durationInMinutes",
    "extraControllers",
    "accessories",
    "paymentMode",
    "notes",
  ];

  const unknownFields = Object.keys(updates).filter(
    (field) => !allowedFields.includes(field),
  );

  if (unknownFields.length > 0) {
    return createError("Unsupported booking details were provided.");
  }

  const draft = getOrCreateDraft(userId);

  const candidate = {
    ...draft,
    accessories: [...draft.accessories],
  };

  try {
    const hasGameUpdate = Object.hasOwn(updates, "game");
    const hasStationUpdate = Object.hasOwn(updates, "station");
    const hasPlatformUpdate = Object.hasOwn(updates, "preferredPlatform");

    if (hasPlatformUpdate) {
      if (
        typeof updates.preferredPlatform !== "string" ||
        !updates.preferredPlatform.trim() ||
        updates.preferredPlatform.trim().length > 50
      ) {
        return createError("Please provide a valid gaming platform.");
      }

      const requestedPlatform = updates.preferredPlatform.trim();
      const stations = await getAllStationsService();

      // Resolve the customer's wording to the actual platform name
      // used by GameZone stations.
      const matchingStation = stations.find(
        (station) =>
          normalizePlatformName(station.platform?.name) ===
          normalizePlatformName(requestedPlatform),
      );

      if (!matchingStation) {
        return createError(
          "That platform is not currently supported by GameZone. Please choose a supported platform.",
        );
      }

      const canonicalPlatform = matchingStation.platform.name;

      // Do not retain a platform preference incompatible with the selected game.
      if (
        candidate.game &&
        !(candidate.game.platforms || []).some(
          (platform) =>
            normalizePlatformName(platform?.name) ===
            normalizePlatformName(canonicalPlatform),
        )
      ) {
        return createError(
          "The selected game is not available on that platform. Please choose another game or platform.",
        );
      }

      candidate.preferredPlatform = canonicalPlatform;

      // A previously selected station must match the new preference.
      if (
        candidate.station &&
        !stationMatchesPreferredPlatform(candidate.station, canonicalPlatform)
      ) {
        candidate.station = null;
        candidate.accessories = [];
      }
    }

    // Resolve the selected game against current database records.
    if (hasGameUpdate) {
      if (typeof updates.game !== "string" || !updates.game.trim()) {
        return createError("Please provide a valid game name.");
      }

      const games = await getAllGamesService();

      const game = resolveGame(
        games.filter((item) => item.available),
        updates.game,
      );

      if (!game) {
        return createError(
          "I couldn't find that available game. Please choose a game from the available games.",
        );
      }

      candidate.game = game;
      if (
        candidate.preferredPlatform &&
        !(game.platforms || []).some(
          (platform) =>
            normalizePlatformName(platform?.name) ===
            normalizePlatformName(candidate.preferredPlatform),
        )
      ) {
        return createError(
          `That game is not available on ${candidate.preferredPlatform}. Please choose a compatible game or change your platform preference.`,
        );
      }

      // A previously selected station may no longer support the new game.
      if (
        candidate.station &&
        !isStationCompatibleWithGame(candidate.station, game)
      ) {
        candidate.station = null;
        candidate.accessories = [];
      }
    }

    // Resolve the selected station against current database records.
    if (hasStationUpdate) {
      if (
        typeof updates.station !== "string" &&
        typeof updates.station !== "number"
      ) {
        return createError("Please provide a valid station.");
      }

      const stations = await getAllStationsService();

      const station = resolveStation(stations, updates.station);

      if (!station) {
        return createError(
          "I couldn't find that station. Please choose an available station.",
        );
      }

      if (["Inactive", "Maintenance"].includes(station.status)) {
        return createError(
          "That station is currently unavailable. Please choose another station.",
        );
      }

      if (
        !stationMatchesPreferredPlatform(station, candidate.preferredPlatform)
      ) {
        return createError(
          `That station does not match your ${candidate.preferredPlatform} preference. Please choose a compatible station.`,
        );
      }

      if (
        candidate.game &&
        !isStationCompatibleWithGame(station, candidate.game)
      ) {
        return createError(
          "That station does not support the selected game. Please choose a compatible station.",
        );
      }

      candidate.station = station;

      // Accessories must be checked again for the selected station.
      candidate.accessories = candidate.accessories.filter(
        (name) =>
          (candidate.game?.supportedAccessories || []).includes(name) &&
          (station.accessories || []).some(
            (accessory) => accessory.name === name,
          ),
      );
    }

    if (Object.hasOwn(updates, "scheduledDate")) {
      if (
        typeof updates.scheduledDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T/.test(updates.scheduledDate)
      ) {
        return createError(
          "Please provide the booking date and time in ISO 8601 format.",
        );
      }

      const parsedDate = new Date(updates.scheduledDate);

      if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
        return createError("The booking date and time must be in the future.");
      }

      candidate.scheduledDate = updates.scheduledDate;
    }

    if (Object.hasOwn(updates, "durationInMinutes")) {
      const duration = Number(updates.durationInMinutes);

      if (
        !Number.isInteger(duration) ||
        duration < 30 ||
        duration > 360 ||
        duration % 30 !== 0
      ) {
        return createError(
          "Session duration must be between 30 and 360 minutes, in 30-minute increments.",
        );
      }

      candidate.durationInMinutes = duration;
    }

    if (Object.hasOwn(updates, "extraControllers")) {
      const extraControllers = Number(updates.extraControllers);

      if (
        !Number.isInteger(extraControllers) ||
        extraControllers < 0 ||
        extraControllers > 3
      ) {
        return createError(
          "Extra controllers must be a whole number between 0 and 3.",
        );
      }

      candidate.extraControllers = extraControllers;
    }

    if (Object.hasOwn(updates, "accessories")) {
      if (
        !Array.isArray(updates.accessories) ||
        updates.accessories.some((item) => typeof item !== "string")
      ) {
        return createError("Invalid accessory selection.");
      }

      const uniqueAccessories = [...new Set(updates.accessories)];

      if (uniqueAccessories.length !== updates.accessories.length) {
        return createError("An accessory cannot be selected more than once.");
      }

      const allowedAccessories = ["VR Headset", "Racing Wheel"];

      for (const name of uniqueAccessories) {
        if (!allowedAccessories.includes(name)) {
          return createError(`The accessory "${name}" is not supported.`);
        }

        if (
          !candidate.game ||
          !(candidate.game.supportedAccessories || []).includes(name)
        ) {
          return createError(`The selected game does not support ${name}.`);
        }

        if (
          !candidate.station ||
          !(candidate.station.accessories || []).some(
            (accessory) => accessory.name === name,
          )
        ) {
          return createError(`The selected station does not provide ${name}.`);
        }
      }

      candidate.accessories = uniqueAccessories;
    }

    if (Object.hasOwn(updates, "paymentMode")) {
      if (!["Online", "At Lounge"].includes(updates.paymentMode)) {
        return createError("Payment mode must be Online or At Lounge.");
      }

      candidate.paymentMode = updates.paymentMode;
    }

    if (Object.hasOwn(updates, "notes")) {
      if (typeof updates.notes !== "string") {
        return createError("Booking notes must be text.");
      }

      if (updates.notes.trim().length > 100) {
        return createError("Booking notes cannot exceed 100 characters.");
      }

      candidate.notes = updates.notes.trim();
    }

    // Validate controller capacity when both game and station are known.
    if (candidate.game && candidate.station) {
      const maxExtraControllers = Math.min(
        Math.max(candidate.game.localMultiplayer - 1, 0),
        Math.max(candidate.station.controllerCount - 1, 0),
      );

      if (candidate.extraControllers > maxExtraControllers) {
        return createError(
          `This game and station support a maximum of ${maxExtraControllers} extra controller(s).`,
        );
      }
    }

    // Any booking detail change invalidates an earlier confirmation token.
    candidate.confirmation = null;

    // Commit the changes only after all supplied values are validated.
    candidate.lastUpdatedAt = Date.now();

    bookingDrafts.set(getUserKey(userId), candidate);

    return {
      success: true,
      message: "Booking details updated.",
      draft: getPublicDraft(candidate),
    };
  } catch (error) {
    console.error("AI booking draft update error:", error.message);

    return createError(
      "Unable to update the booking details right now. Please try again.",
    );
  }
};

// Clear the customer's current booking draft.
export const clearAiBookingDraft = (userId) => {
  if (!userId) {
    return createError("Authenticated user information is required.");
  }

  bookingDrafts.delete(getUserKey(userId));

  return {
    success: true,
    message: "The booking draft has been cleared.",
  };
};

export const prepareAiBookingConfirmation = async (userId) => {
  if (!userId) {
    const error = new Error("Authenticated user information is required.");
    error.statusCode = 401;
    throw error;
  }

  const draft = getDraft(userId);

  if (!draft) {
    const error = new Error(
      "No active booking draft was found. Please start a new booking.",
    );
    error.statusCode = 404;
    throw error;
  }

  const missingFields = getMissingFields(draft);

  if (missingFields.length > 0) {
    const error = new Error(
      "Please complete all required booking details before confirming.",
    );
    error.statusCode = 400;
    throw error;
  }

  if (draft.paymentMode !== "At Lounge") {
    const error = new Error(
      "Only Pay at Lounge bookings can be confirmed through the AI assistant.",
    );
    error.statusCode = 400;
    throw error;
  }

  // Recheck station availability before allowing the customer
  // to proceed to the final confirmation step.
  const availability = await checkStationAvailabilityService({
    stationId: getId(draft.station._id),
    scheduledDate: draft.scheduledDate,
    durationInMinutes: draft.durationInMinutes,
  });

  if (!availability.available) {
    const error = new Error(
      availability.reason ||
        "This station is no longer available for the selected time slot.",
    );
    error.statusCode = 409;
    throw error;
  }

  const token = randomBytes(32).toString("hex");

  const expiresAt = Date.now() + CONFIRMATION_TOKEN_EXPIRY_MS;

  draft.confirmation = {
    tokenHash: hashValue(token),
    snapshotHash: hashValue(getDraftSnapshot(draft)),
    expiresAt,
  };

  refreshDraftExpiry(draft);

  return {
    success: true,
    confirmationToken: token,
    expiresAt: new Date(expiresAt).toISOString(),
  };
};

export const confirmAiBookingDraft = async (userId, token) => {
  if (!userId) {
    const error = new Error("Authenticated user information is required.");
    error.statusCode = 401;
    throw error;
  }

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    const error = new Error("Invalid booking confirmation token.");
    error.statusCode = 400;
    throw error;
  }

  const key = getUserKey(userId);

  if (bookingConfirmations.has(key)) {
    const error = new Error(
      "Your booking confirmation is already being processed.",
    );
    error.statusCode = 409;
    throw error;
  }

  const draft = getDraft(userId);

  if (!draft) {
    const error = new Error(
      "No active booking draft was found. Please start a new booking.",
    );
    error.statusCode = 404;
    throw error;
  }

  const confirmation = draft.confirmation;

  if (!confirmation || Date.now() > confirmation.expiresAt) {
    draft.confirmation = null;

    const error = new Error(
      "Your confirmation has expired. Please review your booking and confirm again.",
    );
    error.statusCode = 400;
    throw error;
  }

  const suppliedTokenHash = Buffer.from(hashValue(token), "hex");
  const storedTokenHash = Buffer.from(confirmation.tokenHash, "hex");

  const tokenMatches =
    suppliedTokenHash.length === storedTokenHash.length &&
    timingSafeEqual(suppliedTokenHash, storedTokenHash);

  const snapshotMatches =
    confirmation.snapshotHash === hashValue(getDraftSnapshot(draft));

  if (!tokenMatches || !snapshotMatches) {
    const error = new Error(
      "Invalid booking confirmation. Please review your booking and try again.",
    );
    error.statusCode = 400;
    throw error;
  }

  const missingFields = getMissingFields(draft);

  if (missingFields.length > 0 || draft.paymentMode !== "At Lounge") {
    const error = new Error("The booking details are incomplete or invalid.");
    error.statusCode = 400;
    throw error;
  }

  bookingConfirmations.add(key);

  // Consume the token before creating the booking.
  // A failed booking requires a fresh confirmation token.
  draft.confirmation = null;

  try {
    const session = await createSessionService(
      {
        station: getId(draft.station._id),
        game: getId(draft.game._id),
        scheduledDate: draft.scheduledDate,
        durationInMinutes: draft.durationInMinutes,
        extraControllers: draft.extraControllers,
        accessories: [...draft.accessories],
        notes: draft.notes,
        paymentMode: "At Lounge",
      },
      userId,
    );

    // Clear the draft only after successful booking creation.
    bookingDrafts.delete(key);

    return {
      success: true,
      message: "Your booking has been created successfully.",
      booking: {
        game: draft.game.name,
        station: draft.station.name || `Station ${draft.station.stationNumber}`,
        scheduledDate: session.scheduledDate,
        durationInMinutes: session.durationInMinutes,
        extraControllers: draft.extraControllers,
        accessories: [...draft.accessories],
        paymentMode: "At Lounge",
        totalAmount:
          session.payment?.totalAmount ??
          getBookingQuote(draft)?.totalAmount ??
          null,
        sessionStatus: session.sessionStatus,
      },
    };
  } finally {
    bookingConfirmations.delete(key);
  }
};
