import "./FeaturedGames.css";
function FeaturedGames() {
  return (
    <section className="featured-games-section">
      <div className="featured-games-image">
        <img
          src="https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&q=90"
          alt="Immersive gaming experience"
          loading="lazy"
        />

        <div className="featured-games-overlay" />

        <div className="featured-games-content">
          <span className="eyebrow">
            FIND YOUR NEXT CHALLENGE
          </span>

          <h2>
            WHAT'S YOUR
            <br />
            <span>NEXT GAME?</span>
          </h2>

          <p>
            From competitive matches to unforgettable
            adventures, find a game that makes every
            session worth playing.
          </p>

          <a href="/games" className="primary-button">
            Explore All Games <span>↗</span>
          </a>
        </div>

        <div className="featured-games-label">
          <span>GAMEZONE</span>
          <strong>CHOOSE YOUR GAME. OWN THE MOMENT.</strong>
        </div>
      </div>
    </section>
  );
}

export default FeaturedGames;
