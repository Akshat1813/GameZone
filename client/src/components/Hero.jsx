import "./Hero.css";
const heroImage =
  "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1600&q=90";

function Hero() {
  return (
    <section className="hero">
      <div className="hero-content">
        <span className="eyebrow">
          <span className="status-dot" />
          WELCOME TO GAMEZONE
        </span>

        <h1>
          YOUR GAME.
          <br />
          <span>YOUR ARENA.</span>
        </h1>

        <p>
          Experience next-level console gaming. Challenge your
          friends, dominate your favourite games and make
          every gaming session count.
        </p>

        <div className="hero-actions">
          <a href="/book" className="primary-button">
            Book Your Station <span>↗</span>
          </a>

          <a href="/games" className="secondary-button">
            Explore Games <span>↗</span>
          </a>
        </div>

        <div className="hero-meta">
          <span>🎮 PS5 GAMING</span>
          <span>⚡ PS4 GAMING</span>
          <span>👥 MULTIPLAYER EXPERIENCE</span>
        </div>
      </div>

      <div className="hero-art" aria-label="Gaming setup">
        <img
          src={heroImage}
          alt="Premium gaming setup with monitors and RGB lighting"
        />

        <div className="hero-sticker">
          <span>GAMEZONE</span>
          <strong>
            PLAY
            <br />
            WITHOUT
            <br />
            LIMITS.
          </strong>
          <span>YOUR NEXT SESSION STARTS HERE</span>
        </div>
      </div>
    </section>
  );
}

export default Hero;
