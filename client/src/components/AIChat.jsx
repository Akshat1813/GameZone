import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  sendAIMessage,
  prepareAIBookingConfirmation,
  confirmAIBooking,
} from "../api/aiApi.js";

import "./AIChat.css";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatBookingDate(date) {
  if (!date) return "Not selected";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

function AIChat({ user, onOpenAuth }) {
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [bookingCompleted, setBookingCompleted] = useState(null);
  const [bookingDraft, setBookingDraft] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, sending, bookingDraft, bookingCompleted]);

  const isAdmin = user?.role === "admin";
  function getWelcomeMessage() {
    return {
      role: "assistant",
      text: isAdmin
        ? "Hello! I'm your GameZone AI assistant. I can help you analyze bookings, revenue, station utilization, food orders, and gaming operations."
        : "Hey! Welcome to GameZone. I can help you discover games, check station availability, explore our food menu, and assist with bookings.",
    };
  }

  function handleOpenChat() {
    if (!user) {
      onOpenAuth?.();
      return;
    }

    setIsOpen(true);

    if (!conversationId) {
      setConversationId(crypto.randomUUID());
    }

    if (messages.length === 0) {
      setMessages([getWelcomeMessage()]);
    }
  }

  function handleNewChat() {
    setConversationId(crypto.randomUUID());
    setMessages([getWelcomeMessage()]);
    setInput("");
    setError("");
    setBookingDraft(null);
    setBookingCompleted(null);
  }

  async function handleSendMessage(event) {
    event.preventDefault();

    const message = input.trim();

    if (!message || sending || confirming) return;

    setError("");
    setInput("");
    setSending(true);

    setMessages((current) => [
      ...current,
      {
        role: "user",
        text: message,
      },
    ]);

    try {
      const result = await sendAIMessage(message, conversationId);
      const nextBookingDraft = result.bookingDraft || null;

      // Clear any previous booking completion when starting a new booking flow.
      if (nextBookingDraft) {
        setBookingCompleted(null);
      }

      setBookingDraft(nextBookingDraft);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.reply || "I couldn't generate a response.",
          bookingDraft: nextBookingDraft,
        },
      ]);
    } catch (err) {
      setError(err.message || "Unable to contact the GameZone AI assistant.");
      setInput(message);
    } finally {
      setSending(false);
    }
  }

  async function handleConfirmBooking() {
    if (confirming || !bookingDraft?.isComplete) return;

    if (bookingDraft.paymentMode !== "At Lounge") return;

    setConfirming(true);
    setError("");

    try {
      const preparation = await prepareAIBookingConfirmation();

      if (!preparation?.confirmationToken) {
        throw new Error("Unable to prepare booking confirmation.");
      }

      const result = await confirmAIBooking(preparation.confirmationToken);

      setBookingCompleted(result.booking || null);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.booking
            ? "Your booking has been successfully confirmed! You can view its details in My Bookings."
            : "Your booking confirmation was processed.",
        },
      ]);
    } catch (err) {
      setError(
        err.message || "Unable to confirm your booking. Please try again.",
      );
    } finally {
      setConfirming(false);
    }
  }

  function handleContinueToBooking() {
    if (!bookingDraft?.isComplete || bookingDraft.paymentMode !== "Online") {
      return;
    }

    try {
      // This is only a prefill handoff.
      // The existing BookingPage performs validation and payment.
      sessionStorage.setItem(
        "gamezone-ai-booking-draft",
        JSON.stringify(bookingDraft),
      );

      setIsOpen(false);
      navigate("/book");
    } catch {
      setError("Unable to transfer your booking details. Please try again.");
    }
  }

  function handleCloseChat() {
    setIsOpen(false);
    setError("");
  }

  function handleViewBookings() {
    setIsOpen(false);
    navigate("/my-bookings");
  }

  return (
    <div className="ai-chat-widget">
      {!isOpen && (
        <button
          type="button"
          className="ai-chat-launcher"
          onClick={handleOpenChat}
          aria-label="Open GameZone AI assistant"
        >
          <span className="ai-chat-launcher-icon">
            <img
              src="https://res.cloudinary.com/k0vabrv3/image/upload/v1796658594/GameZone_AI_icon.png"
              alt="GameZone AI"
              className="ai-chat-icon-image"
            />
          </span>
          <span className="ai-chat-launcher-text">GameZone AI</span>
        </button>
      )}

      {isOpen && (
        <section className="ai-chat-panel" aria-label="GameZone AI assistant">
          <header className="ai-chat-header">
            <div className="ai-chat-header-info">
              <div className="ai-chat-avatar">
                <img
                  src="https://res.cloudinary.com/k0vabrv3/image/upload/v1796658594/GameZone_AI_icon.png"
                  alt="GameZone AI"
                  className="ai-chat-icon-image"
                />
              </div>

              <div>
                <h2>GAMEZONE AI</h2>
                <p>
                  <span className="ai-chat-status-dot" />
                  AI Assistant
                </p>
              </div>
            </div>

            <button
              type="button"
              className="ai-chat-new"
              onClick={handleNewChat}
              disabled={sending || confirming}
              title="Start a new conversation"
            >
              + New Chat
            </button>

            <button
              type="button"
              className="ai-chat-close"
              onClick={handleCloseChat}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="ai-chat-messages">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`ai-chat-message ${message.role}`}
              >
                <div
                  className={`ai-chat-message-content ${
                    message.role === "assistant" ? "ai-chat-markdown" : ""
                  }`}
                >
                  {message.role === "assistant" ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {message.text || ""}
                    </ReactMarkdown>
                  ) : (
                    message.text
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="ai-chat-message assistant">
                <div className="ai-chat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            {bookingDraft?.isComplete && !bookingCompleted && (
              <div className="ai-chat-booking-card">
                <div className="ai-chat-booking-heading">
                  <span>BOOKING SUMMARY</span>
                  <strong>Ready for review</strong>
                </div>

                {bookingDraft.game?.coverImage && (
                  <div className="ai-chat-game-preview">
                    <img
                      src={bookingDraft.game.coverImage}
                      alt={`${bookingDraft.game.name} cover`}
                      className="ai-chat-game-cover"
                      loading="lazy"
                    />
                    <div className="ai-chat-game-preview-info">
                      <strong>{bookingDraft.game.name}</strong>
                      <span>{bookingDraft.game.platforms?.join(" / ")}</span>
                    </div>
                  </div>
                )}
                <div className="ai-chat-booking-details">
                  <div>
                    <span>Game</span>
                    <strong>{bookingDraft.game?.name || "Not selected"}</strong>
                  </div>

                  <div>
                    <span>Station</span>
                    <strong>
                      {bookingDraft.station?.name || "Not selected"}
                    </strong>
                  </div>

                  <div>
                    <span>Date & time</span>
                    <strong>
                      {formatBookingDate(bookingDraft.scheduledDate)}
                    </strong>
                  </div>

                  <div>
                    <span>Duration</span>
                    <strong>{bookingDraft.durationInMinutes} minutes</strong>
                  </div>

                  <div>
                    <span>Extra controllers</span>
                    <strong>{bookingDraft.extraControllers || 0}</strong>
                  </div>

                  <div>
                    <span>Accessories</span>
                    <strong>
                      {bookingDraft.accessories?.length
                        ? bookingDraft.accessories.join(", ")
                        : "None"}
                    </strong>
                  </div>
                  <div>
                    <span>Notes</span>
                    <strong>{bookingDraft.notes || "None"}</strong>
                  </div>

                  <div>
                    <span>Payment</span>
                    <strong>{bookingDraft.paymentMode}</strong>
                  </div>

                  {bookingDraft.quote && (
                    <div className="ai-chat-booking-total">
                      <span>Estimated total</span>
                      <strong>
                        {formatCurrency(bookingDraft.quote.totalAmount)}
                      </strong>
                    </div>
                  )}
                </div>

                {bookingDraft.paymentMode === "At Lounge" && (
                  <>
                    <p className="ai-chat-booking-notice">
                      Please review these details. Your booking will only be
                      created after you confirm.
                    </p>

                    <button
                      type="button"
                      className="ai-chat-action-button"
                      onClick={handleConfirmBooking}
                      disabled={confirming || sending}
                    >
                      {confirming ? "CONFIRMING BOOKING..." : "CONFIRM BOOKING"}
                    </button>
                  </>
                )}

                {bookingDraft.paymentMode === "Online" && (
                  <>
                    <p className="ai-chat-booking-notice">
                      Continue to the booking page to review your details and
                      complete the existing online payment process.
                    </p>

                    <button
                      type="button"
                      className="ai-chat-action-button"
                      onClick={handleContinueToBooking}
                      disabled={sending || confirming}
                    >
                      CONTINUE TO BOOKING
                    </button>
                  </>
                )}
              </div>
            )}

            {bookingCompleted && (
              <div className="ai-chat-booking-card ai-chat-completed">
                <div className="ai-chat-booking-heading">
                  <span>BOOKING CONFIRMED</span>
                  <strong>Success</strong>
                </div>

                <p>Your booking has been created successfully.</p>

                <button
                  type="button"
                  className="ai-chat-action-button"
                  onClick={handleViewBookings}
                >
                  VIEW MY BOOKINGS
                </button>
              </div>
            )}

            {error && (
              <div className="ai-chat-error" role="alert">
                {error}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="ai-chat-input-area" onSubmit={handleSendMessage}>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask GameZone AI anything..."
              maxLength={2000}
              disabled={sending || confirming}
              aria-label="Message GameZone AI"
            />

            <button
              type="submit"
              disabled={!input.trim() || sending || confirming}
              aria-label="Send message"
            >
              ➤
            </button>
          </form>

          <div className="ai-chat-footer">Powered by GameZone AI</div>
        </section>
      )}
    </div>
  );
}

export default AIChat;
