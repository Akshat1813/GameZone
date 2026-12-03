
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import "./BookingSuccessModal.css";

function formatBookingDate(date) {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours && remainingMinutes) {
    return `${hours} hour${hours > 1 ? "s" : ""} 30 minutes`;
  }

  if (hours) {
    return `${hours} hour${hours > 1 ? "s" : ""}`;
  }

  return `${minutes} minutes`;
}

function BookingSuccessModal({ booking }) {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(30);

  useEffect(() => {
    if (countdown <= 0) {
      navigate("/my-bookings", { replace: true });
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((current) => current - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, navigate]);

  if (!booking) return null;

  return (
    <div className="booking-success-overlay">
      <section
        className="booking-success-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-success-title"
      >
        <div className="booking-success-icon">✓</div>

        <p className="booking-success-eyebrow">GAMEZONE CONFIRMATION</p>

        <h2 id="booking-success-title">Booking Successful!</h2>

        <p className="booking-success-message">
          Your gaming session has been successfully booked.
        </p>

        <div className="booking-success-details">
          <div>
            <span>Game</span>
            <strong>{booking.game || "Not available"}</strong>
          </div>

          <div>
            <span>Gaming Station</span>
            <strong>{booking.station || "Not available"}</strong>
          </div>

          <div>
            <span>Date & Time</span>
            <strong>{formatBookingDate(booking.scheduledDate)}</strong>
          </div>

          <div>
            <span>Duration</span>
            <strong>
              {formatDuration(Number(booking.durationInMinutes) || 0)}
            </strong>
          </div>

          <div>
            <span>Extra Controllers</span>
            <strong>{booking.extraControllers ?? 0}</strong>
          </div>

          <div>
            <span>Accessories</span>
            <strong>
              {booking.accessories?.length
                ? booking.accessories.join(", ")
                : "None"}
            </strong>
          </div>

          <div>
            <span>Payment Mode</span>
            <strong>{booking.paymentMode || "Not available"}</strong>
          </div>

          <div className="booking-success-total">
            <span>Booking Amount</span>
            <strong>
              ₹{Number(booking.totalAmount || 0).toFixed(2)}
            </strong>
          </div>
        </div>

        <div className="booking-success-actions">
          <Link to="/my-bookings" className="booking-success-primary">
            Show My Bookings
          </Link>

          <Link to="/food" className="booking-success-secondary">
            Browse Food Menu
          </Link>
        </div>

        <p className="booking-success-countdown">
          Redirecting to your bookings in{" "}
          <strong>{countdown}</strong> seconds
        </p>
      </section>
    </div>
  );
}

export default BookingSuccessModal;
