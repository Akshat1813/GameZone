import { getAllGamesService } from "./gameService.js";
import { getAllStationsService } from "./stationService.js";
import { getAvailableFoodMenuService } from "./foodMenuItemService.js";
import {
  getMySessionsService,
  checkStationAvailabilityService,
} from "./sessionService.js";
import { getMyFoodOrdersService } from "./foodOrderService.js";
import {
  getBookingAnalytics,
  getRevenueAnalytics,
  getFoodOrderAnalytics,
  getStationUtilizationAnalytics,
  getGameAnalytics,
} from "./aiAnalyticsService.js";

const normalizePlatformName = (value) => {
  const normalized =
    typeof value === "string" ? value.trim().toLowerCase() : "";

  const aliases = {
    "playstation 5": "ps5",
    playstation5: "ps5",
    "playstation 4": "ps4",
    playstation4: "ps4",
    xbox: "xbox series x",
  };

  return aliases[normalized] || normalized;
};

const formatDateTimeIST = (date) => {
  if (!date) return null;

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  return `${parsedDate.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  })} IST`;
};

// Customer and admin: retrieve games currently available at GameZone.

export const getAvailableGames = async () => {
  const games = await getAllGamesService();

  return games
    .filter((game) => game.available)
    .map((game) => ({
      name: game.name,
      description: game.description,
      genres: game.genre || [],
      platforms: (game.platforms || []).map((platform) => platform.name),
      localMultiplayer: game.localMultiplayer,
      supportedAccessories: game.supportedAccessories || [],
      rating: game.gameRating,
    }));
};

// Customer and admin: retrieve gaming stations.
// When a platform preference exists, return only matching stations.
export const getAvailableStations = async ({
  preferredPlatform = null,
} = {}) => {
  const stations = await getAllStationsService();

  const filteredStations = preferredPlatform
    ? stations.filter(
        (station) =>
          normalizePlatformName(station.platform?.name) ===
          normalizePlatformName(preferredPlatform),
      )
    : stations;

  return filteredStations.map((station) => ({
    stationNumber: station.stationNumber,
    name: station.name,
    platform: station.platform?.name || "Unknown",
    hourlyRate: station.hourlyRate,
    halfHourlyRate: station.halfHourlyRate,
    controllerCount: station.controllerCount,
    tvSize: station.tvSize,
    status: station.status,
    games: (station.games || []).map((game) => game.name),
    accessories: (station.accessories || []).map((accessory) => ({
      name: accessory.name,
      hourlyRate: accessory.hourlyRate,
      halfHourlyRate: accessory.halfHourlyRate,
    })),
  }));
};

export const checkStationAvailability = async ({
  stationNumber,
  scheduledDate,
  durationInMinutes,
}) => {
  if (!Number.isInteger(stationNumber)) {
    throw new Error("A valid station number is required.");
  }

  const stations = await getAllStationsService();

  const station = stations.find((item) => item.stationNumber === stationNumber);

  if (!station) {
    throw new Error("Station not found.");
  }

  return await checkStationAvailabilityService({
    stationId: station._id,
    scheduledDate,
    durationInMinutes,
  });
};

// Customer and admin: retrieve currently available food menu items.
export const getAvailableFoodMenu = async () => {
  const menuItems = await getAvailableFoodMenuService();

  return menuItems.map((item) => ({
    name: item.name,
    description: item.description,
    category: item.category?.name || "Other",
    price: item.price,
    stockQuantity: item.stockQuantity,
    inStock: item.stockQuantity > 0,
  }));
};

// Customer: retrieve only their own booking history.
export const getMyBookingHistory = async (userId) => {
  if (!userId) {
    throw new Error("User ID is required");
  }

  const sessions = await getMySessionsService(userId);

  return sessions.map((session) => ({
    scheduledDate: formatDateTimeIST(session.scheduledDate),
    durationInMinutes: session.durationInMinutes,
    sessionStatus: session.sessionStatus,

    station: {
      name: session.station?.name,
      stationNumber: session.station?.stationNumber,
      platform: session.station?.platform?.name,
    },

    game: session.games?.name || "Unknown",

    extraControllers: session.extraControllers || 0,

    accessories: (session.accessories || []).map((accessory) => ({
      name: accessory.name,
      amount: accessory.amount,
    })),

    payment: {
      status: session.payment?.status,
      totalAmount: session.payment?.totalAmount,
      paidAmount: session.payment?.paidAmount,
      pendingAmount: session.payment?.pendingAmount,
    },

    actualStartTime: formatDateTimeIST(session.actualStartTime),
    actualEndTime: formatDateTimeIST(session.actualEndTime),
  }));
};

// Customer: retrieve only their own food-order history.
export const getMyFoodOrderHistory = async (userId) => {
  if (!userId) {
    throw new Error("User ID is required");
  }

  const orders = await getMyFoodOrdersService(userId);

  return orders.map((order) => ({
    items: (order.items || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
    })),

    totalAmount: order.totalAmount,
    orderStatus: order.status,

    payment: {
      status: order.payment?.status || "Pending",
      paidAmount: order.payment?.paidAmount || 0,
    },

    notes: order.notes || "",
    createdAt: formatDateTimeIST(order.createdAt),
  }));
};

// Admin: retrieve aggregate booking analytics.
export const getAdminBookingAnalytics = async (dateRange = {}) => {
  return await getBookingAnalytics(dateRange);
};

// Admin: retrieve revenue and payment analytics.
export const getAdminRevenueAnalytics = async (dateRange = {}) => {
  return await getRevenueAnalytics(dateRange);
};

// Admin: retrieve food order analytics.
export const getAdminFoodOrderAnalytics = async (dateRange = {}) => {
  return await getFoodOrderAnalytics(dateRange);
};

// Admin: retrieve station utilization analytics.
export const getAdminStationUtilizationAnalytics = async (dateRange = {}) => {
  return await getStationUtilizationAnalytics(dateRange);
};

// Admin: retrieve game popularity and booking analytics.
export const getAdminGameAnalytics = async (dateRange = {}) => {
  return await getGameAnalytics(dateRange);
};
