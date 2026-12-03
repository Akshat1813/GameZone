
import "./MyAccountPage.css";
import GamingHistory from "../components/BookingHistory.jsx";

function MyBookingsPage({
  user,
  sessions,
  sessionsLoading,
  sessionsError,
  onRetrySessions,
}) {
  if (!user) {
    return (
      <main className="my-account-page">
        <section className="account-login-message">
          <h1>My Bookings</h1>
          <p>Please log in to view your gaming bookings.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="my-account-page">
      <section className="account-page-hero">
        <div>
          <p className="account-eyebrow">GAMEZONE MEMBER AREA</p>
          <h1>MY BOOKINGS</h1>
          <p>
            View and manage your gaming reservations and session history.
          </p>
        </div>
      </section>

      <div className="account-page-content">
        <GamingHistory
          sessions={sessions}
          loading={sessionsLoading}
          error={sessionsError}
          onRetry={onRetrySessions}
          onRefresh={onRetrySessions}
        />
      </div>
    </main>
  );
}

export default MyBookingsPage;
