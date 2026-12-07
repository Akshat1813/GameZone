import {
  getAvailableGames,
  getAvailableStations,
  getAvailableFoodMenu,
  getMyBookingHistory,
  getMyFoodOrderHistory,
  getAdminBookingAnalytics,
  getAdminRevenueAnalytics,
  getAdminFoodOrderAnalytics,
  getAdminStationUtilizationAnalytics,
  getAdminGameAnalytics,
  checkStationAvailability,
} from "./aiToolsService.js";

import {
  getAiBookingDraft,
  resetAiBookingDraft,
  updateAiBookingDraft,
  clearAiBookingDraft,
} from "./aiBookingService.js";

const dateRangeSchema = {
  type: "object",
  properties: {
    startDate: {
      type: "string",
      description: "Optional start date in ISO 8601 format.",
    },
    endDate: {
      type: "string",
      description: "Optional end date in ISO 8601 format.",
    },
  },
};

const customerToolDeclarations = [
  {
    name: "get_available_games",
    description:
      "Retrieve games currently available at GameZone, including genres, supported platforms, multiplayer capacity, and accessories.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_available_stations",
    description:
      "Retrieve active gaming stations, their platforms, current status, pricing, supported games, and accessories. When the customer's booking draft contains a preferredPlatform, return only stations matching that platform. Never suggest stations from another platform.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "check_station_availability",
    description:
      "Check whether a specific GameZone station is available for a requested future date and time. Use this tool whenever a customer asks about availability for a particular station and time. The date must be an ISO 8601 timestamp with timezone, and duration must be between 30 and 360 minutes in 30-minute increments. This is a read-only check, not a reservation.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        stationNumber: {
          type: "integer",
          description: "The GameZone station number.",
        },
        scheduledDate: {
          type: "string",
          description:
            "Requested future start date and time in ISO 8601 format with timezone.",
        },
        durationInMinutes: {
          type: "integer",
          description:
            "Requested gaming duration in minutes, from 30 to 360 in 30-minute increments.",
        },
      },
      required: ["stationNumber", "scheduledDate", "durationInMinutes"],
    },
  },
  {
    name: "get_available_food_menu",
    description:
      "Retrieve currently available food menu items, prices, categories, and stock information.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_my_booking_history",
    description:
      "Retrieve the authenticated user's own gaming booking history, including schedule, station, game, status, and payment summary.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_my_food_order_history",
    description:
      "Retrieve the authenticated user's own food order history, including items, quantities, order status, and payment summary.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },

  // AI booking draft tools
  {
    name: "get_my_booking_draft",
    description:
      "Retrieve the authenticated customer's current AI booking draft. Use this when continuing an existing booking conversation or checking which booking details are still missing.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "start_booking_draft",
    description:
      "Start a fresh AI booking draft for the authenticated customer. This replaces any existing draft, so only use it when the customer explicitly wants to start a new booking instead of continuing the current one.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "update_booking_draft",
    description:
      "Add or modify details in the authenticated customer's current AI booking draft. Only include details the customer has actually provided or explicitly confirmed. Save preferredPlatform as soon as the customer specifies a platform, even before selecting a game or station. Preserve it across subsequent updates unless the customer explicitly changes it. Game should be the game name. Station can be its name or station number and must match the saved platform preference. scheduledDate must be an ISO 8601 timestamp with timezone. Duration must be 30 to 360 minutes in 30-minute increments. Accessories must be supported by both the selected game and station. Payment mode must be Online or At Lounge. This tool only updates a draft; it does not create a booking.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        preferredPlatform: {
          type: "string",
          description:
            "The customer's explicitly requested gaming platform, such as PS5, PS4, or Xbox Series X. Save this preference even before a game or station is selected. Only update it when the customer explicitly specifies or changes their platform preference.",
        },
        game: {
          type: "string",
          description: "Selected game name.",
        },
        station: {
          type: "string",
          description: "Selected station name or station number.",
        },
        scheduledDate: {
          type: "string",
          description:
            "Requested future booking date and time in ISO 8601 format with timezone.",
        },
        durationInMinutes: {
          type: "integer",
          description:
            "Gaming duration in minutes, from 30 to 360 in 30-minute increments.",
        },
        extraControllers: {
          type: "integer",
          description:
            "Number of additional controllers requested, excluding the standard controller.",
        },
        accessories: {
          type: "array",
          items: {
            type: "string",
          },
          description:
            "Selected optional accessories, such as VR Headset or Racing Wheel.",
        },
        paymentMode: {
          type: "string",
          enum: ["Online", "At Lounge"],
          description: "Customer's selected payment mode.",
        },
        notes: {
          type: "string",
          description: "Optional booking notes, maximum 100 characters.",
        },
      },
    },
  },
  {
    name: "clear_booking_draft",
    description:
      "Discard the authenticated customer's current AI booking draft. Only use when the customer explicitly asks to cancel or discard the unfinished draft. This does not cancel an already-created booking.",
    parametersJsonSchema: {
      type: "object",
      properties: {},
    },
  },
];

const adminToolDeclarations = [
  {
    name: "get_admin_booking_analytics",
    description:
      "Retrieve aggregate booking statistics and session status breakdown for an optional date range. Admin only.",
    parametersJsonSchema: dateRangeSchema,
  },
  {
    name: "get_admin_revenue_analytics",
    description:
      "Retrieve aggregate collections, refunds, outstanding balances, and payment reconciliation statistics for an optional transaction date range. Admin only.",
    parametersJsonSchema: dateRangeSchema,
  },
  {
    name: "get_admin_food_order_analytics",
    description:
      "Retrieve aggregate food order statistics, payment breakdown, and popular food items for an optional date range. Admin only.",
    parametersJsonSchema: dateRangeSchema,
  },
  {
    name: "get_admin_station_utilization",
    description:
      "Retrieve station booking hours, session counts, and booking utilization percentages for an optional date range. Admin only.",
    parametersJsonSchema: dateRangeSchema,
  },
  {
    name: "get_admin_game_analytics",
    description:
      "Retrieve popular games, booking hours, unbooked games, and platform booking breakdown for an optional date range. Admin only.",
    parametersJsonSchema: dateRangeSchema,
  },
];

const sanitizeBookingDraftResult = (result) => {
  if (!result) return result;

  // get_my_booking_draft returns the draft directly.
  if (result.game !== undefined || result.station !== undefined) {
    return {
      ...result,
      game: result.game
        ? {
            name: result.game.name,
            platforms: result.game.platforms || [],
          }
        : null,
      station: result.station
        ? {
            name: result.station.name,
            stationNumber: result.station.stationNumber,
            platform: result.station.platform,
          }
        : null,
    };
  }

  // start_booking_draft and update_booking_draft
  // return the draft inside result.draft.
  if (result.draft) {
    return {
      ...result,
      draft: sanitizeBookingDraftResult(result.draft),
    };
  }

  return result;
};

const toolHandlers = {
  get_available_games: async () => getAvailableGames(),

  get_available_stations: async (args, user) => {
    const draft = getAiBookingDraft(user._id);
    //   console.log("Current booking draft for user", user._id, ":", draft);

    return getAvailableStations({
      preferredPlatform: draft?.preferredPlatform || null,
    });
  },

  check_station_availability: async (args) => checkStationAvailability(args),

  get_available_food_menu: async () => getAvailableFoodMenu(),

  get_my_booking_history: async (args, user) => getMyBookingHistory(user._id),

  get_my_food_order_history: async (args, user) =>
    getMyFoodOrderHistory(user._id),

  // AI booking draft handlers
  get_my_booking_draft: async (args, user) =>
    sanitizeBookingDraftResult(getAiBookingDraft(user._id)),

  start_booking_draft: async (args, user) =>
    sanitizeBookingDraftResult(resetAiBookingDraft(user._id)),

  update_booking_draft: async (args, user) =>
    sanitizeBookingDraftResult(await updateAiBookingDraft(user._id, args)),

  clear_booking_draft: async (args, user) => clearAiBookingDraft(user._id),

  // Admin analytics handlers
  get_admin_booking_analytics: async (args) => getAdminBookingAnalytics(args),

  get_admin_revenue_analytics: async (args) => getAdminRevenueAnalytics(args),

  get_admin_food_order_analytics: async (args) =>
    getAdminFoodOrderAnalytics(args),

  get_admin_station_utilization: async (args) =>
    getAdminStationUtilizationAnalytics(args),

  get_admin_game_analytics: async (args) => getAdminGameAnalytics(args),
};

const adminOnlyTools = new Set(adminToolDeclarations.map((tool) => tool.name));

// Return only the tools permitted for the authenticated role.
export const getAiToolsForRole = (role) => {
  if (!["user", "admin"].includes(role)) {
    const error = new Error("Invalid user role");
    error.statusCode = 403;
    throw error;
  }

  const declarations =
    role === "admin"
      ? [...customerToolDeclarations, ...adminToolDeclarations]
      : customerToolDeclarations;

  return [
    {
      functionDeclarations: declarations,
    },
  ];
};

// Execute a requested tool after enforcing backend authorization.
export const executeAiTool = async (name, args = {}, user) => {
  if (!user?._id || !["user", "admin"].includes(user.role)) {
    const error = new Error("Authenticated user information is required");
    error.statusCode = 401;
    throw error;
  }

  if (adminOnlyTools.has(name) && user.role !== "admin") {
    const error = new Error(
      "You are not authorized to access this information",
    );
    error.statusCode = 403;
    throw error;
  }

  const handler = toolHandlers[name];

  if (!handler) {
    const error = new Error("Unknown or unavailable AI tool");
    error.statusCode = 400;
    throw error;
  }

  return await handler(args, user);
};
