import { useEffect, useState } from "react";
// import { Link } from "react-router-dom";
import { apiRequest } from "../api/api.js";
import { useNavigate } from "react-router-dom";
import "./StationsPage.css";

function StationsPage() {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [error, setError] = useState("");

  async function loadStations() {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest("/stations");

      if (!Array.isArray(response)) {
        throw new Error("Unexpected response while loading stations.");
      }

      setStations(response);
    } catch (err) {
      setError(err.message || "Unable to load gaming stations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function fetchStations() {
      try {
        const response = await apiRequest("/stations");

        if (!Array.isArray(response)) {
          throw new Error("Unexpected response while loading stations.");
        }

        if (!ignore) {
          setStations(response);
          setError("");
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Unable to load gaming stations.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchStations();

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <main className="stations-page">
      <section className="stations-page-header">
        <p className="stations-eyebrow">YOUR GAMING DESTINATION</p>
        <h1>Explore Our Stations</h1>
        <p>
          Discover our gaming setups, explore their features, and choose your
          preferred station for your next gaming session.
        </p>
      </section>

      {loading ? (
        <p className="stations-message" role="status">
          Loading gaming stations...
        </p>
      ) : error ? (
        <div className="stations-message stations-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={loadStations}>
            Try again
          </button>
        </div>
      ) : stations.length === 0 ? (
        <div className="stations-message">
          <h2>No stations available</h2>
          <p>There are currently no gaming stations to display.</p>
        </div>
      ) : (
        <section className="stations-grid" aria-label="Gaming stations">
          {stations.map((station) => (
            <article className="station-card" key={station._id}>
              <div className="station-card-image">
                {station.image ? (
                  <img
                    src={station.image}
                    alt={station.name || `Station ${station.stationNumber}`}
                    loading="lazy"
                  />
                ) : (
                  <div className="station-image-placeholder">
                    <span>GAMEZONE</span>
                    <strong>
                      {station.name || `Station ${station.stationNumber}`}
                    </strong>
                  </div>
                )}

                <div className="station-platform-badges">
                  <span className="station-platform-badge">
                    {station.platform?.name || "N/A"}
                  </span>
                </div>
              </div>

              <div className="station-card-content">
                <div className="station-card-title-row">
                  <h2>{station.name || `Station ${station.stationNumber}`}</h2>
                </div>

                <div className="station-details">
                  <p>
                    <span>Platform</span>
                    <strong>{station.platform?.name || "N/A"}</strong>
                  </p>

                  <p>
                    <span>TV Size</span>
                    <strong>{station.tvSize} inches</strong>
                  </p>

                  <p>
                    <span>Controllers</span>
                    <strong>{station.controllerCount}</strong>
                  </p>

                  <p>
                    <span>Accessories</span>
                    <strong>
                      {Array.isArray(station.accessories) &&
                      station.accessories.length > 0
                        ? station.accessories
                            .map((accessory) => accessory.name)
                            .join(", ")
                        : "No accessories available"}
                    </strong>
                  </p>

                  <p>
                    <span>Station Status</span>
                    <strong>{station.status || "Unavailable"}</strong>
                  </p>

                  <p>
                    <span>Hourly Rate</span>
                    <strong>₹{station.hourlyRate}/hour</strong>
                  </p>

                  <p>
                    <span>Half-hourly Rate</span>
                    <strong>₹{station.halfHourlyRate}/30 min</strong>
                  </p>
                </div>

                <button
                  type="button"
                  className="station-book-button"
                  onClick={() => {
                    navigate(
                      `/games?search=${encodeURIComponent(
                        station.name || `Station ${station.stationNumber}`,
                      )}`,
                    );
                    window.scrollTo({ top: 0 });
                  }}
                >
                  Explore Games
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

export default StationsPage;
