import "./SessionStatus.css";
function SessionStatus({
  user,
  sessionsLoading,
  sessionsError,
  activeSession,
  onRetry,
}) {
  if (!user) return null;

  const games = activeSession?.games;
  const gameName = Array.isArray(games)
    ? games.map((game) => game.name).filter(Boolean).join(", ")
    : games?.name;

  return (
    <section
      className="session-status-section"
      aria-live="polite"
    >
      <div className="session-status-content">
        <p className="eyebrow">YOUR GAMING SESSION</p>

        {sessionsLoading ? (
          <p>Loading your gaming sessions...</p>
        ) : sessionsError ? (
          <>
            <p>{sessionsError}</p>
            <button type="button" onClick={onRetry}>
              Retry
            </button>
          </>
        ) : activeSession ? (
          <>
            <h2>Gaming session active</h2>
            <p>
              Station:{" "}
              {activeSession.station?.stationNumber ?? "Assigned"}
            </p>
            <p>
              Station name:{" "}
              {activeSession.station?.name ?? "Assigned"}
            </p>
            <p>Game: {gameName || "Your selected game"}</p>
            <p>
              Duration: {activeSession.durationInMinutes} minutes
            </p>
            <p>You can proceed to the food-order checkout.</p>
          </>
        ) : (
          <>
            <h2>No active gaming session</h2>
            <p>
              Food ordering will be available once your gaming
              session has been approved and started by the admin.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export default SessionStatus;
