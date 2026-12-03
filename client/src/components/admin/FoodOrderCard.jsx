
import "./FoodOrderCard.css";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDate(date) {
  if (!date) return "Date unavailable";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getNextAction(status) {
  const actions = {
    Accepted: {
      label: "Start Preparing",
      nextStatus: "Preparing",
    },
    Preparing: {
      label: "Mark Ready",
      nextStatus: "Ready",
    },
    Ready: {
      label: "Mark Delivered",
      nextStatus: "Delivered",
    },
  };

  return actions[status] || null;
}

function FoodOrderCard({
  order,
  onAccept,
  onUpdateStatus,
  onCancel,
  busy,
}) {
  const nextAction = getNextAction(order.status);
  const customer = order.user;
  const station = order.session?.station;
  const paymentStatus = order.payment?.status || "Pending";

  return (
    <article className="admin-food-orders-card">
      <div className="admin-food-orders-card-header">
        <div>
          <p className="admin-food-orders-card-eyebrow">Food order</p>
          <h3>#{String(order._id).slice(-8).toUpperCase()}</h3>
          <p className="admin-food-orders-card-date">
            {formatDate(order.createdAt)}
          </p>
        </div>

        <span
          className={`admin-food-orders-status status-${String(
            order.status || "unknown",
          ).toLowerCase()}`}
        >
          {order.status || "Unknown"}
        </span>
      </div>

      <div className="admin-food-orders-customer">
        <p>
          <strong>Customer:</strong>{" "}
          {customer?.name || "Customer"}
        </p>

        {customer?.email && <p>{customer.email}</p>}

        <p>
          <strong>Station Number:</strong>{" "}
          {station?.stationNumber ?? "Unavailable"}
        </p>

        <p>
          <strong>Station Name:</strong>{" "}
          {station?.name || "Unavailable"}
        </p>
      </div>

      <div className="admin-food-orders-items">
        <h4>Items ordered</h4>

        {Array.isArray(order.items) && order.items.length > 0 ? (
          order.items.map((item, index) => (
            <div
              className="admin-food-orders-item"
              key={`${item.menuItem || item.name}-${index}`}
            >
              <div>
                <p className="admin-food-orders-item-name">
                  {item.name || "Menu item"}
                </p>

                <p className="admin-food-orders-item-meta">
                  {formatCurrency(item.unitPrice)} × {item.quantity}
                </p>
              </div>

              <strong>
                {formatCurrency(
                  item.subtotal ??
                    Number(item.unitPrice || 0) *
                      Number(item.quantity || 0),
                )}
              </strong>
            </div>
          ))
        ) : (
          <p className="admin-food-orders-muted">
            No item details available.
          </p>
        )}
      </div>

      {order.notes && (
        <div className="admin-food-orders-notes">
          <strong>Customer notes</strong>
          <p>{order.notes}</p>
        </div>
      )}

      <div className="admin-food-orders-total">
        <span>Total amount</span>
        <strong>{formatCurrency(order.totalAmount)}</strong>
      </div>

      <div className="admin-food-orders-total">
        <span>Payment status</span>
        <strong>{paymentStatus}</strong>
      </div>

      <div className="admin-food-orders-actions">
        {order.status === "Placed" && (
          <>
            <button
              type="button"
              className="admin-food-orders-action-button primary"
              disabled={busy}
              onClick={() => onAccept(order._id)}
            >
              {busy ? "Processing..." : "Accept Order"}
            </button>

            <button
              type="button"
              className="admin-food-orders-action-button danger"
              disabled={busy}
              onClick={() => {
                const confirmed = window.confirm(
                  "Cancel this food order?",
                );

                if (confirmed) {
                  onCancel(order._id);
                }
              }}
            >
              Cancel Order
            </button>
          </>
        )}

        {nextAction && (
          <button
            type="button"
            className="admin-food-orders-action-button primary"
            disabled={busy}
            onClick={() =>
              onUpdateStatus(order._id, nextAction.nextStatus)
            }
          >
            {busy ? "Updating..." : nextAction.label}
          </button>
        )}

        {(order.status === "Delivered" ||
          order.status === "Cancelled") && (
          <p className="admin-food-orders-muted">
            No further actions available.
          </p>
        )}
      </div>
    </article>
  );
}

export default FoodOrderCard;
