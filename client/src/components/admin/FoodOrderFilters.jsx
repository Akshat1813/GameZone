
const ORDER_STATUSES = [
  "All",
  "Placed",
  "Accepted",
  "Preparing",
  "Ready",
  "Delivered",
  "Cancelled",
];

import "./FoodOrderFilters.css";

function FoodOrderFilters({ activeFilter, onFilterChange }) {
  return (
    <div className="admin-food-orders-filter-list">
      {ORDER_STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          className={`admin-food-orders-filter-button ${
            activeFilter === status ? "active" : ""
          }`}
          aria-pressed={activeFilter === status}
          onClick={() => onFilterChange(status)}
        >
          {status === "All" ? "All Orders" : status}
        </button>
      ))}
    </div>
  );
}

export default FoodOrderFilters;
