
import { useState } from "react";
import "./FoodCheckout.css";

function FoodCheckout({
  onCheckout,
  submitting,
  disabled,
  error,
}) {
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("lounge");

  async function handleSubmit(event) {
    event.preventDefault();

    await onCheckout(notes, paymentMethod);
  }

  return (
    <form className="food-checkout" onSubmit={handleSubmit}>
      <div className="food-checkout-payment">
        <label>Payment method</label>

        <div className="food-checkout-payment-options">
          <label className="food-checkout-payment-option">
            <input
              type="radio"
              name="food-payment-method"
              value="lounge"
              checked={paymentMethod === "lounge"}
              onChange={(event) => setPaymentMethod(event.target.value)}
              disabled={submitting}
            />
            <span>At Lounge</span>
          </label>

          <label className="food-checkout-payment-option">
            <input
              type="radio"
              name="food-payment-method"
              value="online"
              checked={paymentMethod === "online"}
              onChange={(event) => setPaymentMethod(event.target.value)}
              disabled={submitting}
            />
            <span>Pay Online (Cashfree)</span>
          </label>
        </div>
      </div>

      <div className="food-checkout-notes">
        <label htmlFor="food-order-notes">
          Special instructions
          <span> (optional)</span>
        </label>

        <textarea
          id="food-order-notes"
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Any instructions for your order?"
          rows={3}
          maxLength={500}
          disabled={submitting}
        />
      </div>

      {error && (
        <p className="food-checkout-error" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="primary-button checkout-button"
        disabled={disabled || submitting}
      >
        {submitting ? (
          paymentMethod === "online" ? (
            "Redirecting to payment..."
          ) : (
            "Placing order..."
          )
        ) : (
          <>
            {disabled
              ? "Book a session to place order"
              : paymentMethod === "online"
                ? "Continue to payment"
                : "Place food order"}
            {" "}
            <span>→</span>
          </>
        )}
      </button>
    </form>
  );
}

export default FoodCheckout;
