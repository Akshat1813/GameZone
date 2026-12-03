
import { useCallback, useEffect, useRef, useState } from "react";

import {
  getAllFoodOrders,
  acceptFoodOrder,
  updateFoodOrderStatus,
  cancelFoodOrder,
  confirmFoodOrderRefund,
} from "../../../api/foodApi.js";

import FoodOrderCard from "../FoodOrderCard.jsx";
import FoodOrderFilters from "../FoodOrderFilters.jsx";
import "./FoodOrders.css";

function FoodOrders() {
  const [orders, setOrders] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyOrderId, setBusyOrderId] = useState(null);

  const requestId = useRef(0);

  const loadOrders = useCallback(async () => {
    const currentRequestId = ++requestId.current;

    setLoading(true);
    setError("");

    try {
      const status = activeFilter === "All" ? "" : activeFilter;
      const data = await getAllFoodOrders(status);

      if (currentRequestId === requestId.current) {
        setOrders(data);
      }
    } catch (err) {
      if (currentRequestId === requestId.current) {
        setOrders([]);
        setError(err.message || "Unable to load food orders.");
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
      }
    }
  }, [activeFilter]);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (active) {
        loadOrders();
      }
    });

    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [loadOrders]);

  const handleAction = useCallback(
    async (orderId, action, successMessage) => {
      if (busyOrderId) return;

      setBusyOrderId(orderId);
      setError("");
      setNotice("");

      try {
        await action(orderId);
        await loadOrders();
        setNotice(successMessage);
      } catch (err) {
        setError(err.message || "Unable to update the food order.");
      } finally {
        setBusyOrderId(null);
      }
    },
    [busyOrderId, loadOrders],
  );

  function handleAccept(orderId) {
    return handleAction(
      orderId,
      acceptFoodOrder,
      "Order accepted successfully. Stock has been updated by the server.",
    );
  }

  function handleUpdateStatus(orderId, status) {
    const messages = {
      Preparing: "Order marked as Preparing.",
      Ready: "Order marked as Ready.",
      Delivered: "Order marked as Delivered.",
    };

    return handleAction(
      orderId,
      (id) => updateFoodOrderStatus(id, status),
      messages[status] || "Order status updated.",
    );
  }

  function handleCancel(orderId) {
    return handleAction(
      orderId,
      cancelFoodOrder,
      "Order cancelled successfully.",
    );
  }

  function handleConfirmRefund(orderId) {
    if (
      !window.confirm(
        "Have you actually returned the money to the customer? Confirming will mark this order as Refunded.",
      )
    ) {
      return;
    }

    return handleAction(
      orderId,
      confirmFoodOrderRefund,
      "Food order refund confirmed successfully.",
    );
  }

  const handleRefresh = useCallback(async () => {
    setNotice("");
    await loadOrders();
  }, [loadOrders]);

  return (
    <section className="admin-food-orders-page">
      <header className="admin-food-orders-header">
        <div>
          <p className="admin-food-orders-eyebrow">
            GAMEZONE MANAGEMENT
          </p>

          <h1>Food Order Management</h1>

          <p className="admin-food-orders-subtitle">
            Review incoming orders and manage their preparation status.
          </p>
        </div>

        <button
          type="button"
          className="admin-food-orders-refresh"
          disabled={loading || Boolean(busyOrderId)}
          onClick={handleRefresh}
        >
          {loading ? "Loading..." : <span>↻</span>}Refresh Orders
        </button>
      </header>

      <div className="admin-food-orders-summary">
        <div className="admin-food-orders-summary-card">
          <span>Orders Shown</span>
          <strong>{orders.length}</strong>
        </div>

        <div className="admin-food-orders-summary-card">
          <span>Awaiting Acceptance</span>
          <strong>
            {orders.filter((order) => order.status === "Placed").length}
          </strong>
        </div>

        <div className="admin-food-orders-summary-card">
          <span>Accepted</span>
          <strong>
            {orders.filter((order) => order.status === "Accepted").length}
          </strong>
        </div>

        <div className="admin-food-orders-summary-card">
          <span>In Preparation</span>
          <strong>
            {orders.filter((order) => order.status === "Preparing").length}
          </strong>
        </div>

        <div className="admin-food-orders-summary-card">
          <span>Ready for Delivery</span>
          <strong>
            {orders.filter((order) => order.status === "Ready").length}
          </strong>
        </div>
      </div>

      <div className="admin-food-orders-filters">
        <FoodOrderFilters
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />
      </div>

      {notice && (
        <div className="admin-food-orders-feedback success" role="status">
          {notice}
        </div>
      )}

      {error && (
        <div className="admin-food-orders-feedback error" role="alert">
          <p>{error}</p>

          <button type="button" onClick={handleRefresh}>
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <div className="admin-food-orders-empty-state">
          Loading food orders...
        </div>
      ) : !error && orders.length === 0 ? (
        <div className="admin-food-orders-empty-state">
          <h2>No orders found</h2>
          <p>
            There are no orders matching the selected filter.
          </p>
        </div>
      ) : !error ? (
        <div className="admin-food-orders-grid">
          {orders.map((order) => (
            <FoodOrderCard
              key={order._id}
              order={order}
              onAccept={handleAccept}
              onUpdateStatus={handleUpdateStatus}
              onCancel={handleCancel}
              onConfirmRefund={handleConfirmRefund}
              busy={Boolean(busyOrderId)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default FoodOrders;
