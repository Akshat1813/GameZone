import { chatWithGameZoneAI } from "../services/aiService.js";
import {
  getAiBookingDraft,
  prepareAiBookingConfirmation,
  confirmAiBookingDraft,
} from "../services/aiBookingService.js";

export const chatWithAI = async (req, res) => {
  try {
    const { message, conversationId } = req.body;

    const result = await chatWithGameZoneAI(message, req.user, conversationId);

    // Return a booking draft only when booking-related tools
    // were accessed during the current AI conversation.
    const bookingDraft = result.bookingDraftAccessed
      ? getAiBookingDraft(req.user._id)
      : null;

    return res.status(200).json({
      success: true,
      message: "AI response generated successfully",
      data: {
        reply: result.reply,
        bookingDraft,
      },
    });
  } catch (error) {
    console.error("GameZone AI error:", error.message);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to process your request right now. Please try again.",
    });
  }
};

// Generate a short-lived token for the customer's current
// complete Pay at Lounge booking draft.
export const prepareAIChatBookingConfirmation = async (req, res) => {
  try {
    const result = await prepareAiBookingConfirmation(req.user._id);

    return res.status(200).json({
      success: true,
      message: "Booking confirmation is ready.",
      data: result,
    });
  } catch (error) {
    console.error("AI booking preparation error:", error.message);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to prepare your booking confirmation. Please try again.",
    });
  }
};

// Confirm the booking using the short-lived confirmation token.
export const confirmAIChatBooking = async (req, res) => {
  try {
    const { confirmationToken } = req.body;

    const result = await confirmAiBookingDraft(req.user._id, confirmationToken);

    return res.status(200).json({
      success: true,
      message: result.message,
      data: {
        booking: result.booking,
      },
    });
  } catch (error) {
    console.error("AI booking confirmation error:", error.message);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to confirm your booking right now. Please try again.",
    });
  }
};
