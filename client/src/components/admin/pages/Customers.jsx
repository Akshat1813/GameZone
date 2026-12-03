
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAllCustomers,
  getCustomerById,
  updateCustomer,
} from "../../../api/customerApi.js";
import "./Customers.css";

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

const getDateInputValue = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return [
    parsedDate.getFullYear(),
    String(parsedDate.getMonth() + 1).padStart(2, "0"),
    String(parsedDate.getDate()).padStart(2, "0"),
  ].join("-");
};

const getStatusClass = (status) =>
  String(status || "unknown")
    .toLowerCase()
    .replace(/\s+/g, "-");

const getStationName = (session) => {
  const station = session?.station;

  if (!station) return "—";

  return (
    station.name ||
    station.stationName ||
    (station.stationNumber
      ? `Station ${station.stationNumber}`
      : "Unknown Station")
  );
};

const getGameName = (session) => {
  const game = session?.games;

  if (!game) return "—";

  if (Array.isArray(game)) {
    return game.map((item) => item.name || item.title || "Unknown Game").join(", ");
  }

  return game.name || game.title || "Unknown Game";
};

const getInitialEditForm = (customer) => ({
  name: customer?.name || "",
  email: customer?.email || "",
  phone: customer?.phone || "",
  gamerTag: customer?.gamerTag || "",
  dob: getDateInputValue(customer?.dob),
});

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    gamerTag: "",
    dob: "",
  });

  // ==========================================
  // FETCH CUSTOMERS
  // ==========================================

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllCustomers();

      setCustomers(data);
    } catch (loadError) {
      setError(loadError.message || "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadCustomers]);

  // ==========================================
  // CUSTOMER STATISTICS
  // ==========================================

  const statistics = useMemo(() => {
    return {
      total: customers.length,

      totalBookings: customers.reduce(
        (total, customer) =>
          total + Number(customer.stats?.totalBookings || 0),
        0,
      ),

      completedSessions: customers.reduce(
        (total, customer) =>
          total + Number(customer.stats?.completedSessions || 0),
        0,
      ),

      totalSpent: customers.reduce(
        (total, customer) =>
          total + Number(customer.stats?.totalSpent || 0),
        0,
      ),
    };
  }, [customers]);

  // ==========================================
  // SEARCH CUSTOMERS
  // ==========================================

  const filteredCustomers = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return customers.filter((customer) => {
      if (!searchValue) return true;

      return (
        customer.name?.toLowerCase().includes(searchValue) ||
        customer.email?.toLowerCase().includes(searchValue) ||
        customer.phone?.toLowerCase().includes(searchValue) ||
        customer.gamerTag?.toLowerCase().includes(searchValue)
      );
    });
  }, [customers, search]);

  // ==========================================
  // CUSTOMER DETAILS
  // ==========================================

  const loadCustomerDetails = async (customerId) => {
    try {
      setDetailsLoading(true);
      setError("");
      setSuccess("");
      setIsEditing(false);

      const data = await getCustomerById(customerId);

      setSelectedCustomer(data);
    } catch (detailsError) {
      setError(
        detailsError.message || "Failed to load customer details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    if (saving) return;

    setSelectedCustomer(null);
    setIsEditing(false);
    setError("");
    setSuccess("");
  };

  // ==========================================
  // EDIT CUSTOMER
  // ==========================================

  const startEditing = () => {
    setEditForm(getInitialEditForm(selectedCustomer));
    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setEditForm(getInitialEditForm(selectedCustomer));
    setIsEditing(false);
    setError("");
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;

    setEditForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleUpdateCustomer = async (event) => {
    event.preventDefault();

    if (!selectedCustomer || saving) return;
    
    try {
        setSaving(true);
        setError("");
        setSuccess("");
        
        const updatedCustomer = await updateCustomer(
            selectedCustomer._id,
            editForm,
        );
        // console.log("No Error in updatedCustomer")

      setSelectedCustomer((previous) => ({
        ...previous,
        ...updatedCustomer,
      }));

      setCustomers((previous) =>
        previous.map((customer) =>
          customer._id === updatedCustomer._id
            ? { ...customer, ...updatedCustomer }
            : customer,
        ),
      );

      setIsEditing(false);
      setSuccess("Customer details updated successfully.");
    } catch (updateError) {
      setError(
        updateError.message || "Unable to update customer details.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  const stats = selectedCustomer?.stats || {};

  return (
    <div className="customers-page">
      {/* PAGE HEADER */}

      <header className="customers-header">
        <div>
          <p className="customers-eyebrow">GAMEZONE ADMINISTRATION</p>
          <h1>Customers Management</h1>
          <p className="customers-subtitle">
            View your customers, booking activity, and payment history.
          </p>
        </div>

        <button
          type="button"
          className="customers-primary-button"
          onClick={loadCustomers}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Customers"}
        </button>
      </header>

      {/* FEEDBACK */}

      {error && !selectedCustomer && (
        <div className="customers-feedback error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {/* SUMMARY */}

      <section className="customers-summary">
        <article className="customers-summary-card">
          <span>Total Customers</span>
          <strong>{statistics.total}</strong>
          <small>Registered customer accounts</small>
        </article>

        <article className="customers-summary-card">
          <span>Total Bookings</span>
          <strong>{statistics.totalBookings}</strong>
          <small>All customer bookings</small>
        </article>

        <article className="customers-summary-card">
          <span>Completed Sessions</span>
          <strong>{statistics.completedSessions}</strong>
          <small>Successfully completed</small>
        </article>

        <article className="customers-summary-card">
          <span>Total Collected</span>
          <strong>{formatCurrency(statistics.totalSpent)}</strong>
          <small>Customer payments collected</small>
        </article>
      </section>

      {/* CUSTOMER LIST */}

      <section className="customers-section">
        <div className="customers-section-header">
          <div>
            <h2>All Customers</h2>
            <p>
              Showing {filteredCustomers.length} of {customers.length} customers
            </p>
          </div>
        </div>

        {/* SEARCH */}

        <div className="customers-toolbar">
          <input
            type="search"
            placeholder="Search by name, email, phone or Gamer Tag..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search customers"
          />
        </div>

        {/* CUSTOMER TABLE */}

        {loading ? (
          <div className="customers-empty">
            <h3>Loading Customers</h3>
            <p>Please wait while we retrieve your customer records.</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="customers-empty">
            <h3>No Customers Found</h3>
            <p>
              {customers.length === 0
                ? "No customers have registered yet."
                : "Try changing your search criteria."}
            </p>
          </div>
        ) : (
          <div className="customers-table-wrapper">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Gamer Tag</th>
                  <th>Member Since</th>
                  <th>Bookings</th>
                  <th>Completed</th>
                  <th>Total Spent</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer._id}>
                    <td>
                      <div className="customers-customer-cell">
                        <strong>{customer.name}</strong>
                        <small>{customer.email}</small>
                      </div>
                    </td>

                    <td>{customer.phone || "—"}</td>

                    <td>
                      <span className="customers-gamer-tag">
                        {customer.gamerTag || "—"}
                      </span>
                    </td>

                    <td>{formatDate(customer.memberSince)}</td>

                    <td>{customer.stats?.totalBookings || 0}</td>

                    <td>{customer.stats?.completedSessions || 0}</td>

                    <td>
                      <strong>
                        {formatCurrency(customer.stats?.totalSpent)}
                      </strong>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="customers-view-button"
                        onClick={() => loadCustomerDetails(customer._id)}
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

      {/* CUSTOMER DETAILS MODAL */}

      {selectedCustomer && (
        <div
          className="customers-modal-overlay"
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeDetails();
            }
          }}
        >
          <div
            className="customers-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customers-modal-title"
          >
            {!success && error && (
              <div className="customers-feedback error">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")}>
                  ×
                </button>
              </div>
            )}

            {!error && success && (
              <div className="customers-feedback success">
                <span>{success}</span>
                <button type="button" onClick={() => setSuccess("")}>
                  ×
                </button>
              </div>
            )}

            <div className="customers-modal-header">
              <div>
                <p>CUSTOMER PROFILE</p>
                <h2 id="customers-modal-title">
                  {selectedCustomer.name}
                </h2>
                <span>ID: {selectedCustomer._id}</span>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                aria-label="Close customer details"
                disabled={saving}
              >
                ×
              </button>
            </div>

            {detailsLoading ? (
              <div className="customers-empty">
                <h3>Loading Customer Details</h3>
                <p>Please wait...</p>
              </div>
            ) : (
              <div className="customers-modal-content">
                {/* CUSTOMER INFORMATION */}

                <div className="customers-detail-section">
                  <div className="customers-detail-heading">
                    <h3>Customer Information</h3>

                    {!isEditing && (
                      <button
                        type="button"
                        className="customers-edit-button"
                        onClick={startEditing}
                      >
                        Edit Customer
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <form
                      className="customers-edit-form"
                      onSubmit={handleUpdateCustomer}
                    >
                      <div className="customers-edit-grid">
                        <div className="customers-edit-field">
                          <label htmlFor="customer-name">Full Name</label>
                          <input
                            id="customer-name"
                            type="text"
                            name="name"
                            value={editForm.name}
                            onChange={handleEditChange}
                            minLength={2}
                            maxLength={50}
                            required
                          />
                        </div>

                        <div className="customers-edit-field">
                          <label htmlFor="customer-email">Email</label>
                          <input
                            id="customer-email"
                            type="email"
                            name="email"
                            value={editForm.email}
                            onChange={handleEditChange}
                            required
                          />
                        </div>

                        <div className="customers-edit-field">
                          <label htmlFor="customer-phone">Phone</label>
                          <input
                            id="customer-phone"
                            type="tel"
                            name="phone"
                            value={editForm.phone}
                            onChange={handleEditChange}
                            minLength={10}
                            maxLength={10}
                            pattern="[0-9]{10}"
                            title="Enter a valid 10-digit phone number"
                            required
                          />
                        </div>

                        <div className="customers-edit-field">
                          <label htmlFor="customer-gamer-tag">Gamer Tag</label>
                          <input
                            id="customer-gamer-tag"
                            type="text"
                            name="gamerTag"
                            value={editForm.gamerTag}
                            onChange={handleEditChange}
                            maxLength={20}
                            required
                          />
                        </div>

                        <div className="customers-edit-field">
                          <label htmlFor="customer-dob">Date of Birth</label>
                          <input
                            id="customer-dob"
                            type="date"
                            name="dob"
                            value={editForm.dob}
                            onChange={handleEditChange}
                            max={getDateInputValue(new Date())}
                            required
                          />
                        </div>
                      </div>

                      <div className="customers-edit-actions">
                        <button
                          type="button"
                          className="customers-cancel-button"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          Cancel
                        </button>

                        <button
                          type="submit"
                          className="customers-save-button"
                          disabled={saving}
                        >
                          {saving ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="customers-detail-grid">
                      <div>
                        <span>Full Name</span>
                        <strong>{selectedCustomer.name}</strong>
                      </div>

                      <div>
                        <span>Email</span>
                        <strong>{selectedCustomer.email || "—"}</strong>
                      </div>

                      <div>
                        <span>Phone</span>
                        <strong>{selectedCustomer.phone || "—"}</strong>
                      </div>

                      <div>
                        <span>Gamer Tag</span>
                        <strong>{selectedCustomer.gamerTag || "—"}</strong>
                      </div>

                      <div>
                        <span>Date of Birth</span>
                        <strong>{formatDate(selectedCustomer.dob)}</strong>
                      </div>

                      <div>
                        <span>Member Since</span>
                        <strong>{formatDate(selectedCustomer.memberSince)}</strong>
                      </div>

                      <div>
                        <span>Registered On</span>
                        <strong>{formatDateTime(selectedCustomer.createdAt)}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* CUSTOMER STATISTICS */}

                <div className="customers-detail-section">
                  <h3>Customer Statistics</h3>

                  <div className="customers-detail-grid">
                    <div>
                      <span>Total Bookings</span>
                      <strong>{stats.totalBookings || 0}</strong>
                    </div>

                    <div>
                      <span>Completed Sessions</span>
                      <strong>{stats.completedSessions || 0}</strong>
                    </div>

                    <div>
                      <span>Cancelled Sessions</span>
                      <strong>{stats.cancelledSessions || 0}</strong>
                    </div>

                    <div>
                      <span>Total Spent</span>
                      <strong>{formatCurrency(stats.totalSpent)}</strong>
                    </div>

                    <div>
                      <span>Pending Amount</span>
                      <strong>{formatCurrency(stats.pendingAmount)}</strong>
                    </div>

                    <div>
                      <span>Last Booking</span>
                      <strong>{formatDate(stats.lastBookingDate)}</strong>
                    </div>
                  </div>
                </div>

                {/* BOOKING HISTORY */}

                <div className="customers-detail-section">
                  <h3>Booking History</h3>

                  {!selectedCustomer.sessions?.length ? (
                    <div className="customers-empty compact">
                      <p>This customer has no booking history.</p>
                    </div>
                  ) : (
                    <div className="customers-history-list">
                      {selectedCustomer.sessions.map((session) => (
                        <article
                          className="customers-history-card"
                          key={session._id}
                        >
                          <div className="customers-history-header">
                            <div>
                              <strong>{getGameName(session)}</strong>
                              <span>{getStationName(session)}</span>
                            </div>

                            <span
                              className={`customers-status ${getStatusClass(
                                session.sessionStatus,
                              )}`}
                            >
                              {session.sessionStatus || "Unknown"}
                            </span>
                          </div>

                          <div className="customers-history-details">
                            <div>
                              <span>Scheduled Date</span>
                              <strong>
                                {formatDateTime(session.scheduledDate)}
                              </strong>
                            </div>

                            <div>
                              <span>Duration</span>
                              <strong>
                                {Number(session.durationInMinutes || 0) / 60} hrs
                              </strong>
                            </div>

                            <div>
                              <span>Total Amount</span>
                              <strong>
                                {formatCurrency(session.payment?.totalAmount)}
                              </strong>
                            </div>

                            <div>
                              <span>Paid Amount</span>
                              <strong>
                                {formatCurrency(session.payment?.paidAmount)}
                              </strong>
                            </div>

                            <div>
                              <span>Pending Amount</span>
                              <strong>
                                {formatCurrency(session.payment?.pendingAmount)}
                              </strong>
                            </div>

                            <div>
                              <span>Payment Status</span>
                              <strong
                                className={`customers-status ${getStatusClass(
                                  session.payment?.status,
                                )}`}
                              >
                                {session.payment?.status || "Unknown"}
                              </strong>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Customers;
