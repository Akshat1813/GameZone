import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAllSessions,
  getSessionById,
  updateSessionPayment,
  verifySessionStart,
  extendSession,
  verifySessionEnd,
  cancelSession,
  regenerateSessionOtp,
  markSessionNoShow,
} from "../../../api/sessionApi.js";

import {
  getAllFoodOrders,
  confirmFoodOrderRefund,
  acceptFoodOrder,
  updateFoodOrderStatus,
  cancelFoodOrder,
} from "../../../api/foodApi.js";

import "./Bookings.css";

const SESSION_STATUSES = [
  "Pending",
  "Active",
  "Completed",
  "Cancelled",
  "No Show",
];

const PAYMENT_STATUSES = ["Pending", "Paid", "Refunded"];

const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Wallet"];

const CANCELLATION_REASONS = [
  "Customer requested cancellation",
  "Payment not completed",
  "Station/equipment unavailable",
  "Operational issue",
  "Other",
];

const EXTENSION_OPTIONS = [
  { label: "30 Minutes", value: 30 },
  { label: "60 Minutes", value: 60 },
  { label: "90 Minutes", value: 90 },
  { label: "120 Minutes", value: 120 },
];

const formatCurrency = (amount = 0) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const formatDate = (date) => {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date) => {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatTimerDuration = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
};

const getSessionTimer = (session, currentTime) => {
  const startTimestamp = new Date(session?.actualStartTime).getTime();
  const duration = Number(session?.durationInMinutes);

  const expectedEndTimestamp = startTimestamp + duration * 60 * 1000;

  const isValid =
    session?.sessionStatus === "Active" &&
    Boolean(session?.actualStartTime) &&
    Number.isFinite(startTimestamp) &&
    Number.isFinite(expectedEndTimestamp) &&
    duration > 0;

  if (!isValid) {
    return null;
  }

  const isOvertime = currentTime >= expectedEndTimestamp;

  const totalSeconds = isOvertime
    ? Math.floor((currentTime - expectedEndTimestamp) / 1000)
    : Math.ceil((expectedEndTimestamp - currentTime) / 1000);

  return {
    expectedEndTimestamp,
    isOvertime,
    totalSeconds,
  };
};

// const getId = (value) => {
//   if (!value) return "";
//   return typeof value === "object" ? value._id : value;
// };

const getCustomerName = (session) => {
  const user = session?.user;

  if (!user) return "Unknown Customer";

  return (
    user.name ||
    user.fullName ||
    user.username ||
    user.email ||
    "Unknown Customer"
  );
};

const getStationName = (session) => {
  const station = session?.station;

  if (!station) return "Unknown Station";

  return (
    station.name || station.stationName || station.slug || "Unknown Station"
  );
};

const getGameNames = (session) => {
  if (!session?.games) return "—";

  const games = Array.isArray(session.games) ? session.games : [session.games];

  return (
    games
      .map((game) => game?.name || game?.title)
      .filter(Boolean)
      .join(", ") || "—"
  );
};

const getBookingDateRange = (filter, customStart, customEnd) => {
  const now = new Date();

  const startOfDay = (date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const endOfDay = (date) =>
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      23,
      59,
      59,
      999,
    );

  if (filter === "Today") {
    return {
      start: startOfDay(now),
      end: endOfDay(now),
    };
  }

  if (filter === "This Week") {
    const start = startOfDay(now);
    const day = start.getDay();
    const daysSinceMonday = day === 0 ? 6 : day - 1;

    start.setDate(start.getDate() - daysSinceMonday);

    const end = new Date(start);
    end.setDate(end.getDate() + 6);

    return {
      start,
      end: endOfDay(end),
    };
  }

  if (filter === "This Month") {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };
  }

  if (filter === "Custom") {
    return {
      start: customStart ? new Date(`${customStart}T00:00:00`) : null,
      end: customEnd ? new Date(`${customEnd}T23:59:59.999`) : null,
    };
  }

  return { start: null, end: null };
};

function Bookings() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [foodOrders, setFoodOrders] = useState([]);
  const [foodOrdersLoading, setFoodOrdersLoading] = useState(false);
  const [refundLoadingId, setRefundLoadingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");

  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentType, setPaymentType] = useState("booking");
  const [startOtp, setStartOtp] = useState("");
  const [endOtp, setEndOtp] = useState("");
  const [additionalDuration, setAdditionalDuration] = useState(30);
  const [actionType, setActionType] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [customCancellationReason, setCustomCancellationReason] = useState("");
  const [dateFilter, setDateFilter] = useState("All Time");
  const [currentTime, setCurrentTime] = useState(0);
  const [foodOrderActionLoadingId, setFoodOrderActionLoadingId] =
    useState(null);

  // useEffect(() => {
  //   const updateCurrentTime = () => {
  //     setCurrentTime(Date.now());
  //   };

  //   updateCurrentTime();

  //   const timer = setInterval(updateCurrentTime, 30000);

  //   return () => clearInterval(timer);
  // }, []);

  //   useEffect(() => {
  //     const timer = setInterval(() => {
  //       setCurrentTime(Date.now());
  //     }, 30000);

  //     return () => clearInterval(timer);
  //   }, []);

  useEffect(() => {
    const updateCurrentTime = () => {
      setCurrentTime(Date.now());
    };

    updateCurrentTime();

    const timer = setInterval(updateCurrentTime, 1000);

    return () => clearInterval(timer);
  }, []);

  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllSessions();

      setSessions(data);
    } catch (err) {
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSessions();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadSessions]);

  const loadSessionFoodOrders = async (sessionId) => {
    try {
      setFoodOrdersLoading(true);

      const orders = await getAllFoodOrders();

      const sessionOrders = orders.filter((order) => {
        const orderSessionId =
          typeof order.session === "object"
            ? order.session?._id
            : order.session;

        return String(orderSessionId) === String(sessionId);
      });

      setFoodOrders(sessionOrders);
    } catch (err) {
      setFoodOrders([]);
      setError(err.message || "Failed to load food orders.");
    } finally {
      setFoodOrdersLoading(false);
    }
  };

  const loadSessionDetails = async (sessionId) => {
    try {
      setDetailsLoading(true);
      setError("");
      setFoodOrders([]);

      const data = await getSessionById(sessionId);

      setSelectedSession(data);

      await loadSessionFoodOrders(sessionId);
    } catch (err) {
      setError(err.message || "Failed to load booking details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const refreshSelectedSession = async () => {
    if (!selectedSession?._id) return;

    await loadSessions();
    await loadSessionDetails(selectedSession._id);
  };

  const closeDetails = () => {
    if (actionLoading) return;

    setSelectedSession(null);
    setActionType("");
    setStartOtp("");
    setEndOtp("");
    setAdditionalDuration(30);
    setPaymentMethod("Cash");
    setPaymentType("booking");
    setCancellationReason("");
    setCustomCancellationReason("");
  };

  const handleActionSuccess = async (message) => {
    setSuccess(message);
    setError("");
    setActionType("");
    setStartOtp("");
    setEndOtp("");
    setCancellationReason("");
    setCustomCancellationReason("");
    await refreshSelectedSession();
  };

  const handleCollectPayment = async () => {
    if (!selectedSession?._id) return;

    try {
      setActionLoading(true);
      setError("");

      await updateSessionPayment(
        selectedSession._id,
        paymentType,
        paymentMethod,
      );

      const successMessage =
        paymentType === "food"
          ? "Food payment collected successfully."
          : paymentType === "extension"
            ? "Extension payment collected successfully."
            : "Booking payment collected successfully.";

      await handleActionSuccess(successMessage);
    } catch (err) {
      setError(err.message || "Failed to collect payment.");
    } finally {
      setActionLoading(false);
    }
  };
  const handleConfirmFoodOrderRefund = async (order) => {
    if (!order?._id) return;

    if (
      order.status !== "Cancelled" ||
      order.payment?.status !== "Refund Initiated"
    ) {
      setError("This food order is not eligible for refund confirmation.");
      return;
    }

    const confirmed = window.confirm(
      `Confirm that ₹${Number(order.payment?.paidAmount || 0).toLocaleString(
        "en-IN",
      )} has actually been refunded to the customer?`,
    );

    if (!confirmed) return;

    try {
      setRefundLoadingId(order._id);
      setError("");
      setSuccess("");

      await confirmFoodOrderRefund(order._id);

      setSuccess("Food order refund confirmed successfully.");

      await refreshSelectedSession();
    } catch (err) {
      setError(err.message || "Failed to confirm food order refund.");
    } finally {
      setRefundLoadingId(null);
    }
  };
  const handleFoodOrderAction = async (order, action) => {
    if (!order?._id) return;

    if (foodOrderActionLoadingId) return;

    if (action === "cancel") {
      const isPaid = order.payment?.status === "Paid";

      const confirmationMessage = isPaid
        ? "Are you sure you want to cancel this food order?\n\nThe payment refund will be marked as Refund Initiated. You must separately confirm the refund after actually returning the money to the customer."
        : "Are you sure you want to cancel this food order?";

      if (!window.confirm(confirmationMessage)) return;
    }

    const actionMessages = {
      accept: "Food order accepted successfully.",
      Preparing: "Food order marked as Preparing.",
      Ready: "Food order marked as Ready.",
      Delivered: "Food order marked as Delivered.",
      cancel: "Food order cancelled successfully.",
    };

    try {
      setFoodOrderActionLoadingId(order._id);
      setError("");
      setSuccess("");

      if (action === "accept") {
        await acceptFoodOrder(order._id);
      } else if (action === "cancel") {
        await cancelFoodOrder(order._id);
      } else {
        await updateFoodOrderStatus(order._id, action);
      }

      setSuccess(actionMessages[action]);

      await refreshSelectedSession();
    } catch (err) {
      setError(err.message || "Failed to update food order.");
    } finally {
      setFoodOrderActionLoadingId(null);
    }
  };

  const handleVerifyStart = async (event) => {
    event.preventDefault();

    if (!startOtp.trim()) {
      setError("Please enter the start OTP.");
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      await verifySessionStart(selectedSession._id, startOtp.trim());

      await handleActionSuccess("Session started successfully.");
    } catch (err) {
      setError(err.message || "Failed to verify start OTP.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExtendSession = async (event) => {
    event.preventDefault();

    try {
      setActionLoading(true);
      setError("");

      await extendSession(selectedSession._id, Number(additionalDuration));

      setPaymentType("extension");
      setActionType("payment");

      await refreshSelectedSession();

      setSuccess("Session extended. Collect the extension payment next.");
    } catch (err) {
      setError(err.message || "Failed to extend session.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyEnd = async (event) => {
    event.preventDefault();

    if (!endOtp.trim()) {
      setError("Please enter the end OTP.");
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      await verifySessionEnd(selectedSession._id, endOtp.trim());

      await handleActionSuccess("Session completed successfully.");
    } catch (err) {
      if (err.status === 409 && err.data?.pendingFoodOrders) {
        setError(
          "Session cannot be completed. Please ensure all food orders are delivered or cancelled.",
        );

        setFoodOrders(err.data.pendingFoodOrders);
      } else {
        setError(err.message || "Failed to verify end OTP.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelSession = async (event) => {
    event.preventDefault();

    if (!cancellationReason) {
      setError("Please select a cancellation reason.");
      return;
    }

    const finalReason =
      cancellationReason === "Other"
        ? customCancellationReason.trim()
        : cancellationReason;

    if (!finalReason) {
      setError("Please enter the cancellation reason.");
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      await cancelSession(selectedSession._id, finalReason);

      await handleActionSuccess("Booking/session cancelled successfully.");
    } catch (err) {
      setError(err.message || "Failed to cancel the session.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkNoShow = async () => {
    if (!selectedSession?._id) return;

    const confirmed = window.confirm(
      "Are you sure you want to mark this booking as No Show?",
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");

      await markSessionNoShow(selectedSession._id);

      await handleActionSuccess("Booking marked as No Show successfully.");
    } catch (err) {
      setError(err.message || "Failed to mark booking as No Show.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegenerateOtp = async (otpType) => {
    try {
      setActionLoading(true);
      setError("");

      await regenerateSessionOtp(selectedSession._id, otpType);

      await handleActionSuccess(
        `${otpType === "start" ? "Start" : "End"} OTP regenerated successfully.`,
      );
    } catch (err) {
      setError(err.message || "Failed to regenerate OTP.");
    } finally {
      setActionLoading(false);
    }
  };

  const dateRange = useMemo(
    () => getBookingDateRange(dateFilter, customStartDate, customEndDate),
    [dateFilter, customStartDate, customEndDate],
  );

  const dateFilteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      if (!dateRange.start && !dateRange.end) {
        return true;
      }

      if (!session.scheduledDate) {
        return false;
      }

      const bookingDate = new Date(session.scheduledDate);

      if (Number.isNaN(bookingDate.getTime())) {
        return false;
      }

      if (dateRange.start && bookingDate < dateRange.start) {
        return false;
      }

      if (dateRange.end && bookingDate > dateRange.end) {
        return false;
      }

      return true;
    });
  }, [sessions, dateRange]);

  const filteredSessions = useMemo(() => {
    return dateFilteredSessions.filter((session) => {
      const customerName = getCustomerName(session).toLowerCase();
      const stationName = getStationName(session).toLowerCase();
      const gameNames = getGameNames(session).toLowerCase();
      const sessionId = String(session._id || "").toLowerCase();

      const searchValue = search.trim().toLowerCase();

      const matchesSearch =
        !searchValue ||
        customerName.includes(searchValue) ||
        stationName.includes(searchValue) ||
        gameNames.includes(searchValue) ||
        sessionId.includes(searchValue);

      const matchesSession =
        sessionFilter === "All" || session.sessionStatus === sessionFilter;

      const matchesPayment =
        paymentFilter === "All" || session.payment?.status === paymentFilter;

      return matchesSearch && matchesSession && matchesPayment;
    });
  }, [dateFilteredSessions, search, sessionFilter, paymentFilter]);

  const stats = useMemo(() => {
    const total = dateFilteredSessions.length;

    const pending = dateFilteredSessions.filter(
      (session) => session.sessionStatus === "Pending",
    ).length;

    const active = dateFilteredSessions.filter(
      (session) => session.sessionStatus === "Active",
    ).length;

    const completed = dateFilteredSessions.filter(
      (session) => session.sessionStatus === "Completed",
    ).length;

    const revenue = dateFilteredSessions.reduce(
      (totalAmount, session) =>
        totalAmount + Number(session.payment?.paidAmount || 0),
      0,
    );

    return {
      total,
      pending,
      active,
      completed,
      revenue,
    };
  }, [dateFilteredSessions]);

  const payment = selectedSession?.payment || {};
  const otp = selectedSession?.otp || {};

  const pendingAmount = Number(payment.pendingAmount || 0);

  const pendingFoodAmount = Number(selectedSession?.pendingFoodAmount || 0);

  const hasPendingFoodPayment = pendingFoodAmount > 0;

  const hasPendingExtension = Array.isArray(selectedSession?.extensions)
    ? selectedSession.extensions.some((extension) => !extension.paid)
    : false;

  const pendingExtensionAmount = Array.isArray(selectedSession?.extensions)
    ? selectedSession.extensions.reduce(
        (total, extension) =>
          total + (extension.paid ? 0 : Number(extension.amount || 0)),
        0,
      )
    : 0;

  const canCollectBookingPayment =
    selectedSession?.sessionStatus === "Pending" &&
    payment.status === "Pending";

  const canCollectFoodPayment =
    selectedSession?.sessionStatus === "Active" && hasPendingFoodPayment;

  const canCollectExtensionPayment =
    selectedSession?.sessionStatus === "Active" && hasPendingExtension;

  const canVerifyStart =
    selectedSession?.sessionStatus === "Pending" && payment.status === "Paid";

  const canVerifyEnd =
    selectedSession?.sessionStatus === "Active" &&
    payment.status === "Paid" &&
    pendingAmount <= 0 &&
    !hasPendingExtension &&
    !hasPendingFoodPayment;

  //   const canCancel = ["Pending", "Active"].includes(
  //     selectedSession?.sessionStatus,
  //   );

  const canCancel = selectedSession?.sessionStatus === "Pending";

  const canMarkNoShow =
    selectedSession?.sessionStatus === "Pending" &&
    selectedSession?.scheduledDate &&
    currentTime >=
      new Date(selectedSession.scheduledDate).getTime() + 30 * 60 * 1000;
  // console.log("Current time:", new Date(currentTime).toISOString());

  // console.log("Scheduled time:", selectedSession?.scheduledDate);

  // console.log(
  //   "No Show allowed from:",
  //   new Date(
  //     new Date(selectedSession?.scheduledDate).getTime() +
  //       30 * 60 * 1000,
  //   ).toISOString(),
  // );

  // console.log("Can mark No Show:", canMarkNoShow);
  const getStatusClass = (status) =>
    String(status || "unknown")
      .toLowerCase()
      .replace(/\s+/g, "-");

  return (
    <div className="bookings-page">
      {/* Page Header */}
      <div className="bookings-header">
        <div>
          <p className="bookings-eyebrow">GAMEZONE ADMINISTRATION</p>
          <h1>Bookings & Sessions</h1>
          <p className="bookings-subtitle">
            Manage customer bookings, payments, gaming sessions and extensions.
          </p>
        </div>

        <button
          type="button"
          className="bookings-primary-button"
          onClick={loadSessions}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Bookings"}
        </button>
      </div>

      {/* Feedback */}
      {/* Page-Level Feedback */}
      {error && !selectedSession && (
        <div className="bookings-feedback error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {success && !selectedSession && (
        <div className="bookings-feedback success">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            ×
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="bookings-summary">
        <div className="bookings-summary-card">
          <span>Total Bookings</span>
          <strong>{stats.total}</strong>
        </div>

        <div className="bookings-summary-card">
          <span>Pending</span>
          <strong>{stats.pending}</strong>
        </div>

        <div className="bookings-summary-card">
          <span>Active Sessions</span>
          <strong>{stats.active}</strong>
        </div>

        <div className="bookings-summary-card">
          <span>Completed</span>
          <strong>{stats.completed}</strong>
        </div>

        <div className="bookings-summary-card">
          <span>Total Collected</span>
          <strong>{formatCurrency(stats.revenue)}</strong>
        </div>
      </div>

      {/* Bookings Table */}
      <section className="bookings-section">
        <div className="bookings-section-header">
          <div>
            <h2>All Bookings</h2>
            <p>
              {filteredSessions.length} of {sessions.length} bookings displayed
            </p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bookings-toolbar">
          <input
            type="text"
            placeholder="Search customer, station, game or booking ID..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          >
            <option value="All Time">All Time</option>
            <option value="Today">Today</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="Custom">Custom Date Range</option>
          </select>

          {dateFilter === "Custom" && (
            <>
              <input
                type="date"
                value={customStartDate}
                max={customEndDate || undefined}
                onChange={(event) => setCustomStartDate(event.target.value)}
                aria-label="Start date"
              />

              <input
                type="date"
                value={customEndDate}
                min={customStartDate || undefined}
                onChange={(event) => setCustomEndDate(event.target.value)}
                aria-label="End date"
              />
            </>
          )}

          <select
            value={sessionFilter}
            onChange={(event) => setSessionFilter(event.target.value)}
          >
            <option value="All">All Session Statuses</option>
            {SESSION_STATUSES.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(event) => setPaymentFilter(event.target.value)}
          >
            <option value="All">All Payment Statuses</option>
            {PAYMENT_STATUSES.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="bookings-empty">
            <h3>Loading Bookings</h3>
            <p>Please wait while we retrieve the bookings.</p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="bookings-empty">
            <h3>No Bookings Found</h3>
            <p>
              {sessions.length === 0
                ? "There are no bookings available yet."
                : "Try changing your search or filter criteria."}
            </p>
          </div>
        ) : (
          <div className="bookings-table-wrapper">
            <table className="bookings-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Station</th>
                  <th>Game</th>
                  <th>Scheduled Date</th>
                  <th>Duration</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Session</th>
                  <th>Time Remaining</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredSessions.map((session) => (
                  <tr key={session._id}>
                    <td>
                      <div className="bookings-customer-cell">
                        <strong>{getCustomerName(session)}</strong>
                        <small>{session.user?.email || "—"}</small>
                      </div>
                    </td>

                    <td>{getStationName(session)}</td>

                    <td>{getGameNames(session)}</td>

                    <td>{formatDateTime(session.scheduledDate)}</td>

                    <td>{Number(session.durationInMinutes || 0) / 60} hrs</td>

                    <td>{formatCurrency(session.payment?.totalAmount)}</td>

                    <td>
                      <span
                        className={`bookings-status ${getStatusClass(
                          session.payment?.status,
                        )}`}
                      >
                        {session.payment?.status || "Unknown"}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`bookings-status ${getStatusClass(
                          session.sessionStatus,
                        )}`}
                      >
                        {session.sessionStatus || "Unknown"}
                      </span>
                    </td>

                    <td>
                      {session.sessionStatus === "Active"
                        ? (() => {
                            const timer = getSessionTimer(session, currentTime);

                            if (!timer) return "—";

                            return (
                              <div
                                className={`bookings-table-timer ${
                                  timer.isOvertime ? "overtime" : ""
                                }`}
                              >
                                <strong>
                                  {formatTimerDuration(timer.totalSeconds)}
                                </strong>
                                <small>
                                  {timer.isOvertime ? "Overtime" : "Remaining"}
                                </small>
                              </div>
                            );
                          })()
                        : "—"}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="bookings-view-button"
                        onClick={() => loadSessionDetails(session._id)}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Booking Details Modal */}
      {selectedSession && (
        <div
          className="bookings-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails();
            }
          }}
        >
          <div className="bookings-modal">
            {/* Modal Feedback */}
            {error && (
              <div className="bookings-feedback error">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")}>
                  ×
                </button>
              </div>
            )}

            {success && (
              <div className="bookings-feedback success">
                <span>{success}</span>
                <button type="button" onClick={() => setSuccess("")}>
                  ×
                </button>
              </div>
            )}
            <div className="bookings-modal-header">
              <div>
                <p>BOOKING DETAILS</p>
                <h2>Manage Session</h2>
                <span>ID: {selectedSession._id}</span>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                disabled={actionLoading}
              >
                ×
              </button>
            </div>

            {detailsLoading ? (
              <div className="bookings-empty">
                <h3>Loading Details</h3>
              </div>
            ) : (
              <div className="bookings-modal-content">
                {/* Customer and Session Information */}
                <div className="bookings-detail-section">
                  <h3>Customer Information</h3>

                  <div className="bookings-detail-grid">
                    <div>
                      <span>Customer</span>
                      <strong>{getCustomerName(selectedSession)}</strong>
                    </div>

                    <div>
                      <span>Email</span>
                      <strong>{selectedSession.user?.email || "—"}</strong>
                    </div>

                    <div>
                      <span>Phone</span>
                      <strong>
                        {selectedSession.user?.phone ||
                          selectedSession.user?.mobile ||
                          "—"}
                      </strong>
                    </div>

                    <div>
                      <span>Station</span>
                      <strong>{getStationName(selectedSession)}</strong>
                    </div>

                    <div>
                      <span>Games</span>
                      <strong>{getGameNames(selectedSession)}</strong>
                    </div>

                    <div>
                      <span>Scheduled Date</span>
                      <strong>
                        {formatDateTime(selectedSession.scheduledDate)}
                      </strong>
                    </div>

                    <div>
                      <span>Duration</span>
                      <strong>
                        {selectedSession.durationInMinutes || 0} minutes
                      </strong>
                    </div>

                    <div>
                      <span>Accessories</span>
                      <strong>
                        {Array.isArray(selectedSession.accessories) &&
                        selectedSession.accessories.length > 0
                          ? selectedSession.accessories
                              .map((accessory) => accessory.name)
                              .join(", ")
                          : "No Accessories"}
                      </strong>
                    </div>

                    <div>
                      <span>Created On</span>
                      <strong>{formatDate(selectedSession.createdAt)}</strong>
                    </div>

                    <div>
                      <span>Actual Start</span>
                      <strong>
                        {formatDateTime(selectedSession.actualStartTime)}
                      </strong>
                    </div>

                    <div>
                      <span>Actual End</span>
                      <strong>
                        {formatDateTime(selectedSession.actualEndTime)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Active Session Timer */}
                {selectedSession.sessionStatus === "Active" &&
                  (() => {
                    const timer = getSessionTimer(selectedSession, currentTime);

                    if (!timer) return null;

                    return (
                      <div
                        className={`bookings-detail-section bookings-active-timer ${
                          timer.isOvertime ? "overtime" : ""
                        }`}
                      >
                        <h3>
                          {timer.isOvertime
                            ? "Session Overtime"
                            : "Active Session Timer"}
                        </h3>

                        <div className="bookings-timer-content">
                          <div className="bookings-timer-info">
                            <div>
                              <span>Started At</span>
                              <strong>
                                {formatDateTime(
                                  selectedSession.actualStartTime,
                                )}
                              </strong>
                            </div>

                            <div>
                              <span>Expected End</span>
                              <strong>
                                {formatDateTime(
                                  new Date(timer.expectedEndTimestamp),
                                )}
                              </strong>
                            </div>
                          </div>

                          <div className="bookings-timer-display">
                            <span>
                              {timer.isOvertime
                                ? "Overtime Elapsed"
                                : "Time Remaining"}
                            </span>

                            <strong>
                              {formatTimerDuration(timer.totalSeconds)}
                            </strong>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                {/* Session Notes */}
                <div className="bookings-detail-section">
                  <h3>Session Notes</h3>

                  <div className="bookings-history-list">
                    <div>
                      <span>
                        {selectedSession.notes?.trim()
                          ? selectedSession.notes
                          : "No notes added for this session."}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status */}
                <div className="bookings-detail-section">
                  <h3>Current Status</h3>

                  <div className="bookings-status-row">
                    <div>
                      <span>Session Status</span>
                      <span
                        className={`bookings-status ${getStatusClass(
                          selectedSession.sessionStatus,
                        )}`}
                      >
                        {selectedSession.sessionStatus}
                      </span>
                    </div>

                    <div>
                      <span>Payment Status</span>
                      <span
                        className={`bookings-status ${getStatusClass(
                          payment.status,
                        )}`}
                      >
                        {payment.status || "Unknown"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Payment Breakdown */}
                <div className="bookings-detail-section">
                  <h3>Payment Breakdown</h3>

                  <div className="bookings-payment-list">
                    <div>
                      <span>Gaming Amount</span>
                      <strong>{formatCurrency(payment.gamingAmount)}</strong>
                    </div>
                    <div>
                      <span>Accessory Amount</span>
                      <strong>{formatCurrency(payment.accessoryAmount)}</strong>
                    </div>

                    <div>
                      <span>Discount</span>
                      <strong>{formatCurrency(payment.discount)}</strong>
                    </div>

                    <div>
                      <span>Food Amount</span>
                      <strong>{formatCurrency(payment.foodAmount)}</strong>
                    </div>

                    <div>
                      <span>Total Amount</span>
                      <strong>{formatCurrency(payment.totalAmount)}</strong>
                    </div>

                    <div>
                      <span>Paid Amount</span>
                      <strong>{formatCurrency(payment.paidAmount)}</strong>
                    </div>

                    <div>
                      <span>Pending Amount</span>
                      <strong>{formatCurrency(payment.pendingAmount)}</strong>
                    </div>

                    <div className="bookings-payment-total">
                      <span>Payment Method</span>
                      <strong>{payment.paymentMethod || "—"}</strong>
                    </div>
                  </div>
                </div>

                {/* Accessory Details */}
                {Array.isArray(selectedSession.accessories) &&
                  selectedSession.accessories.length > 0 && (
                    <div className="bookings-detail-section">
                      <h3>Booked Accessories</h3>

                      <div className="bookings-extension-list">
                        {selectedSession.accessories.map((accessory, index) => (
                          <div key={`${accessory.name}-${index}`}>
                            <div>
                              <strong>{accessory.name}</strong>
                              <span>
                                Hourly Rate:{" "}
                                {formatCurrency(accessory.hourlyRate)}
                              </span>
                              <span>
                                Half-Hourly Rate:{" "}
                                {formatCurrency(accessory.halfHourlyRate)}
                              </span>
                            </div>

                            <strong>{formatCurrency(accessory.amount)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Food Orders */}
                <div className="bookings-detail-section">
                  <h3>Food Orders</h3>

                  {foodOrdersLoading ? (
                    <div className="bookings-empty">
                      <p>Loading food orders...</p>
                    </div>
                  ) : foodOrders.length === 0 ? (
                    <div className="bookings-empty">
                      <p>No food orders found for this session.</p>
                    </div>
                  ) : (
                    <div className="bookings-history-list">
                      {foodOrders.map((order) => {
                        const orderPayment = order.payment || {};

                        const canConfirmRefund =
                          order.status === "Cancelled" &&
                          orderPayment.status === "Refund Initiated";
                        const foodOrderActions = {
                          Placed: [
                            {
                              label: "Accept Order",
                              action: "accept",
                              className: "bookings-primary-button",
                            },
                            {
                              label: "Cancel Order",
                              action: "cancel",
                              className: "bookings-danger-button",
                            },
                          ],
                          Accepted: [
                            {
                              label: "Mark Preparing",
                              action: "Preparing",
                              className: "bookings-primary-button",
                            },
                          ],
                          Preparing: [
                            {
                              label: "Mark Ready",
                              action: "Ready",
                              className: "bookings-primary-button",
                            },
                          ],
                          Ready: [
                            {
                              label: "Mark Delivered",
                              action: "Delivered",
                              className: "bookings-primary-button",
                            },
                          ],
                        };

                        const availableFoodOrderActions =
                          foodOrderActions[order.status] || [];

                        const isFoodOrderActionLoading =
                          foodOrderActionLoadingId === order._id;

                        return (
                          <div key={order._id}>
                            <div>
                              <strong>
                                Food Order #
                                {String(order._id).slice(-6).toUpperCase()}
                              </strong>

                              <span>
                                Ordered: {formatDateTime(order.createdAt)}
                              </span>

                              <span>
                                Order Status: {order.status || "Unknown"}
                              </span>

                              <span>
                                Payment Status:{" "}
                                {orderPayment.status || "Unknown"}
                              </span>
                            </div>

                            <div>
                              <strong>
                                {formatCurrency(order.totalAmount)}
                              </strong>

                              <span>
                                Paid: {formatCurrency(orderPayment.paidAmount)}
                              </span>

                              <span>
                                Method: {orderPayment.paymentMethod || "—"}
                              </span>

                              <span>
                                Payment Date:{" "}
                                {formatDateTime(orderPayment.receivedAt)}
                              </span>
                            </div>

                            <div className="bookings-food-order-items">
                              <strong>Ordered Items</strong>

                              {Array.isArray(order.items) &&
                                order.items.map((item, index) => (
                                  <div key={`${order._id}-${index}`}>
                                    <span>
                                      {item.name} × {item.quantity}
                                    </span>
                                    <br />
                                    <strong>
                                      {formatCurrency(item.subtotal)}
                                    </strong>
                                  </div>
                                ))}
                            </div>

                            {order.notes && (
                              <div>
                                <span>Notes: {order.notes}</span>
                              </div>
                            )}

                            {canConfirmRefund && (
                              <button
                                type="button"
                                className="bookings-primary-button"
                                onClick={() =>
                                  handleConfirmFoodOrderRefund(order)
                                }
                                disabled={
                                  actionLoading || refundLoadingId === order._id
                                }
                              >
                                {refundLoadingId === order._id
                                  ? "Confirming Refund..."
                                  : "Confirm Refund"}
                              </button>
                            )}
                            {availableFoodOrderActions.length > 0 && (
                              <div className="bookings-actions">
                                {availableFoodOrderActions.map((item) => (
                                  <button
                                    key={item.action}
                                    type="button"
                                    className={item.className}
                                    onClick={() =>
                                      handleFoodOrderAction(order, item.action)
                                    }
                                    disabled={
                                      actionLoading ||
                                      foodOrderActionLoadingId !== null
                                    }
                                  >
                                    {isFoodOrderActionLoading
                                      ? item.action === "accept"
                                        ? "Accepting..."
                                        : item.action === "cancel"
                                          ? "Cancelling..."
                                          : "Updating..."
                                      : item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Extensions */}
                {Array.isArray(selectedSession.extensions) &&
                  selectedSession.extensions.length > 0 && (
                    <div className="bookings-detail-section">
                      <h3>Session Extensions</h3>

                      <div className="bookings-extension-list">
                        {selectedSession.extensions.map((extension, index) => (
                          <div key={extension._id || index}>
                            <div>
                              <strong>{extension.minutes} Minutes</strong>
                              <span>
                                {extension.paid ? "Paid" : "Payment Pending"}
                              </span>
                              <span>
                                Accessory Amount:{" "}
                                {formatCurrency(extension.accessoryAmount || 0)}
                              </span>
                            </div>

                            <strong>{formatCurrency(extension.amount)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* OTP Information */}
                {(selectedSession.sessionStatus === "Pending" ||
                  selectedSession.sessionStatus === "Active") && (
                  <div className="bookings-detail-section">
                    <h3>OTP Management</h3>

                    <div className="bookings-otp-list">
                      {selectedSession.sessionStatus === "Pending" && (
                        <div>
                          <span>Start OTP</span>
                          <strong>
                            {otp.startOtp ? "Available" : "Not Available"}
                          </strong>
                          <button
                            type="button"
                            className="bookings-secondary-button"
                            onClick={() => handleRegenerateOtp("start")}
                            disabled={
                              actionLoading ||
                              selectedSession.payment.status !== "Paid"
                            }
                          >
                            Regenerate Start OTP
                          </button>
                        </div>
                      )}

                      {selectedSession.sessionStatus === "Active" && (
                        <div>
                          <span>End OTP</span>
                          <strong>
                            {otp.endOtp ? "Available" : "Not Available"}
                          </strong>
                          <button
                            type="button"
                            className="bookings-secondary-button"
                            onClick={() => handleRegenerateOtp("end")}
                            disabled={
                              actionLoading ||
                              hasPendingExtension ||
                              hasPendingFoodPayment ||
                              payment.status !== "Paid" ||
                              pendingAmount > 0
                            }
                          >
                            Regenerate End OTP
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Forms */}
                {actionType && (
                  <div className="bookings-action-panel">
                    <div className="bookings-action-header">
                      <h3>
                        {actionType === "payment" &&
                          (paymentType === "food"
                            ? "Collect Food Payment"
                            : paymentType === "extension"
                              ? "Collect Extension Payment"
                              : "Collect Booking Payment")}
                        {actionType === "start" && "Verify Start OTP"}
                        {actionType === "extend" && "Extend Session"}
                        {actionType === "end" && "Verify End OTP"}
                        {actionType === "cancel" && "Cancel Booking / Session"}
                      </h3>

                      <button
                        type="button"
                        onClick={() => setActionType("")}
                        disabled={actionLoading}
                      >
                        ×
                      </button>
                    </div>

                    {actionType === "payment" && (
                      <div className="bookings-action-form">
                        <p>
                          {paymentType === "food"
                            ? "Pending food amount:"
                            : paymentType === "extension"
                              ? "Pending extension amount:"
                              : "Pending booking amount:"}{" "}
                          <strong>
                            {formatCurrency(
                              paymentType === "food"
                                ? pendingFoodAmount
                                : paymentType === "extension"
                                  ? pendingExtensionAmount
                                  : pendingAmount,
                            )}
                          </strong>
                        </p>

                        <label>Payment Method</label>
                        <select
                          value={paymentMethod}
                          onChange={(event) =>
                            setPaymentMethod(event.target.value)
                          }
                        >
                          {PAYMENT_METHODS.map((method) => (
                            <option value={method} key={method}>
                              {method}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="bookings-primary-button"
                          onClick={handleCollectPayment}
                          disabled={actionLoading}
                        >
                          {actionLoading ? "Processing..." : "Confirm Payment"}
                        </button>
                      </div>
                    )}

                    {actionType === "start" && (
                      <form
                        className="bookings-action-form"
                        onSubmit={handleVerifyStart}
                      >
                        <label>Enter Start OTP</label>
                        <input
                          type="text"
                          value={startOtp}
                          onChange={(event) => setStartOtp(event.target.value)}
                          placeholder="Enter customer start OTP"
                          autoComplete="off"
                        />

                        <button
                          type="submit"
                          className="bookings-primary-button"
                          disabled={actionLoading}
                        >
                          {actionLoading ? "Verifying..." : "Start Session"}
                        </button>
                      </form>
                    )}

                    {actionType === "extend" && (
                      <form
                        className="bookings-action-form"
                        onSubmit={handleExtendSession}
                      >
                        <label>Additional Duration</label>
                        <select
                          value={additionalDuration}
                          onChange={(event) =>
                            setAdditionalDuration(Number(event.target.value))
                          }
                        >
                          {EXTENSION_OPTIONS.map((option) => (
                            <option value={option.value} key={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="submit"
                          className="bookings-primary-button"
                          disabled={actionLoading}
                        >
                          {actionLoading ? "Processing..." : "Extend Session"}
                        </button>
                      </form>
                    )}

                    {actionType === "end" && (
                      <form
                        className="bookings-action-form"
                        onSubmit={handleVerifyEnd}
                      >
                        <label>Enter End OTP</label>
                        <input
                          type="text"
                          value={endOtp}
                          onChange={(event) => setEndOtp(event.target.value)}
                          placeholder="Enter customer end OTP"
                          autoComplete="off"
                        />

                        <button
                          type="submit"
                          className="bookings-primary-button"
                          disabled={actionLoading}
                        >
                          {actionLoading ? "Verifying..." : "Complete Session"}
                        </button>
                      </form>
                    )}
                  </div>
                )}
                {actionType === "cancel" && (
                  <form
                    className="bookings-action-form"
                    onSubmit={handleCancelSession}
                  >
                    <p>
                      Please select the reason for cancelling this
                      booking/session.
                    </p>

                    <label>Cancellation Reason</label>

                    <select
                      value={cancellationReason}
                      onChange={(event) => {
                        setCancellationReason(event.target.value);
                        setCustomCancellationReason("");
                        setError("");
                      }}
                      required
                    >
                      <option value="">Select a reason</option>

                      {CANCELLATION_REASONS.map((reason) => (
                        <option value={reason} key={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>

                    {cancellationReason === "Other" && (
                      <>
                        <label>Enter Custom Reason</label>

                        <textarea
                          value={customCancellationReason}
                          onChange={(event) =>
                            setCustomCancellationReason(event.target.value)
                          }
                          placeholder="Enter the cancellation reason..."
                          rows={3}
                          required
                        />
                      </>
                    )}

                    <button
                      type="submit"
                      className="bookings-danger-button"
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Cancelling..." : "Confirm Cancellation"}
                    </button>
                  </form>
                )}

                {/* Available Actions */}
                <div className="bookings-detail-section">
                  <h3>Session Actions</h3>

                  <div className="bookings-actions">
                    {canCollectBookingPayment && (
                      <button
                        type="button"
                        className="bookings-primary-button"
                        onClick={() => {
                          setPaymentType("booking");
                          setActionType("payment");
                        }}
                        disabled={actionLoading}
                      >
                        Collect Booking Payment
                      </button>
                    )}

                    {canCollectFoodPayment && (
                      <button
                        type="button"
                        className="bookings-primary-button"
                        onClick={() => {
                          setPaymentType("food");
                          setActionType("payment");
                        }}
                        disabled={actionLoading}
                      >
                        Collect Food Payment
                      </button>
                    )}

                    {canCollectExtensionPayment && (
                      <button
                        type="button"
                        className="bookings-primary-button"
                        onClick={() => {
                          setPaymentType("extension");
                          setActionType("payment");
                        }}
                        disabled={actionLoading}
                      >
                        Collect Extension Payment
                      </button>
                    )}

                    {canVerifyStart && (
                      <button
                        type="button"
                        className="bookings-primary-button"
                        onClick={() => setActionType("start")}
                        disabled={actionLoading}
                      >
                        Verify Start OTP
                      </button>
                    )}

                    {selectedSession.sessionStatus === "Active" &&
                      !hasPendingExtension && (
                        <button
                          type="button"
                          className="bookings-secondary-button"
                          onClick={() => setActionType("extend")}
                          disabled={actionLoading}
                        >
                          Extend Session
                        </button>
                      )}

                    {canVerifyEnd && (
                      <button
                        type="button"
                        className="bookings-primary-button"
                        onClick={() => setActionType("end")}
                        disabled={actionLoading}
                      >
                        Verify End OTP
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        className="bookings-danger-button"
                        onClick={() => {
                          setActionType("cancel");
                          setCancellationReason("");
                          setCustomCancellationReason("");
                          setError("");
                        }}
                        disabled={actionLoading}
                      >
                        Cancel Booking / Session
                      </button>
                    )}

                    {canMarkNoShow && (
                      <button
                        type="button"
                        className="bookings-danger-button"
                        onClick={handleMarkNoShow}
                        disabled={actionLoading}
                      >
                        {actionLoading ? "Processing..." : "Mark No Show"}
                      </button>
                    )}

                    {!canCollectBookingPayment &&
                      !canCollectFoodPayment &&
                      !canCollectExtensionPayment &&
                      !canVerifyEnd &&
                      !canCancel &&
                      !canMarkNoShow &&
                      selectedSession.sessionStatus !== "Active" && (
                        <p className="bookings-no-actions">
                          No management actions are available for this session.
                        </p>
                      )}
                  </div>
                </div>

                {/* Payment History */}
                {Array.isArray(selectedSession.paymentHistory) &&
                  selectedSession.paymentHistory.length > 0 && (
                    <div className="bookings-detail-section">
                      <h3>Payment History</h3>

                      <div className="bookings-history-list">
                        {selectedSession.paymentHistory.map((entry, index) => (
                          <div key={entry._id || index}>
                            <div>
                              <strong>
                                {String(entry.type || "payment").toUpperCase()}
                              </strong>
                              <span>{formatDateTime(entry.receivedAt)}</span>
                            </div>

                            <div>
                              <strong>{formatCurrency(entry.amount)}</strong>
                              <span>{entry.paymentMethod || "—"}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Bookings;
