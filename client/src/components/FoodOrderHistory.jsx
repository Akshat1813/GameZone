import { useCallback, useEffect, useRef, useState } from "react";
import { getMyFoodOrders, cancelFoodOrder } from "../api/foodApi";
import "./FoodOrderHistory.css";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatDate = (date) => {
  if (!date) return "Date unavailable";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getOrderStatus = (order) =>
  order.orderStatus || order.status || "Unknown";

const getStatusClass = (status) =>
  `food-order-status food-order-status-${String(status)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

const getItemName = (item) =>
  item.menuItem?.name || item.menuItemId?.name || item.name || "Food item";

const getItemPrice = (item) =>
  item.price ??
  item.unitPrice ??
  item.menuItem?.price ??
  item.menuItemId?.price ??
  0;

const getOrderTotal = (order) =>
  order.totalAmount ?? order.totalPrice ?? order.total ?? order.amount ?? 0;

function FoodOrderCard({ order, onCancel, cancelling }) {
  const status = getOrderStatus(order);
  const items = Array.isArray(order.items) ? order.items : [];
  const orderId = order._id || order.id;
  const canCancel = status.toLowerCase() === "placed";

  return (
    <article className="food-order-card">
      <div className="food-order-header">
        <div className="food-order-reference">
          <h3>Food Order</h3>
          <p>Order ID: {orderId || "Unavailable"}</p>
          <p>{formatDate(order.createdAt || order.updatedAt)}</p>
        </div>

        <span className={getStatusClass(status)}>{status}</span>
      </div>

      <div className="food-order-items">
        {items.length > 0 ? (
          items.map((item, index) => {
            const quantity = Number(item.quantity) || 0;

            return (
              <div
                className="food-order-item"
                key={item._id || `${getItemName(item)}-${index}`}
              >
                <div className="food-order-item-details">
                  <span>{getItemName(item)}</span>
                  <span className="food-order-item-quantity">
                    Qty: {quantity}
                  </span>
                </div>

                <span>{formatCurrency(getItemPrice(item) * quantity)}</span>
              </div>
            );
          })
        ) : (
          <p className="food-order-muted">Item details are unavailable.</p>
        )}
      </div>

      {order.notes && (
        <p className="food-order-notes">
          <strong>Notes:</strong> {order.notes}
        </p>
      )}

      <div className="food-order-total">
        <span>Total</span>
        <strong>{formatCurrency(getOrderTotal(order))}</strong>
      </div>

      {canCancel && (
        <div className="food-order-actions">
          <button
            type="button"
            className="food-order-cancel"
            onClick={() => onCancel(orderId)}
            disabled={!orderId || cancelling}
          >
            {cancelling ? "Cancelling..." : "Cancel Order"}
          </button>
        </div>
      )}
    </article>
  );
}

export default function FoodOrderHistory({ user }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const requestId = useRef(0);

  const loadOrders = useCallback(async () => {
    if (!user) return;

    const currentRequestId = ++requestId.current;

    setLoading(true);
    setError("");

    try {
      const result = await getMyFoodOrders();

      if (currentRequestId === requestId.current) {
        setOrders(Array.isArray(result) ? result : []);
      }
    } catch (err) {
      if (currentRequestId === requestId.current) {
        setError(err.message || "Unable to load your food orders.");
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
      }
    }
  }, [user]);

  const handleCancelOrder = async (orderId) => {
    if (!orderId || cancellingOrderId) return;

    const confirmed = window.confirm(
      "Are you sure you want to cancel this food order? The order stock will be restored.",
    );

    if (!confirmed) return;

    setCancellingOrderId(orderId);
    setError("");

    try {
      await cancelFoodOrder(orderId);
      await loadOrders();
    } catch (err) {
      setError(err.message || "Unable to cancel the food order.");
    } finally {
      setCancellingOrderId(null);
    }
  };

  useEffect(() => {
    if (!user) return undefined;

    let cancelled = false;
    const currentRequestId = ++requestId.current;

    const fetchOrders = async () => {
      setLoading(true);

      try {
        const result = await getMyFoodOrders();

        if (!cancelled && currentRequestId === requestId.current) {
          setOrders(Array.isArray(result) ? result : []);
          setError("");
        }
      } catch (err) {
        if (!cancelled && currentRequestId === requestId.current) {
          setError(err.message || "Unable to load your food orders.");
        }
      } finally {
        if (!cancelled && currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    };

    fetchOrders();

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) {
    return (
      <section className="food-order-history" id="order-history">
        <div className="food-order-history-heading">
          <div>
            <p className="food-order-eyebrow">YOUR ACTIVITY</p>
            <h2>My Food Orders</h2>
            <p>Track the status of your food orders.</p>
          </div>
        </div>

        <div className="food-order-message">
          Please log in to view your food orders.
        </div>
      </section>
    );
  }

  return (
    <section className="food-order-history" id="order-history">
      <div className="food-order-history-heading">
        <div>
          <p className="food-order-eyebrow">YOUR ACTIVITY</p>
          <h2>My Food Orders</h2>
          <p>Track the status of your food orders.</p>
        </div>

        <button
          type="button"
          className="food-order-refresh"
          onClick={loadOrders}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="food-order-message food-order-error">
          <p>{error}</p>
          <button type="button" onClick={loadOrders}>
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <div className="food-order-message">Loading your food orders...</div>
      ) : orders.length === 0 ? (
        <div className="food-order-message">
          <h3>No orders yet</h3>
          <p>
            Your food orders will appear here after you place your first order.
          </p>
        </div>
      ) : (
        <div className="food-order-list">
          {orders.map((order) => (
            <FoodOrderCard
              key={order._id || order.id}
              order={order}
              onCancel={handleCancelOrder}
              cancelling={cancellingOrderId === (order._id || order.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
