import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/api.js";
import { createCashfreeOrder } from "../api/cashfreeApi.js";
import { openCashfreeCheckout } from "../api/cashfreeCheckoutApi.js";
import "./BookingPage.css";
import BookingSuccessModal from "../components/BookingSuccessModal.jsx";

function getGamePlatforms(game) {
  return game.platforms || [];
}

function formatDateTimeLocal(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60 * 1000,
  );

  return localDate.toISOString().slice(0, 16);
}

function getCompatibleStationsForGame(game, stations) {
  if (!game) return [];

  const supportedPlatforms = getGamePlatforms(game);

  return stations.filter((station) => {
    const supportsGame =
      Array.isArray(station.games) &&
      station.games.some((stationGame) => {
        const gameId =
          typeof stationGame === "object" && stationGame !== null
            ? stationGame._id
            : stationGame;

        return String(gameId) === String(game._id);
      });

    const supportsPlatform = supportedPlatforms.some(
      (gamePlatform) =>
        String(gamePlatform?._id || gamePlatform) ===
        String(station.platform?._id || station.platform),
    );

    const isBookable =
      station.status !== "Inactive" && station.status !== "Maintenance";

    return supportsGame && supportsPlatform && isBookable;
  });
}
function BookingPage() {
  const [searchParams] = useSearchParams();
  const bookingSubmitButtonRef = useRef(null);
  const shouldScrollToSubmitRef = useRef(false);

  const [games, setGames] = useState([]);
  const [stations, setStations] = useState([]);

  const [selectedGame, setSelectedGame] = useState(
    searchParams.get("game") || "",
  );
  const [selectedStation, setSelectedStation] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [durationInMinutes, setDurationInMinutes] = useState(60);
  const [extraControllers, setExtraControllers] = useState(0);
  const [selectedAccessories, setSelectedAccessories] = useState([]);
  const [notes, setNotes] = useState("");
  const [paymentMode, setPaymentMode] = useState("At Lounge");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // const [success, setSuccess] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function loadBookingData() {
      try {
        const [gamesResponse, stationsResponse] = await Promise.all([
          apiRequest("/games"),
          apiRequest("/stations"),
        ]);

        if (!Array.isArray(gamesResponse)) {
          throw new Error("Unable to load games.");
        }

        if (!Array.isArray(stationsResponse)) {
          throw new Error("Unable to load gaming stations.");
        }

        if (ignore) return;

        setGames(gamesResponse);
        setStations(stationsResponse);

        const availableGames = gamesResponse.filter((game) => game.available);

        // Check whether the customer arrived from the AI assistant.
        const savedDraft = sessionStorage.getItem("gamezone-ai-booking-draft");

        let aiDraftApplied = false;

        if (savedDraft) {
          try {
            const draft = JSON.parse(savedDraft);

            const gameId = String(draft.game?.id || "");
            const stationId = String(draft.station?.id || "");

            const matchingGame = availableGames.find(
              (game) => String(game._id) === gameId,
            );

            const matchingStation = stationsResponse.find(
              (station) => String(station._id) === stationId,
            );

            if (matchingGame && matchingStation) {
              const compatibleStations = getCompatibleStationsForGame(
                matchingGame,
                stationsResponse,
              );

              const isCompatible = compatibleStations.some(
                (station) => String(station._id) === stationId,
              );

              if (isCompatible) {
                setSelectedGame(gameId);
                setSelectedStation(stationId);
                setScheduledDate(formatDateTimeLocal(draft.scheduledDate));
                setDurationInMinutes(Number(draft.durationInMinutes) || 60);
                setExtraControllers(Number(draft.extraControllers) || 0);
                setSelectedAccessories(
                  Array.isArray(draft.accessories) ? draft.accessories : [],
                );
                setNotes(draft.notes || "");
                setPaymentMode(
                  draft.paymentMode === "Online" ? "Online" : "At Lounge",
                );

                setError("");
                aiDraftApplied = true;
                shouldScrollToSubmitRef.current = true;
              } else {
                setError(
                  "The selected station is no longer compatible with this game. Please select another station.",
                );
              }
            } else {
              setError(
                "Some booking details are no longer available. Please review your booking.",
              );
            }
          } catch (draftError) {
            console.error("Unable to apply AI booking draft:", draftError);

            setError(
              "Unable to load the AI booking details. Please enter them manually.",
            );
          } finally {
            sessionStorage.removeItem("gamezone-ai-booking-draft");
          }
        }

        // Use the existing random defaults only when no valid
        // AI booking draft was applied.
        if (!aiDraftApplied) {
          const requestedGameId = searchParams.get("game");

          const requestedGame = availableGames.find(
            (game) => String(game._id) === requestedGameId,
          );

          const initialGame =
            requestedGame ||
            availableGames[Math.floor(Math.random() * availableGames.length)];

          setSelectedGame(initialGame?._id || "");

          const initialCompatibleStations = getCompatibleStationsForGame(
            initialGame,
            stationsResponse,
          );

          const randomStation =
            initialCompatibleStations[
              Math.floor(Math.random() * initialCompatibleStations.length)
            ];

          setSelectedStation(randomStation?._id || "");
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Unable to load booking information.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadBookingData();

    return () => {
      ignore = true;
    };
  }, [searchParams]);

  // Automatically scroll to the submit button after applying
  // a valid booking draft received from the AI assistant.
  useEffect(() => {
    if (loading || !shouldScrollToSubmitRef.current) {
      return;
    }

    if (!selectedGame || !selectedStation || !scheduledDate) {
      return;
    }

    bookingSubmitButtonRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });

    shouldScrollToSubmitRef.current = false;
  }, [loading, selectedGame, selectedStation, scheduledDate]);

  const selectedGameData = useMemo(
    () => games.find((game) => game._id === selectedGame),
    [games, selectedGame],
  );

  const availableGames = useMemo(
    () => games.filter((game) => game.available),
    [games],
  );

  const selectedGameIndex = useMemo(
    () => availableGames.findIndex((game) => game._id === selectedGame),
    [availableGames, selectedGame],
  );

  const compatibleStations = useMemo(
    () => getCompatibleStationsForGame(selectedGameData, stations),
    [stations, selectedGameData],
  );

  const selectedStationData = useMemo(
    () => compatibleStations.find((station) => station._id === selectedStation),
    [compatibleStations, selectedStation],
  );

  const maxExtraControllers = useMemo(() => {
    if (!selectedGameData || !selectedStationData) return 0;

    const gameControllerLimit = Math.max(
      0,
      (selectedGameData.localMultiplayer || 1) - 1,
    );

    const stationControllerLimit = Math.max(
      0,
      (selectedStationData.controllerCount || 1) - 1,
    );

    return Math.min(gameControllerLimit, stationControllerLimit);
  }, [selectedGameData, selectedStationData]);

  const priceBreakdown = useMemo(() => {
    if (!selectedStationData) {
      return {
        gamingAmount: 0,
        controllerAmount: 0,
        accessoryItems: [],
        accessoryAmount: 0,
        total: 0,
      };
    }

    const hoursPlayed = Math.floor(durationInMinutes / 60);
    const halfHoursPlayed = durationInMinutes % 60 !== 0 ? 1 : 0;

    const gamingAmount =
      hoursPlayed * selectedStationData.hourlyRate +
      halfHoursPlayed * selectedStationData.halfHourlyRate;

    const controllerAmount =
      extraControllers *
      (selectedStationData.halfCostPerController * halfHoursPlayed +
        selectedStationData.fullCostPerController * hoursPlayed);

    const accessoryItems = selectedAccessories.map((accessoryName) => {
      const accessory = (selectedStationData.accessories || []).find(
        (item) => item.name === accessoryName,
      );

      const amount = accessory
        ? hoursPlayed * Number(accessory.hourlyRate) +
          halfHoursPlayed * Number(accessory.halfHourlyRate)
        : 0;

      return {
        name: accessoryName,
        amount,
      };
    });

    const accessoryAmount = accessoryItems.reduce(
      (total, item) => total + item.amount,
      0,
    );

    return {
      gamingAmount,
      controllerAmount,
      accessoryItems,
      accessoryAmount,
      total: gamingAmount + controllerAmount + accessoryAmount,
    };
  }, [
    selectedStationData,
    durationInMinutes,
    extraControllers,
    selectedAccessories,
  ]);

  const estimatedAmount = priceBreakdown.total;

  const minimumDateTime = useMemo(() => {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);

    return localDate.toISOString().slice(0, 16);
  }, []);

  function handleGameChange(gameId) {
    if (gameId === selectedGame) return;

    const game = games.find((item) => item._id === gameId);

    const availableStations = getCompatibleStationsForGame(game, stations);

    const randomIndex = Math.floor(Math.random() * availableStations.length);

    setSelectedGame(gameId);
    setSelectedStation(availableStations[randomIndex]?._id || "");
    setExtraControllers(0);
    setSelectedAccessories([]);
    setError("");
  }

  function changeGameByOffset(direction) {
    if (availableGames.length <= 1) return;

    const currentIndex = Math.max(0, selectedGameIndex);
    const nextIndex =
      (currentIndex + direction + availableGames.length) %
      availableGames.length;

    handleGameChange(availableGames[nextIndex]._id);
  }

  function handleStationChange(event) {
    setSelectedStation(event.target.value);
    setExtraControllers(0);
    setSelectedAccessories([]);
    setError("");
  }

  function handleAccessoryToggle(accessoryName, checked) {
    setSelectedAccessories((previous) => {
      if (checked) {
        return [...previous, accessoryName];
      }

      return previous.filter((name) => name !== accessoryName);
    });

    setError("");
  }

  function handleDateChange(event) {
    setScheduledDate(event.target.value);
    setError("");
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();

    setError("");

    if (!localStorage.getItem("token")) {
      setError("Please log in before booking a gaming session.");
      return;
    }

    if (!selectedGameData) {
      setError("Please select a game.");
      return;
    }

    if (!selectedStationData) {
      setError("Please select a compatible gaming station.");
      return;
    }

    if (!scheduledDate) {
      setError("Please select your preferred booking date and time.");
      return;
    }

    if (new Date(scheduledDate).getTime() < Date.now()) {
      setError("Please select a future date and time.");
      return;
    }

    if (
      durationInMinutes < 30 ||
      durationInMinutes > 360 ||
      durationInMinutes % 30 !== 0
    ) {
      setError("Please select a valid session duration.");
      return;
    }

    if (extraControllers > maxExtraControllers) {
      setError(
        "The selected game or station does not support that many controllers.",
      );
      return;
    }

    setSubmitting(true);

    try {
      const bookingData = {
        station: selectedStation,
        game: selectedGame,
        scheduledDate: new Date(scheduledDate).toISOString(),
        durationInMinutes: Number(durationInMinutes),
        extraControllers: Number(extraControllers),
        accessories: selectedAccessories,
        notes: notes.trim(),
        paymentMode,
      };

      const bookingSummary = {
        game: selectedGameData.name,
        station:
          selectedStationData.name ||
          `Station ${selectedStationData.stationNumber}`,
        scheduledDate: bookingData.scheduledDate,
        durationInMinutes: bookingData.durationInMinutes,
        extraControllers: bookingData.extraControllers,
        accessories: [...bookingData.accessories],
        paymentMode: bookingData.paymentMode,
        totalAmount: estimatedAmount,
      };

      // Online bookings: create a PaymentAttempt and Cashfree order.
      // No Session is created until Cashfree confirms payment.

      if (paymentMode === "Online") {
        const orderResponse = await createCashfreeOrder(bookingData);

        const paymentSessionId = orderResponse.data?.paymentSessionId;
        const orderId = orderResponse.data?.orderId;

        if (!paymentSessionId || !orderId) {
          throw new Error(
            "Unable to initialize Cashfree checkout. Please try again.",
          );
        }

        const onlineBookingSummary = {
          ...bookingSummary,
          paymentMode: "Online",
        };

        sessionStorage.setItem(
          "gamezone-pending-booking",
          JSON.stringify({
            orderId,
            booking: onlineBookingSummary,
          }),
        );

        try {
          await openCashfreeCheckout(paymentSessionId);
        } catch (checkoutError) {
          sessionStorage.removeItem("gamezone-pending-booking");
          throw checkoutError;
        }

        return;
      }

      // At Lounge bookings: preserve the existing Session creation flow.
      const bookingResponse = await apiRequest("/sessions", {
        method: "POST",
        body: JSON.stringify(bookingData),
      });

      const session = bookingResponse.data;

      if (!session?._id) {
        throw new Error("Booking was created but its ID was not returned.");
      }

      setBookingSuccess(bookingSummary);

      setSelectedStation("");
      setScheduledDate("");
      setDurationInMinutes(60);
      setExtraControllers(0);
      setSelectedAccessories([]);
      setNotes("");
    } catch (err) {
      setError(err.message || "Unable to complete your booking.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="booking-page">
        <p className="booking-message">Loading booking information...</p>
      </main>
    );
  }

  return (
    <main className="booking-page">
      <section className="booking-page-header">
        <p className="booking-eyebrow">YOUR NEXT GAMING EXPERIENCE</p>
        <h1>Book Your Session</h1>
        <p>
          Choose your favourite game, select a station, and reserve your gaming
          time.
        </p>
      </section>

      {error && (
        <div className="booking-alert booking-error" role="alert">
          {error}
        </div>
      )}

      {/* {success && (
        <div className="booking-alert booking-success" role="status">
          {success}
          <p>
            Your payment is currently pending. Please pay at the lounge to
            receive your session start OTP.
          </p>
        </div>
      )} */}

      {games.length === 0 ? (
        <div className="booking-message">
          <h2>No games available</h2>
          <p>There are currently no games available for booking.</p>
        </div>
      ) : (
        <form className="booking-form" onSubmit={handleBookingSubmit}>
          <section className="booking-section booking-game-section">
            <div className="booking-section-heading">
              <span>01</span>
              <div>
                <h2>Choose Your Game</h2>
                <p>Select the game you want to play.</p>
              </div>
            </div>

            <div className="booking-game-carousel">
              <button
                type="button"
                className="booking-carousel-arrow booking-carousel-prev"
                onClick={() => changeGameByOffset(-1)}
                disabled={availableGames.length <= 1}
                aria-label="Previous game"
              >
                &#10094;
              </button>

              <div className="booking-game-carousel-track">
                {availableGames.map((game, index) => {
                  let offset = index - selectedGameIndex;

                  if (offset > availableGames.length / 2) {
                    offset -= availableGames.length;
                  } else if (offset < -availableGames.length / 2) {
                    offset += availableGames.length;
                  }

                  if (Math.abs(offset) > 2) return null;

                  const isSelected = game._id === selectedGame;

                  return (
                    <button
                      type="button"
                      key={game._id}
                      className={`booking-game-carousel-card ${
                        isSelected ? "active" : ""
                      }`}
                      style={{ "--card-offset": offset }}
                      onClick={() => handleGameChange(game._id)}
                      aria-pressed={isSelected}
                    >
                      <div className="booking-game-carousel-image">
                        {game.coverImage ? (
                          <img src={game.coverImage} alt={game.name} />
                        ) : (
                          <div className="booking-game-placeholder">
                            GAMEZONE
                          </div>
                        )}
                      </div>

                      <div className="booking-game-carousel-info">
                        <h3>{game.name}</h3>

                        <div className="booking-game-rating">
                          <span>★</span>
                          {Number(game.gameRating || 0).toFixed(1)}/10
                        </div>

                        <div className="booking-game-platforms">
                          {getGamePlatforms(game).map((platform) => (
                            <span key={platform._id || platform}>
                              {platform.name || platform}
                            </span>
                          ))}
                        </div>

                        <p>
                          <strong>{game.localMultiplayer || 1}</strong> Local
                          Players
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="booking-carousel-arrow booking-carousel-next"
                onClick={() => changeGameByOffset(1)}
                disabled={availableGames.length <= 1}
                aria-label="Next game"
              >
                &#10095;
              </button>
            </div>

            <div className="booking-carousel-position">
              {selectedGameIndex >= 0
                ? `${selectedGameIndex + 1} / ${availableGames.length}`
                : "Select a game"}
            </div>
          </section>

          <section className="booking-section booking-station-section">
            <div className="booking-section-heading">
              <span>02</span>
              <div>
                <h2>Select Your Station</h2>
                <p>Choose a station that supports your selected game.</p>
              </div>
            </div>

            {!selectedGame ? (
              <p className="booking-hint">
                Select a game first to see compatible stations.
              </p>
            ) : compatibleStations.length === 0 ? (
              <p className="booking-hint">
                No compatible stations are currently available for this game.
              </p>
            ) : (
              <>
                <div className="booking-station-carousel">
                  <button
                    type="button"
                    className="booking-carousel-arrow booking-station-prev"
                    onClick={() => {
                      const currentIndex = compatibleStations.findIndex(
                        (station) => station._id === selectedStation,
                      );
                      const nextIndex =
                        (Math.max(0, currentIndex) -
                          1 +
                          compatibleStations.length) %
                        compatibleStations.length;
                      handleStationChange({
                        target: { value: compatibleStations[nextIndex]._id },
                      });
                    }}
                    disabled={compatibleStations.length <= 1}
                    aria-label="Previous station"
                  >
                    &#10094;
                  </button>

                  <div className="booking-station-carousel-track">
                    {compatibleStations.map((station, index) => {
                      const selectedIndex = compatibleStations.findIndex(
                        (item) => item._id === selectedStation,
                      );

                      let offset = index - selectedIndex;

                      if (offset > compatibleStations.length / 2) {
                        offset -= compatibleStations.length;
                      } else if (offset < -compatibleStations.length / 2) {
                        offset += compatibleStations.length;
                      }

                      if (Math.abs(offset) > 1) return null;

                      const isSelected = selectedStation === station._id;

                      return (
                        <button
                          type="button"
                          key={station._id}
                          className={`booking-station-carousel-card ${
                            isSelected ? "active" : ""
                          } position-${offset}`}
                          style={{ "--station-offset": offset }}
                          onClick={() =>
                            handleStationChange({
                              target: { value: station._id },
                            })
                          }
                          aria-pressed={isSelected}
                        >
                          <div className="booking-station-image">
                            {station.image ? (
                              <img
                                src={station.image}
                                alt={
                                  station.name ||
                                  `Station ${station.stationNumber}`
                                }
                              />
                            ) : (
                              <div className="booking-station-placeholder">
                                GAMEZONE
                              </div>
                            )}
                          </div>

                          <div className="booking-station-info">
                            <h3>
                              {station.name ||
                                `Station ${station.stationNumber}`}
                            </h3>

                            <p>
                              {station.platform?.name || "N/A"} ·{" "}
                              {station.controllerCount} Controllers
                            </p>

                            <div className="booking-station-prices">
                              <span>₹{station.hourlyRate}/hour</span>
                              <span>₹{station.halfHourlyRate}/30 min</span>
                            </div>

                            <p className="booking-station-accessories">
                              {Array.isArray(station.accessories) &&
                              station.accessories.length > 0
                                ? station.accessories
                                    .map((accessory) => accessory.name)
                                    .join(", ")
                                : "No rental accessories available"}
                            </p>
                          </div>

                          <span className="booking-station-check">
                            {isSelected ? "Selected" : "Select"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="booking-carousel-arrow booking-station-next"
                    onClick={() => {
                      const currentIndex = compatibleStations.findIndex(
                        (station) => station._id === selectedStation,
                      );
                      const nextIndex =
                        (Math.max(0, currentIndex) + 1) %
                        compatibleStations.length;
                      handleStationChange({
                        target: { value: compatibleStations[nextIndex]._id },
                      });
                    }}
                    disabled={compatibleStations.length <= 1}
                    aria-label="Next station"
                  >
                    &#10095;
                  </button>
                </div>

                <div className="booking-carousel-position">
                  {Math.max(
                    0,
                    compatibleStations.findIndex(
                      (station) => station._id === selectedStation,
                    ) + 1,
                  )}{" "}
                  / {compatibleStations.length}
                </div>
              </>
            )}
          </section>

          <section className="booking-section">
            <div className="booking-section-heading">
              <span>03</span>
              <div>
                <h2>Choose Date and Duration</h2>
                <p>Schedule your preferred gaming session.</p>
              </div>
            </div>

            <div className="booking-fields-grid">
              <label className="booking-field">
                <span>Booking Date & Time</span>
                <input
                  type="datetime-local"
                  value={scheduledDate}
                  min={minimumDateTime}
                  onChange={handleDateChange}
                  required
                />
              </label>

              <label className="booking-field">
                <span>Session Duration</span>
                <select
                  value={durationInMinutes}
                  onChange={(event) =>
                    setDurationInMinutes(Number(event.target.value))
                  }
                >
                  {Array.from({ length: 12 }, (_, index) => {
                    const minutes = (index + 1) * 30;
                    const hours = Math.floor(minutes / 60);
                    const remainingMinutes = minutes % 60;

                    const label =
                      hours > 0
                        ? `${hours} hour${hours > 1 ? "s" : ""}${
                            remainingMinutes > 0 ? ` 30 minutes` : ""
                          }`
                        : "30 minutes";

                    return (
                      <option key={minutes} value={minutes}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>
          </section>

          <section className="booking-section">
            <div className="booking-section-heading">
              <span>04</span>
              <div>
                <h2>Extra Controllers and Accessories</h2>
                <p>Customize your gaming setup.</p>
              </div>
            </div>
            <div className="booking-equipment-layout">
              <div className="booking-controller-selector">
                <div className="booking-controller-image">
                  <img
                    src={
                      selectedStationData?.platform?.name
                        ?.toLowerCase()
                        .includes("ps4")
                        ? "https://res.cloudinary.com/k0vabrv3/image/upload/v1795890385/PS4_controller.png"
                        : selectedStationData?.platform?.name
                              ?.toLowerCase()
                              .includes("xbox")
                          ? "https://res.cloudinary.com/k0vabrv3/image/upload/v1796047998/XBOX_controller.png"
                          : "https://res.cloudinary.com/k0vabrv3/image/upload/v1795890231/PS5_dual_sense_controller.png"
                    }
                    alt={`${selectedStationData?.platform?.name || "Gaming"} controller`}
                  />
                </div>

                <div className="booking-controller-details">
                  {/* <h3>Additional Controllers</h3>
                  <p>Add extra controllers for multiplayer gaming.</p> */}

                  <div className="booking-controller-counter">
                    <button
                      type="button"
                      onClick={() =>
                        setExtraControllers((current) =>
                          Math.max(0, current - 1),
                        )
                      }
                      disabled={!selectedStationData || extraControllers === 0}
                      aria-label="Remove controller"
                    >
                      −
                    </button>

                    <strong>{extraControllers}</strong>

                    <button
                      type="button"
                      onClick={() =>
                        setExtraControllers((current) =>
                          Math.min(maxExtraControllers, current + 1),
                        )
                      }
                      disabled={
                        !selectedStationData ||
                        extraControllers >= maxExtraControllers
                      }
                      aria-label="Add controller"
                    >
                      +
                    </button>
                  </div>

                  <small>
                    Maximum additional controllers: {maxExtraControllers}
                  </small>
                </div>
              </div>

              {selectedStationData && (
                <div className="booking-accessories">
                  <div className="booking-accessories-heading">
                    {/* <h3>Rental Accessories</h3>
                  <p>
                    Select additional accessories for your gaming session.
                    Charges depend on your session duration.
                  </p> */}
                  </div>

                  {!Array.isArray(selectedStationData.accessories) ||
                  selectedStationData.accessories.length === 0 ? (
                    <p className="booking-hint">
                      No rental accessories are available at this station.
                    </p>
                  ) : (
                    <div className="booking-accessories-list">
                      {selectedStationData.accessories.map((accessory) => {
                        const isSelected = selectedAccessories.includes(
                          accessory.name,
                        );

                        const accessoryImage =
                          accessory.name === "VR Headset"
                            ? "https://res.cloudinary.com/k0vabrv3/image/upload/v1796048310/PS_VR2_no_bg.png"
                            : accessory.name === "Racing Wheel"
                              ? "https://res.cloudinary.com/k0vabrv3/image/upload/v1796048576/LogiTech_G29-removebg-preview.png"
                              : "";

                        return (
                          <label
                            key={accessory.name}
                            className={`booking-accessory-card ${
                              isSelected ? "selected" : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(event) =>
                                handleAccessoryToggle(
                                  accessory.name,
                                  event.target.checked,
                                )
                              }
                            />

                            <div className="booking-accessory-image">
                              {accessoryImage && (
                                <img
                                  src={accessoryImage}
                                  alt={accessory.name}
                                />
                              )}
                            </div>

                            <div className="booking-accessory-info">
                              <strong>{accessory.name}</strong>

                              <span>
                                ₹{accessory.hourlyRate}/hour · ₹
                                {accessory.halfHourlyRate}/30 min
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            <label className="booking-field">
              <span>Booking Notes (Optional)</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Any special instructions for your booking..."
                maxLength={100}
                rows={4}
              />
            </label>
          </section>

          <section className="booking-summary">
            <div className="booking-summary-details">
              <p className="booking-summary-eyebrow">BOOKING SUMMARY</p>
              <h2>Price Breakdown</h2>

              {!selectedStationData ? (
                <p>Select a station to calculate your price.</p>
              ) : (
                <div className="booking-price-breakdown">
                  <div className="booking-price-row">
                    <span>Gaming Session</span>
                    <strong>₹{priceBreakdown.gamingAmount.toFixed(2)}</strong>
                  </div>

                  {extraControllers > 0 && (
                    <div className="booking-price-row">
                      <span>Extra Controllers ({extraControllers})</span>
                      <strong>
                        ₹{priceBreakdown.controllerAmount.toFixed(2)}
                      </strong>
                    </div>
                  )}

                  {priceBreakdown.accessoryItems.map((item) => (
                    <div className="booking-price-row" key={item.name}>
                      <span>{item.name}</span>
                      <strong>₹{item.amount.toFixed(2)}</strong>
                    </div>
                  ))}

                  <div className="booking-price-divider" />

                  <div className="booking-price-row booking-price-total">
                    <span>Estimated Total</span>
                    <strong>₹{estimatedAmount.toFixed(2)}</strong>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="booking-section booking-payment-section">
            <div className="booking-section-heading">
              <span>05</span>
              <div>
                <h2>Choose Payment Mode</h2>
                <p>Select how you would prefer to pay for your booking.</p>
              </div>
            </div>

            <div className="booking-payment-options">
              <label
                className={`booking-payment-option ${
                  paymentMode === "Online" ? "selected" : ""
                }`}
              >
                <input
                  type="radio"
                  name="paymentMode"
                  value="Online"
                  checked={paymentMode === "Online"}
                  onChange={(event) => setPaymentMode(event.target.value)}
                />

                <div className="booking-payment-option-info">
                  <strong>Pay Online</strong>
                  <span>Choose online payment for your booking.</span>
                  <small>
                    Complete your payment securely through Cashfree.
                  </small>
                </div>
              </label>

              <label
                className={`booking-payment-option ${
                  paymentMode === "At Lounge" ? "selected" : ""
                }`}
              >
                <input
                  type="radio"
                  name="paymentMode"
                  value="At Lounge"
                  checked={paymentMode === "At Lounge"}
                  onChange={(event) => setPaymentMode(event.target.value)}
                />

                <div className="booking-payment-option-info">
                  <strong>Pay at Lounge</strong>
                  <span>Pay when you arrive at the gaming lounge.</span>
                  <small>Payment will be collected by the admin.</small>
                </div>
              </label>
            </div>

            {/* <div className="booking-payment-notice">
              <strong>
                {paymentMode === "Online"
                  ? "Online payment selected."
                  : "Payment will be collected at the lounge."}
              </strong>

              <p>
                {paymentMode === "Online"
                  ? "You will be redirected to Cashfree to complete your payment."
                  : "The admin will confirm your payment and generate your session start OTP."}
              </p>
            </div> */}
          </section>

          <button
            ref={bookingSubmitButtonRef}
            type="submit"
            className="booking-submit-button"
            disabled={
              submitting ||
              !selectedGame ||
              !selectedStation ||
              !scheduledDate ||
              !selectedStationData
            }
          >
            {submitting
              ? "Processing..."
              : paymentMode === "Online"
                ? "Confirm Booking & Pay"
                : "Confirm Booking"}
          </button>
        </form>
      )}
      {bookingSuccess && <BookingSuccessModal booking={bookingSuccess} />}
    </main>
  );
}

export default BookingPage;
