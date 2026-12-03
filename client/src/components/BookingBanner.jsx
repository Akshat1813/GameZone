import "./BookingBanner.css";
function BookingBanner() {
  return (
    <section className="booking-banner-section">
      <div className="booking-banner-content">
        <span className="eyebrow">
          YOUR NEXT SESSION STARTS HERE
        </span>

        <h2>
          DON'T JUST
          <br />
          <span>WATCH THE GAME.</span>
          <br />
          PLAY IT.
        </h2>

        <p>
          Grab your friends, choose your favourite console
          and reserve your gaming station at GameZone.
        </p>

        <a href="/book" className="primary-button">
          Book Your Station <span>↗</span>
        </a>
      </div>

      <div className="booking-banner-visual">
        <img
          src="https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=1000&q=85"
          alt="Gaming station with console and display"
          loading="lazy"
        />

        <div className="booking-banner-tag">
          <span>GAMEZONE</span>
          <strong>READY PLAYER ONE?</strong>
        </div>
      </div>
    </section>
  );
}

export default BookingBanner;
