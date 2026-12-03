import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  verifyCashfreePayment,
  cancelCashfreePayment,
} from "../api/cashfreeApi.js";

import { verifyFoodCashfreePayment } from "../api/foodApi.js";
import { getCurrentUser } from "../api/authApi.js";
import BookingSuccessModal from "../components/BookingSuccessModal.jsx";

import "./PaymentReturnPage.css";

function PaymentReturnPage() {
  const [searchParams] = useSearchParams();

  const orderId = searchParams.get("order_id");
  const isFoodPayment = searchParams.get("type") === "food";

  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState(
    "Please wait while we verify your payment directly with Cashfree.",
  );
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const verificationStarted = useRef(false);

  const verifyPayment = useCallback(async () => {
    if (!orderId) {
      setStatus("failed");
      setMessage("Cashfree order ID was not found.");
      return;
    }

    if (!localStorage.getItem("token")) {
      setStatus("failed");
      setMessage(
        "Please log in with the account used for this payment, then try verification again.",
      );
      return;
    }

    setStatus("verifying");
    setMessage("Verifying your payment. Please do not close this page.");

    try {
      if (isFoodPayment) {
        const response = await verifyFoodCashfreePayment(orderId);

        if (!response.success) {
          throw new Error(
            response.message || "Food payment verification was unsuccessful.",
          );
        }

        // Clear the correct customer's cart only after backend verification.
        try {
          const currentUser = await getCurrentUser();

          if (currentUser?._id) {
            window.dispatchEvent(
              new CustomEvent("gamezone:food-payment-verified", {
                detail: { userId: currentUser._id },
              }),
            );
          }
        } catch (cartError) {
          console.error(
            "Food payment verified, but cart synchronization failed:",
            cartError,
          );
        }

        if (response.requiresReconciliation) {
          setStatus("reconciliation");
          setMessage(
            response.message ||
              "Your food payment was verified, but the order requires administrator review. Please contact the lounge administrator.",
          );
        } else {
          setStatus("success");
          setMessage(
            response.message ||
              "Your food order payment has been verified successfully.",
          );
        }

        return;
      }

      // Existing gaming-session booking verification.
      const response = await verifyCashfreePayment(orderId);

      if (!response.success) {
        throw new Error(
          response.message || "Payment verification was unsuccessful.",
        );
      }

      if (response.requiresReconciliation) {
        setStatus("reconciliation");
        setMessage(
          "Your booking payment has been verified successfully. However, additional successful payment(s) were detected. Our administrator needs to review these additional charges. Please contact the lounge administrator if you need assistance.",
        );
      } else {
        setStatus("success");
        setMessage(
          response.message || "Your payment has been verified successfully.",
        );

        if (response.data?._id) {
          const savedBooking = sessionStorage.getItem(
            "gamezone-pending-booking",
          );

          if (savedBooking) {
            try {
              const parsedBooking = JSON.parse(savedBooking);

              if (parsedBooking.orderId === orderId && parsedBooking.booking) {
                setBookingSuccess(parsedBooking.booking);

                sessionStorage.removeItem("gamezone-pending-booking");
              }
            } catch (storageError) {
              console.error(
                "Unable to restore the booking summary:",
                storageError,
              );
            }
          }
        }
      }
    } catch (error) {
      setStatus("failed");
      setMessage(
        error.message || "Unable to verify your payment at this time.",
      );
    }
  }, [orderId, isFoodPayment]);

  const cancelCheckout = useCallback(async () => {
    if (isFoodPayment) return;

    if (!orderId) {
      setStatus("failed");
      setMessage("Cashfree order ID was not found.");
      return;
    }

    if (!localStorage.getItem("token")) {
      setStatus("failed");
      setMessage(
        "Please log in with the account used for this booking to cancel checkout.",
      );
      return;
    }

    setStatus("cancelling");
    setMessage(
      "Requesting cancellation from Cashfree. Please wait while we confirm the result.",
    );

    try {
      const response = await cancelCashfreePayment(orderId);

      if (!response.success) {
        throw new Error(response.message || "Unable to cancel the payment.");
      }

      if (response.cancelled) {
        setStatus("cancelled");
        setMessage(
          response.message ||
            "Checkout was cancelled and your temporary reservation has been released.",
        );
        return;
      }

      if (response.status === "TERMINATION_REQUESTED") {
        setStatus("cancelling");
        setMessage(
          "Cashfree has received your cancellation request. The reservation will remain temporarily held until Cashfree confirms that the order has been terminated. You can check the status again shortly.",
        );
        return;
      }

      if (response.status === "Paid" || response.status === "PAID") {
        await verifyPayment();
        return;
      }

      setStatus("failed");
      setMessage(
        response.message ||
          "Cancellation has not yet been confirmed. Please check the status again.",
      );
    } catch (error) {
      setStatus("failed");
      setMessage(error.message || "Unable to cancel checkout at this time.");
    }
  }, [orderId, isFoodPayment, verifyPayment]);

  useEffect(() => {
    if (verificationStarted.current) return;

    verificationStarted.current = true;
    verifyPayment();
  }, [verifyPayment]);

  const destination = isFoodPayment ? "/food" : "/my-bookings";

  return (
    <main className="payment-return-page">
      <section className="payment-return-card">
        {(status === "verifying" || status === "cancelling") && (
          <div className="payment-return-icon">...</div>
        )}

        {status === "success" && <div className="payment-return-icon">✓</div>}

        {status === "reconciliation" && (
          <div className="payment-return-icon">!</div>
        )}

        {(status === "failed" || status === "cancelled") && (
          <div className="payment-return-icon">!</div>
        )}

        <h1>
          {status === "verifying"
            ? "Verifying Payment"
            : status === "success"
              ? "Payment Successful"
              : status === "reconciliation"
                ? "Payment Verified - Review Required"
                : status === "cancelling"
                  ? "Cancellation Processing"
                  : status === "cancelled"
                    ? "Checkout Cancelled"
                    : "Payment Verification Failed"}
        </h1>

        <p>{message}</p>

        {(status === "verifying" || status === "cancelling") && (
          <p>Please wait. This may take a few moments.</p>
        )}

        {(status === "success" || status === "reconciliation") && (
          <Link to={destination} className="payment-return-button">
            {isFoodPayment ? "Return to Food Menu" : "View My Bookings"}
          </Link>
        )}

        {status === "failed" && (
          <div className="payment-return-actions">
            <button
              type="button"
              className="payment-return-button"
              onClick={verifyPayment}
            >
              Retry Verification
            </button>

            {!isFoodPayment && (
              <button
                type="button"
                className="payment-return-button"
                onClick={cancelCheckout}
              >
                Cancel Checkout & Release Reservation
              </button>
            )}

            <Link to={destination} className="payment-return-link">
              {isFoodPayment ? "Return to Food Menu" : "View My Bookings"}
            </Link>
          </div>
        )}

        {status === "cancelling" && (
          <div className="payment-return-actions">
            <button
              type="button"
              className="payment-return-button"
              onClick={cancelCheckout}
            >
              Check Cancellation Status
            </button>

            <button
              type="button"
              className="payment-return-link"
              onClick={verifyPayment}
            >
              Check Payment Status
            </button>
          </div>
        )}

        {status === "cancelled" && (
          <div className="payment-return-actions">
            <Link to="/book" className="payment-return-button">
              Book Another Session
            </Link>

            <Link to="/my-bookings" className="payment-return-link">
              View My Bookings
            </Link>
          </div>
        )}

        <p className="payment-return-order">
          Order ID: {orderId || "Not available"}
        </p>
      </section>

      {bookingSuccess && !isFoodPayment && (
        <BookingSuccessModal booking={bookingSuccess} />
      )}
    </main>
  );
}
export default PaymentReturnPage;
