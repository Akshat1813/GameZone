
import { load } from "@cashfreepayments/cashfree-js";

let cashfreeInstancePromise = null;

export const openCashfreeCheckout = async (paymentSessionId) => {
  if (!paymentSessionId) {
    throw new Error("Cashfree payment session ID is missing.");
  }

  if (!cashfreeInstancePromise) {
    cashfreeInstancePromise = load({
      mode: "sandbox",
    });
  }

  const cashfree = await cashfreeInstancePromise;

  if (!cashfree) {
    cashfreeInstancePromise = null;
    throw new Error("Unable to load Cashfree checkout.");
  }

  return cashfree.checkout({
    paymentSessionId,
    redirectTarget: "_self",
  });
};
