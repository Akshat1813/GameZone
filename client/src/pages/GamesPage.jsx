import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/api.js";
import "./GamesPage.css";

function getGamePlatforms(game) {
  return game.platforms || [];
}

function getStationGameIds(station) {
  return (station.games || []).map((game) =>
    String(typeof game === "object" ? game._id : game),
  );
}

function isGameSupportedByStation(game, station) {
  const assignedGameIds = getStationGameIds(station);
  const isAssigned = assignedGameIds.includes(String(game._id));

  const isPlatformCompatible = getGamePlatforms(game).some(
    (gamePlatform) =>
      String(gamePlatform?._id || gamePlatform) ===
      String(station.platform?._id || station.platform),
  );

  return isAssigned && isPlatformCompatible;
}

function GamesPage() {
  const [games, setGames] = useState([]);
  const [stations, setStations] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();

  const stationId = searchParams.get("stationId") || "";

  const [search, setSearch] = useState(searchParams.get("search") || "");

  const [platform, setPlatform] = useState("All");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [gamesResponse, stationsResponse, platformsResponse] =
        await Promise.all([
          apiRequest("/games"),
          apiRequest("/stations"),
          apiRequest("/platforms"),
        ]);

      if (!Array.isArray(gamesResponse)) {
        throw new Error("Unexpected response while loading games.");
      }

      if (!Array.isArray(stationsResponse)) {
        throw new Error("Unexpected response while loading stations.");
      }

      if (!Array.isArray(platformsResponse)) {
        throw new Error("Unexpected response while loading platforms.");
      }

      setGames(gamesResponse);
      setStations(stationsResponse);
      setPlatforms(platformsResponse);
    } catch (err) {
      setError(err.message || "Unable to load games.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function fetchData() {
      try {
        const [gamesResponse, stationsResponse, platformsResponse] =
          await Promise.all([
            apiRequest("/games"),
            apiRequest("/stations"),
            apiRequest("/platforms"),
          ]);

        if (!Array.isArray(gamesResponse)) {
          throw new Error("Unexpected response while loading games.");
        }

        if (!Array.isArray(stationsResponse)) {
          throw new Error("Unexpected response while loading stations.");
        }

        if (!Array.isArray(platformsResponse)) {
          throw new Error("Unexpected response while loading platforms.");
        }

        if (!ignore) {
          setGames(gamesResponse);
          setStations(stationsResponse);
          setPlatforms(platformsResponse);
          setError("");
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Unable to load games.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      ignore = true;
    };
  }, []);

  const filteredGames = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    const selectedStation = stations.find(
      (station) => String(station._id) === stationId,
    );

    return games.filter((game) => {
      const supportedStations = stations.filter((station) =>
        isGameSupportedByStation(game, station),
      );

      const matchesSearch =
        (game.name || "").toLowerCase().includes(searchTerm) ||
        (game.description || "").toLowerCase().includes(searchTerm) ||
        (Array.isArray(game.genre) &&
          game.genre.some((genre) =>
            genre.toLowerCase().includes(searchTerm),
          )) ||
        supportedStations.some((station) =>
          (station.name || "").toLowerCase().includes(searchTerm),
        );

      const matchesPlatform =
        platform === "All" ||
        getGamePlatforms(game).some(
          (gamePlatform) =>
            String(gamePlatform?._id || gamePlatform) === String(platform),
        );

      const matchesStation =
        !stationId ||
        (selectedStation && isGameSupportedByStation(game, selectedStation));

      return matchesSearch && matchesPlatform && matchesStation;
    });
  }, [games, stations, search, platform, stationId]);

  function clearFilters() {
    setSearch("");
    setPlatform("All");
    setSearchParams({});
  }

  return (
    <main className="games-page">
      <section className="games-page-header">
        <p className="games-eyebrow">FIND YOUR NEXT CHALLENGE</p>
        <h1>Explore Our Games</h1>
        <p>
          Discover your favourites, choose your platform, and get ready to play
          at GameZone.
        </p>
      </section>

      <section className="games-controls" aria-label="Game filters">
        <label className="games-search">
          <span>Search games</span>
          <input
            type="search"
            placeholder="Search by name, description, genre, or station..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <label className="games-platform-filter">
          <span>Platform</span>
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
          >
            <option value="All">All platforms</option>

            {platforms.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {loading ? (
        <p className="games-message" role="status">
          Loading games...
        </p>
      ) : error ? (
        <div className="games-message games-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={loadData}>
            Try again
          </button>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="games-message">
          <h2>No games found</h2>
          <p>
            {games.length === 0
              ? "There are no games to display yet."
              : stationId
                ? "This station has no matching games. Try changing your search or platform filter."
                : "Try changing your search or platform filter."}
          </p>

          {(search || platform !== "All" || stationId) && (
            <button type="button" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <section className="games-grid" aria-label="Available games">
          {filteredGames.map((game) => {
            const supportedStations = stations.filter((station) =>
              isGameSupportedByStation(game, station),
            );

            return (
              <article className="game-card" key={game._id}>
                <div className="game-card-image">
                  {game.coverImage ? (
                    <img
                      src={game.coverImage}
                      alt={`${game.name} cover`}
                      loading="lazy"
                    />
                  ) : (
                    <div className="game-image-placeholder">
                      <span>GAMEZONE</span>
                      <strong>{game.name}</strong>
                    </div>
                  )}

                  <div className="game-platform-badges">
                    {getGamePlatforms(game).map((supportedPlatform) => (
                      <span
                        className="game-platform-badge"
                        key={supportedPlatform._id}
                      >
                        {supportedPlatform.name}
                      </span>
                    ))}
                  </div>

                  {!game.available && (
                    <span className="game-unavailable-badge">
                      Currently unavailable
                    </span>
                  )}
                </div>

                <div className="game-card-content">
                  <div className="game-card-title-row">
                    <h2>{game.name}</h2>
                    <span className="game-rating">
                      ★ {Number(game.gameRating || 0).toFixed(1)}
                    </span>
                  </div>

                  <p className="game-description">{game.description}</p>

                  {Array.isArray(game.genre) && game.genre.length > 0 && (
                    <div className="game-genres">
                      {game.genre.map((genre) => (
                        <span key={genre}>{genre}</span>
                      ))}
                    </div>
                  )}

                  <div className="game-details">
                    <p>
                      <span>Local multiplayer</span>
                      <strong>
                        {game.localMultiplayer || 1}{" "}
                        {game.localMultiplayer === 1 ? "player" : "players"}
                      </strong>
                    </p>

                    <p>
                      <span>Accessories</span>
                      <strong>
                        {Array.isArray(game.supportedAccessories) &&
                        game.supportedAccessories.length > 0
                          ? game.supportedAccessories.join(", ")
                          : "Standard setup"}
                      </strong>
                    </p>

                    <p>
                      <span>Supported stations</span>
                      <strong>
                        {supportedStations.length > 0
                          ? supportedStations
                              .map(
                                (station) =>
                                  station.name ||
                                  `Station ${station.stationNumber}`,
                              )
                              .join(", ")
                          : "No compatible stations"}
                      </strong>
                    </p>
                  </div>
                  <Link
                    to={`/game/${game._id}`}
                    className="game-view-details-button"
                    onClick={() => window.scrollTo({"top":0, "behavior": "smooth"})}
                  >
                    View Game Details
                  </Link>

                  <button
                    type="button"
                    className="game-book-button"
                    disabled={!game.available}
                    onClick={() => {
                      window.location.href = `/book?game=${encodeURIComponent(
                        game._id,
                      )}`;
                    }}
                  >
                    {game.available ? "Book a Session" : "Unavailable"}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}

export default GamesPage;
