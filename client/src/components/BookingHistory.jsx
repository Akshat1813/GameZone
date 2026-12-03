import "./BookingHistory.css";
import { useEffect, useMemo, useState } from "react";
import { rescheduleMyBooking, cancelMyBooking } from "../api/sessionApi.js";
import { useNavigate } from "react-router-dom";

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

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatTimerDuration = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
};

const getDateTimeLocalValue = (date) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const hours = String(parsedDate.getHours()).padStart(2, "0");
  const minutes = String(parsedDate.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

function SessionCard({ session, onRefresh }) {
  const status = session.sessionStatus || "Unknown";

  const [isEditing, setIsEditing] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState({
    type: "",
    message: "",
  });

  const [currentTime, setCurrentTime] = useState(new Date().getTime());

  useEffect(() => {
  if (status !== "Active" || !session.actualStartTime) {
    return;
  }

  const intervalId = window.setInterval(() => {
    setCurrentTime(Date.now());
  }, 1000);

  return () => window.clearInterval(intervalId);
}, [status, session.actualStartTime]);

  const actualStartTimestamp = session.actualStartTime
    ? new Date(session.actualStartTime).getTime()
    : NaN;

  const sessionDuration = Number(session.durationInMinutes);

  const expectedEndTimestamp =
    actualStartTimestamp + sessionDuration * 60 * 1000;

  const hasValidTimer =
    status === "Active" &&
    Number.isFinite(actualStartTimestamp) &&
    Number.isFinite(expectedEndTimestamp) &&
    sessionDuration > 0;

  const isOvertime = hasValidTimer && currentTime >= expectedEndTimestamp;

  const timerSeconds = hasValidTimer
    ? isOvertime
      ? Math.floor((currentTime - expectedEndTimestamp) / 1000)
      : Math.ceil((expectedEndTimestamp - currentTime) / 1000)
    : 0;

  const gameName = Array.isArray(session.games)
    ? session.games
        .map((game) => game.name)
        .filter(Boolean)
        .join(", ")
    : session.games?.name || "Game unavailable";

  const stationNumber = session.station?.stationNumber || "";
  const stationName = session.station?.name || "Station unavailable";

  // const currentTime = new Date().getTime();
  // const originalStart = new Date(session.scheduledDate).getTime();
  // const hoursUntilStart = (originalStart - currentTime) / (1000 * 60 * 60);
  const bookingCurrentTime = new Date().getTime();
  const originalStart = new Date(session.scheduledDate).getTime();

  const hoursUntilStart =
    (originalStart - bookingCurrentTime) / (1000 * 60 * 60);

  const isPending = status === "Pending";
  const canRescheduleAndCanel = isPending && hoursUntilStart >= 24;

  const handleStartEditing = () => {
    setScheduledDate(getDateTimeLocalValue(session.scheduledDate));
    setFeedback({ type: "", message: "" });
    setIsEditing(true);
  };

  const handleReschedule = async (e) => {
    e.preventDefault();

    setFeedback({ type: "", message: "" });

    if (!scheduledDate) {
      setFeedback({
        type: "error",
        message: "Please select a new booking date and time.",
      });
      return;
    }

    const newDate = new Date(scheduledDate);

    if (Number.isNaN(newDate.getTime()) || newDate <= new Date()) {
      setFeedback({
        type: "error",
        message: "New booking time must be in the future.",
      });
      return;
    }

    setSaving(true);

    try {
      await rescheduleMyBooking(session._id, newDate.toISOString());

      setIsEditing(false);
      setFeedback({
        type: "success",
        message: "Booking time updated successfully.",
      });

      onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to reschedule booking.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelBooking = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?",
    );

    if (!confirmed) return;

    setFeedback({ type: "", message: "" });
    setSaving(true);

    try {
      await cancelMyBooking(session._id);

      setIsEditing(false);
      setFeedback({
        type: "success",
        message: "Booking cancelled successfully.",
      });

      onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to cancel booking.",
      });
    } finally {
      setSaving(false);
    }
  };

  const cancellationAndRescheduleDeadline = new Date(
    new Date(session.scheduledDate).getTime() - 24 * 60 * 60 * 1000,
  );

  const refundObject = session?.paymentHistory?.find(
    (payment) => payment.type === "refund",
  );

  const startOtp = session?.otp?.startOtp;
  const endOtp = session?.otp?.endOtp;
  const cancellationReason = session?.cancellationReason;
  // session?.cancellationReason;

  return (
    <article className="account-session-card">
      <div className="account-session-header">
        <div>
          <span className="account-session-reference">
            SESSION #{session._id?.slice(-8).toUpperCase() || "N/A"}
          </span>
          <h3>Station {stationNumber + " | " + stationName}</h3>
          {/* <h3>{stationName}</h3> */}
        </div>

        <span
          className={`account-session-status account-session-status-${status
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")}`}
        >
          {status}
        </span>
      </div>

      <div className="account-session-details">
        <div>
          <span>Game</span>
          <strong>{gameName}</strong>
        </div>

        <div>
          <span>Platform</span>
          <strong>{session.station?.platform?.name || "N/A"}</strong>
        </div>

        <div>
          <span>Scheduled Date</span>
          <strong>{formatDate(session.scheduledDate)}</strong>
        </div>

        <div>
          <span>Duration</span>
          <strong>{session.durationInMinutes || 0} minutes</strong>
        </div>

        <div>
          <span>Total Amount</span>
          <strong>{formatCurrency(session.payment?.totalAmount)}</strong>
        </div>

        <div>
          <span>Payment Status</span>
          <strong>{session.payment?.status || "Unknown"}</strong>
        </div>

        <div>
          <span>Booked At</span>
          <strong>{formatDate(session.createdAt) || "Unknown"}</strong>
        </div>

        <div>
          <span>Updated At</span>
          <strong>{formatDate(session.updatedAt) || "Unknown"}</strong>
        </div>

        <div>
          <span>Created By</span>
          <strong>{session.createdBy?.gamerTag || "Unknown"}</strong>
        </div>

        <div>
          {/* {console.log("Hours until start:", session._id?.slice(-8).toUpperCase(), + hoursUntilStart, "\n Original Start time " + originalStart + " - " + "\nCurrent Time " + currentTime)} */}
          {/* {console.log("Booking time debug:", {
            scheduledDate: session.scheduledDate,
            parsedScheduledDate: new Date(session.scheduledDate).toString(),
            originalStart,
            currentTime,
            hoursUntilStart,
            hoursUntilStartRounded: Number(hoursUntilStart.toFixed(2)),
          })} */}
          <span>Cancellation & Rechedule allowed till</span>
          {status == "Pending" && canRescheduleAndCanel ? (
            <strong>{formatDate(cancellationAndRescheduleDeadline)}</strong>
          ) : (
            <strong>Deadline Passed</strong>
          )}
        </div>

        {session?.notes && (
          <div>
            <span>Notes</span>
            <strong>{session.notes}</strong>
          </div>
        )}

        {status === "Cancelled" && (
          <>
            <div>
              <span>Refund Amount</span>
              <strong>
                {refundObject ? formatCurrency(refundObject.amount) : "N/A"}
              </strong>
            </div>
            {cancellationReason && (
              <div>
                <span>Cancellation Reason</span>
                <strong>{cancellationReason}</strong>
              </div>
            )}
          </>
        )}

        {startOtp && session?.payment?.status === "Paid" && (
          <div>
            <span>START OTP</span>
            <strong>{startOtp}</strong>
          </div>
        )}

        {endOtp &&
          session?.payment?.status === "Paid" &&
          status === "Active" && (
            <div>
              <span>END OTP</span>
              <strong>{endOtp}</strong>
            </div>
          )}
      </div>

      {status === "Active" && (
        <div
          className={`account-active-session ${
            isOvertime ? "account-active-session-overtime" : ""
          }`}
        >
          <div className="account-active-session-info">
            <strong>
              {isOvertime
                ? "Gaming Session Overtime"
                : "Gaming Session In Progress"}
            </strong>

            <span>Started: {formatDate(session.actualStartTime)}</span>

            {hasValidTimer && (
              <span>
                Expected End: {formatDate(new Date(expectedEndTimestamp))}
              </span>
            )}
          </div>

          {hasValidTimer && (
            <div className="account-session-timer">
              <span>{isOvertime ? "Overtime Elapsed" : "Time Remaining"}</span>

              <strong>{formatTimerDuration(timerSeconds)}</strong>
            </div>
          )}
        </div>
      )}

      {canRescheduleAndCanel && (
        <div className="account-booking-actions">
          {!isEditing && (
            <button
              type="button"
              className="account-booking-button"
              onClick={handleStartEditing}
              disabled={saving}
            >
              Reschedule
            </button>
          )}

          <button
            type="button"
            className="account-booking-button account-booking-button-danger"
            onClick={handleCancelBooking}
            disabled={saving}
          >
            {saving ? "Cancelling..." : "Cancel Booking"}
          </button>
        </div>
      )}

      {isEditing && (
        <form className="account-reschedule-form" onSubmit={handleReschedule}>
          <label htmlFor={`reschedule-${session._id}`}>
            Select New Date and Time
          </label>

          <input
            id={`reschedule-${session._id}`}
            type="datetime-local"
            value={scheduledDate}
            min={getDateTimeLocalValue(new Date())}
            onChange={(e) => setScheduledDate(e.target.value)}
            required
            disabled={saving}
          />

          <div className="account-booking-actions">
            <button
              type="submit"
              className="account-booking-button"
              disabled={saving}
            >
              {saving ? "Updating..." : "Save New Time"}
            </button>

            <button
              type="button"
              className="account-booking-button account-booking-button-secondary"
              onClick={() => setIsEditing(false)}
              disabled={saving}
            >
              Go Back
            </button>
          </div>
        </form>
      )}

      {status === "Active" && (
        <div className="food-order-actions">
          <button
            type="button"
            className="food-order-button"
            disabled={status !== "Active"}
            onClick={() => {
              navigate("/food");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Order Food
          </button>
        </div>
      )}

      {feedback.message && (
        <p
          className={`account-booking-feedback account-booking-feedback-${feedback.type}`}
        >
          {feedback.message}
        </p>
      )}
    </article>
  );
}

function GamingHistory({ sessions, loading, error, onRetry, onRefresh }) {
  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      ),
    [sessions],
  );

  return (
    <section className="account-gaming-section">
      <div className="account-section-heading">
        <p className="account-eyebrow">YOUR GAMING ACTIVITY</p>
        <h2>My Gaming Sessions</h2>
        <p>View your bookings and gaming session history.</p>
      </div>

      {loading ? (
        <div className="account-message">Loading your gaming sessions...</div>
      ) : error ? (
        <div className="account-message account-error">
          <p>{error}</p>
          <button type="button" onClick={onRetry}>
            Try Again
          </button>
        </div>
      ) : sortedSessions.length === 0 ? (
        <div className="account-message">
          <h3>No gaming sessions yet</h3>
          <p>
            Your gaming bookings will appear here once you make your first
            reservation.
          </p>
        </div>
      ) : (
        <div className="account-session-list">
          {sortedSessions.map((session) => (
            <SessionCard
              key={session._id}
              session={session}
              onRefresh={onRefresh}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default GamingHistory;
