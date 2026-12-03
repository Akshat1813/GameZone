
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/api.js";
import { GoMute, GoUnmute } from "react-icons/go";
import "./GameDetailsPage.css";

function getPlatformNames(platforms = []) {
  return platforms.map((platform) =>
    typeof platform === "object" && platform !== null
      ? platform.name || "Unknown Platform"
      : "Unknown Platform",
  );
}

// The key in GameDetailsPage ensures this component remounts
// whenever the user opens a different game.
function GameDetailsPage() {
  const { id } = useParams();

  return <GameDetailsContent key={id} id={id} />;
}

function GameDetailsContent({ id }) {
  const navigate = useNavigate();
  const videoRef = useRef(null);

  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [isMuted, setIsMuted] = useState(true);
  const [videoEnded, setVideoEnded] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const [activeScreenshot, setActiveScreenshot] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);

  // Load game details.
  useEffect(() => {
    let cancelled = false;

    const fetchGame = async () => {
      try {
        const response = await apiRequest(`/games/${id}`);

        if (!response || !response._id) {
          throw new Error("Game details could not be found.");
        }

        if (!cancelled) {
          setGame(response);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load game details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchGame();

    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  const handleRetry = () => {
    setGame(null);
    setError("");
    setLoading(true);
    setRetryKey((previous) => previous + 1);
  };

  const screenshots = game?.gameScreenshots || [];
  const videoUrl = game?.gameClips?.[0] || "";
  const platforms = getPlatformNames(game?.platforms || []);

  // Automatically advance screenshots every 3 seconds.
  useEffect(() => {
    if (screenshots.length <= 1 || galleryPaused) return;

    const interval = setInterval(() => {
      setActiveScreenshot((previous) => (previous + 1) % screenshots.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [screenshots.length, galleryPaused]);

  // Attempt muted autoplay once when the gameplay video becomes available.
  useEffect(() => {
    const video = videoRef.current;

    if (!video || !videoUrl) return;

    video.muted = true;

    const playVideo = async () => {
      try {
        await video.play();
      } catch {
        setAutoplayBlocked(true);
      }
    };

    playVideo();
  }, [videoUrl]);

  const handleVideoReplay = async () => {
    const video = videoRef.current;

    if (!video) return;

    try {
      video.currentTime = 0;
      setVideoEnded(false);
      setAutoplayBlocked(false);
      await video.play();
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const handleVideoPlay = async () => {
    const video = videoRef.current;

    if (!video) return;

    try {
      await video.play();
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const handleMuteToggle = () => {
    const video = videoRef.current;

    if (!video) return;

    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const showPreviousScreenshot = () => {
    setGalleryPaused(true);
    setActiveScreenshot((previous) =>
      previous === 0 ? screenshots.length - 1 : previous - 1,
    );
  };

  const showNextScreenshot = () => {
    setGalleryPaused(true);
    setActiveScreenshot((previous) => (previous + 1) % screenshots.length);
  };

  if (loading) {
    return (
      <main className="game-details-page">
        <div className="game-details-message">
          <span className="game-details-loader" />
          <p>Loading game details...</p>
        </div>
      </main>
    );
  }

  if (error || !game) {
    return (
      <main className="game-details-page">
        <div className="game-details-message game-details-error">
          <h2>Unable to Load Game</h2>
          <p>{error || "The requested game could not be found."}</p>

          <div className="game-details-error-actions">
            <button type="button" onClick={handleRetry}>
              Try Again
            </button>

            <button
              type="button"
              className="secondary"
              onClick={() => navigate("/games")}
            >
              Explore Other Games
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="game-details-page">
      {/* GAME OVERVIEW */}

      <section className="game-details-hero">
        <div className="game-details-cover">
          {game.coverImage ? (
            <img src={game.coverImage} alt={`${game.name} cover`} />
          ) : (
            <div className="game-details-cover-placeholder">
              <span>GAMEZONE</span>
              <strong>{game.name}</strong>
            </div>
          )}
        </div>

        <div className="game-details-overview">
          <p className="game-details-eyebrow">GAMEZONE GAME LIBRARY</p>

          <h1>{game.name}</h1>

          {Array.isArray(game.genre) && game.genre.length > 0 && (
            <div className="game-details-genres">
              {game.genre.map((genre) => (
                <span key={genre}>{genre}</span>
              ))}
            </div>
          )}

          <div className="game-details-rating">
            <span className="game-details-star">★</span>
            <strong>{Number(game.gameRating ?? 0).toFixed(1)}</strong>
            <span>/ 10</span>
          </div>

          <div className="game-details-meta">
            <div className="game-details-meta-item">
              <span>Platforms</span>
              <div className="game-details-platforms">
                {platforms.length > 0 ? (
                  platforms.map((platform, index) => (
                    <span key={`${platform}-${index}`}>{platform}</span>
                  ))
                ) : (
                  <strong>Not specified</strong>
                )}
              </div>
            </div>

            <div className="game-details-meta-item">
              <span>Maximum Players</span>
              <strong>{game.localMultiplayer ?? 1} Players</strong>
            </div>

            <div className="game-details-meta-item">
              <span>Supported Accessories</span>
              <strong>
                {game.supportedAccessories?.length > 0
                  ? game.supportedAccessories.join(", ")
                  : "Standard setup"}
              </strong>
            </div>

            <div className="game-details-meta-item">
              <span>Availability</span>
              <strong
                className={
                  game.available
                    ? "game-details-available"
                    : "game-details-unavailable"
                }
              >
                <span className="game-details-status-dot" />
                {game.available ? "Available" : "Currently Unavailable"}
              </strong>
            </div>
          </div>

          <div className="game-details-hero-actions">
            <button
              type="button"
              className="game-details-book-button"
              disabled={!game.available}
              onClick={() =>
                navigate(`/book?game=${encodeURIComponent(game._id)}`)
              }
            >
              {game.available ? "Book Session" : "Currently Unavailable"}
            </button>

            <button
              type="button"
              className="game-details-explore-button"
              onClick={() => navigate("/games")}
            >
              Explore Other Games
            </button>
          </div>
        </div>
      </section>

      {/* DESCRIPTION AND GAMEPLAY VIDEO */}

      <section className="game-details-content-section">
        <div className="game-details-description">
          <p className="game-details-section-eyebrow">GET TO KNOW THE GAME</p>
          <h2>About This Game</h2>

          <p className="game-details-description-text">
            {game.description || "No description is available for this game."}
          </p>
        </div>

        <div className="game-details-video-section">
          <div className="game-details-section-heading">
            <p className="game-details-section-eyebrow">SEE IT IN ACTION</p>
            <h2>Gameplay</h2>
          </div>

          {videoUrl ? (
            <div className="game-details-video-wrapper">
              <video
                ref={videoRef}
                src={videoUrl}
                muted
                playsInline
                preload="metadata"
                onEnded={() => setVideoEnded(true)}
                onPlay={() => {
                  setVideoEnded(false);
                  setAutoplayBlocked(false);
                }}
              />

              <div className="game-details-video-controls">
                <button
                  type="button"
                  className="game-details-mute-button"
                  onClick={handleMuteToggle}
                  aria-label={isMuted ? "Unmute video" : "Mute video"}
                >
                  {isMuted ? <GoMute /> : <GoUnmute />}
                </button>
              </div>

              {(videoEnded || autoplayBlocked) && (
                <div className="game-details-video-overlay">
                  <button
                    type="button"
                    onClick={videoEnded ? handleVideoReplay : handleVideoPlay}
                  >
                    <span>▶</span>
                    {videoEnded ? "Play Again" : "Play Video"}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="game-details-video-placeholder">
              <span>GAMEZONE</span>
              <p>Gameplay video coming soon</p>
            </div>
          )}
        </div>
      </section>

      {/* SCREENSHOT GALLERY */}

      {screenshots.length > 0 && (
        <section
          className="game-details-gallery-section"
          onMouseEnter={() => setGalleryPaused(true)}
          onMouseLeave={() => setGalleryPaused(false)}
          onFocus={() => setGalleryPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setGalleryPaused(false);
            }
          }}
        >
          <div className="game-details-gallery-heading">
            <div>
              <p className="game-details-section-eyebrow">A CLOSER LOOK</p>
              <h2>Game Screenshots</h2>
            </div>

            <span>
              {String(activeScreenshot + 1).padStart(2, "0")} /{" "}
              {String(screenshots.length).padStart(2, "0")}
            </span>
          </div>

          <div className="game-details-gallery">
            <img
              key={screenshots[activeScreenshot]}
              src={screenshots[activeScreenshot]}
              alt={`${game.name} screenshot ${activeScreenshot + 1}`}
            />

            {screenshots.length > 1 && (
              <>
                <button
                  type="button"
                  className="game-details-gallery-arrow previous"
                  onClick={showPreviousScreenshot}
                  aria-label="Previous screenshot"
                >
                  ‹
                </button>

                <button
                  type="button"
                  className="game-details-gallery-arrow next"
                  onClick={showNextScreenshot}
                  aria-label="Next screenshot"
                >
                  ›
                </button>
              </>
            )}
          </div>

          {screenshots.length > 1 && (
            <div className="game-details-gallery-dots">
              {screenshots.map((screenshot, index) => (
                <button
                  type="button"
                  key={`${screenshot}-${index}`}
                  className={index === activeScreenshot ? "active" : ""}
                  onClick={() => {
                    setGalleryPaused(true);
                    setActiveScreenshot(index);
                  }}
                  aria-label={`Show screenshot ${index + 1}`}
                  aria-current={index === activeScreenshot ? "true" : undefined}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* FINAL BOOKING ACTION */}

      <section className="game-details-booking-section">
        <div>
          <p className="game-details-section-eyebrow">
            YOUR NEXT GAME STARTS HERE
          </p>
          <h2>Ready to Play {game.name}?</h2>
          <p>
            Pick your session, choose your station, and get ready for the
            GameZone experience.
          </p>
        </div>

        <div className="game-details-bottom-actions">
          <button
            type="button"
            className="game-details-book-button"
            disabled={!game.available}
            onClick={() =>
              navigate(`/book?game=${encodeURIComponent(game._id)}`)
            }
          >
            {game.available ? "Book Session" : "Currently Unavailable"}
          </button>

          <button
            type="button"
            className="game-details-explore-button"
            onClick={() => navigate("/games")}
          >
            Explore Other Games
          </button>
        </div>
      </section>
    </main>
  );
}

export default GameDetailsPage;
