import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getAllFoodOrders,
  getAllFoodCategories,
  getFoodMenuItems,
} from "../../api/foodApi.js";

import "./AdminDashboard.css";

import { getAllSessions } from "../../api/sessionApi.js";
import { getAllGames } from "../../api/gameApi.js";
import { getAllStations } from "../../api/stationApi.js";

function formatCurrency(amount = 0) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function formatDate(date) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getCustomerName(customer) {
  if (!customer) return "Unknown customer";

  if (typeof customer === "string") return customer;

  return customer.name || customer.email || "Unknown customer";
}

function getStatusClass(status) {
  return (status || "unknown").toLowerCase().replace(/\s+/g, "-");
}

function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState({
    orders: [],
    categories: [],
    menuItems: [],
    sessions: [],
    games: [],
    stations: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [orders, categories, menuItems, sessions, games, stations] =
        await Promise.all([
          getAllFoodOrders(),
          getAllFoodCategories(),
          getFoodMenuItems(),
          getAllSessions(),
          getAllGames(),
          getAllStations(),
        ]);

      setDashboardData({
        orders,
        categories,
        menuItems,
        sessions,
        games,
        stations,
      });
    } catch (err) {
      setError(err.message || "Unable to load the admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const { orders, categories, menuItems, sessions, games, stations } =
    dashboardData;

  // Session statistics
  const activeSessions = sessions.filter(
    (session) => session.sessionStatus === "Active",
  );

  const pendingSessions = sessions.filter(
    (session) => session.sessionStatus === "Pending",
  );

  const completedSessions = sessions.filter(
    (session) => session.sessionStatus === "Completed",
  );

  const cancelledSessions = sessions.filter(
    (session) => session.sessionStatus === "Cancelled",
  );

  const noShowSessions = sessions.filter(
    (session) => session.sessionStatus === "No Show",
  );

  // Station statistics
  const availableStations = stations.filter(
    (station) => station.status === "Available",
  );

  const occupiedStations = stations.filter(
    (station) => station.status === "Occupied",
  );

  const maintenanceStations = stations.filter(
    (station) => station.status === "Maintenance",
  );

  // Game and food statistics
  const availableGames = games.filter((game) => game.available);

  const availableMenuItems = menuItems.filter(
    (item) => item.isAvailable && !item.isDeleted && item.stockQuantity > 0,
  );

  const pendingOrders = orders.filter((order) => order.status === "Placed");

  const preparingOrders = orders.filter(
    (order) => order.status === "Preparing",
  );

  const readyOrders = orders.filter((order) => order.status === "Ready");

  // Outstanding payments
  const outstandingPayments = sessions.reduce((total, session) => {
    if (session.payment?.status === "Pending") {
      return total + (Number(session.payment.pendingAmount) || 0);
    }

    return total;
  }, 0);

  // Recent activity
  const recentSessions = [...sessions]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  // Business summary
  const summaryCards = [
    {
      label: "Total Food Orders",
      value: orders.length,
      detail: `${pendingOrders.length} awaiting acceptance`,
      className: "orders",
    },
    {
      label: "Total Sessions",
      value: sessions.length,
      detail: `${activeSessions.length} currently active`,
      className: "sessions",
    },
    {
      label: "Gaming Stations",
      value: stations.length,
      detail: `${availableStations.length} available`,
      className: "stations",
    },
    {
      label: "Available Games",
      value: availableGames.length,
      detail: `${games.length} total games`,
      className: "games",
    },
    {
      label: "Available Food Items",
      value: availableMenuItems.length,
      detail: `${categories.length} food categories`,
      className: "menu",
    },
    {
      label: "Outstanding Payments",
      value: formatCurrency(outstandingPayments),
      detail: "Pending session payments",
      className: "payments",
    },
  ];

  if (loading) {
    return (
      <section className="admin-dashboard admin-overview">
        <div className="admin-dashboard-feedback">
          <span className="admin-dashboard-eyebrow">GAMEZONE MANAGEMENT</span>
          <h2>Loading Admin Overview</h2>
          <p>Fetching your gaming lounge statistics...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="admin-dashboard admin-overview">
        <header className="admin-dashboard-header">
          <div>
            <span className="admin-dashboard-eyebrow">GAMEZONE MANAGEMENT</span>
            <h1>Admin Overview</h1>
            <p>Monitor your gaming lounge operations.</p>
          </div>
        </header>

        <div className="admin-dashboard-feedback error">
          <p>{error}</p>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={loadDashboard}
          >
            Try Again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-dashboard admin-overview">
      {/* Page Header */}
      <header className="admin-dashboard-header">
        <div>
          <span className="admin-dashboard-eyebrow">GAMEZONE MANAGEMENT</span>

          <h1>Admin Overview</h1>

          <p>
            Your central command for gaming lounge operations, bookings, food
            orders and business activity.
          </p>
        </div>

        <button
          type="button"
          className="admin-refresh-button"
          onClick={loadDashboard}
          disabled={loading}
        >
          <span>↻</span>
          Refresh Dashboard
        </button>
      </header>

      {/* Business Summary */}
      <section className="admin-overview-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-eyebrow">BUSINESS PERFORMANCE</span>
            <h2>Business Summary</h2>
          </div>

          <span className="admin-section-caption">
            Overview of your business
          </span>
        </div>

        <div className="admin-summary-grid">
          {summaryCards.map((card, /* index */) => (
            <article
              className={`admin-summary-card ${card.className}`}
              key={card.label}
            >
              <div className="admin-summary-card-top">
                <span>{card.label}</span>
                {/* <span className="admin-summary-index">0{index + 1}</span> */}
              </div>

              <strong>{card.value}</strong>

              <small>{card.detail}</small>
            </article>
          ))}
        </div>
      </section>

      {/* Operations Overview */}
      <section className="admin-overview-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-eyebrow">LIVE OPERATIONS</span>
            <h2>Operational Overview</h2>
          </div>
        </div>

        <div className="admin-operations-grid">
          {/* Station Availability */}
          <article className="admin-overview-panel">
            <div className="admin-panel-heading">
              <div>
                <span className="admin-panel-label">GAMING FLOOR</span>
                <h3>Station Availability</h3>
              </div>

              <Link to="/admin/stations">
                Manage Stations <span>↗</span>
              </Link>
            </div>

            <div className="admin-breakdown-list">
              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot available" />
                  <span>Available</span>
                </div>
                <strong>{availableStations.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot occupied" />
                  <span>Occupied</span>
                </div>
                <strong>{occupiedStations.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot maintenance" />
                  <span>Maintenance</span>
                </div>
                <strong>{maintenanceStations.length}</strong>
              </div>
            </div>
          </article>

          {/* Gaming Sessions */}
          <article className="admin-overview-panel">
            <div className="admin-panel-heading">
              <div>
                <span className="admin-panel-label">BOOKING ACTIVITY</span>
                <h3>Gaming Sessions</h3>
              </div>

              <Link to="/admin/bookings">
                Manage Sessions <span>↗</span>
              </Link>
            </div>

            <div className="admin-breakdown-list">
              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot active" />
                  <span>Active</span>
                </div>
                <strong>{activeSessions.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot pending" />
                  <span>Pending</span>
                </div>
                <strong>{pendingSessions.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot completed" />
                  <span>Completed</span>
                </div>
                <strong>{completedSessions.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot cancelled" />
                  <span>Cancelled</span>
                </div>
                <strong>{cancelledSessions.length}</strong>
              </div>

              <div className="admin-breakdown-item">
                <div>
                  <span className="admin-status-dot no-show" />
                  <span>No Show</span>
                </div>
                <strong>{noShowSessions.length}</strong>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Food Order Activity */}
      <section className="admin-overview-section">
        <article className="admin-overview-panel admin-food-activity">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-panel-label">FOOD & BEVERAGES</span>
              <h3>Food Order Activity</h3>
            </div>

            <Link to="/admin/food-orders">
              View All Orders <span>↗</span>
            </Link>
          </div>

          <div className="admin-food-stats-grid">
            <div className="admin-food-stat">
              <strong>{orders.length}</strong>
              <span>Total Orders</span>
            </div>

            <div className="admin-food-stat">
              <strong>{pendingOrders.length}</strong>
              <span>Awaiting Acceptance</span>
            </div>

            <div className="admin-food-stat">
              <strong>{preparingOrders.length}</strong>
              <span>Preparing</span>
            </div>

            <div className="admin-food-stat">
              <strong>{readyOrders.length}</strong>
              <span>Ready for Delivery</span>
            </div>
          </div>
        </article>
      </section>

      {/* Recent Activity */}
      <section className="admin-overview-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-eyebrow">LATEST UPDATES</span>
            <h2>Recent Activity</h2>
          </div>
        </div>

        <div className="admin-activity-grid">
          {/* Recent Sessions */}
          <article className="admin-overview-panel">
            <div className="admin-panel-heading">
              <div>
                <span className="admin-panel-label">BOOKINGS</span>
                <h3>Recent Gaming Sessions</h3>
              </div>

              <Link to="/admin/bookings">
                View All <span>↗</span>
              </Link>
            </div>

            {recentSessions.length === 0 ? (
              <p className="admin-activity-empty">No gaming sessions found.</p>
            ) : (
              <div className="admin-activity-list">
                {recentSessions.map((session) => (
                  <div className="admin-activity-item" key={session._id}>
                    <div className="admin-activity-main">
                      <strong>{getCustomerName(session.user)}</strong>

                      <span>
                        {session.station?.name ||
                          (session.station?.stationNumber
                            ? `Station ${session.station.stationNumber}`
                            : "Station unavailable")}
                      </span>

                      <small>{formatDate(session.createdAt)}</small>
                    </div>

                    <div className="admin-activity-meta">
                      <span
                        className={`admin-activity-status status-${getStatusClass(
                          session.sessionStatus,
                        )}`}
                      >
                        {session.sessionStatus || "Unknown"}
                      </span>

                      <strong>
                        {formatCurrency(session.payment?.totalAmount)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Recent Food Orders */}
          <article className="admin-overview-panel">
            <div className="admin-panel-heading">
              <div>
                <span className="admin-panel-label">FOOD ORDERS</span>
                <h3>Recent Food Orders</h3>
              </div>

              <Link to="/admin/food-orders">
                View All <span>↗</span>
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <p className="admin-activity-empty">No food orders found.</p>
            ) : (
              <div className="admin-activity-list">
                {recentOrders.map((order) => (
                  <div className="admin-activity-item" key={order._id}>
                    <div className="admin-activity-main">
                      <strong>
                        {getCustomerName(order.user || order.customer)}
                      </strong>

                      <span>Order #{order._id?.slice(-6) || "N/A"}</span>

                      <small>{formatDate(order.createdAt)}</small>
                    </div>

                    <div className="admin-activity-meta">
                      <span
                        className={`admin-activity-status status-${getStatusClass(
                          order.status,
                        )}`}
                      >
                        {order.status || "Unknown"}
                      </span>

                      <strong>
                        {formatCurrency(order.totalAmount ?? order.total ?? 0)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>

      {/* Quick Management */}
      <section className="admin-overview-section">
        <article className="admin-overview-panel admin-quick-management">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-panel-label">CONTROL CENTER</span>
              <h3>Quick Management</h3>
            </div>

            <span className="admin-section-caption">
              Access your management modules
            </span>
          </div>

          <div className="admin-management-links">
            <Link to="/admin/food-orders">
              <span>Food Orders</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/food-categories">
              <span>Food Categories</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/food-menu">
              <span>Food Menu</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/games">
              <span>Games</span>
              <span>↗</span>
            </Link>
            <Link to="/admin/platforms">
              <span>Platforms</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/stations">
              <span>Stations</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/bookings">
              <span>Bookings & Sessions</span>
              <span>↗</span>
            </Link>

            <Link to="/admin/customers">
              <span>Customers</span>
              <span>↗</span>
            </Link>
          </div>
        </article>
      </section>
    </section>
  );
}

export default AdminDashboard;
