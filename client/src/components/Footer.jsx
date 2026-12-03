import "./Footer.css";
function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <a className="brand" href="/" aria-label="GameZone home">
          <span className="brand-icon">G</span>
          <span>
            <strong>GAMEZONE</strong>
            <small>YOUR GAME. YOUR ARENA.</small>
          </span>
        </a>

        <nav className="footer-nav" aria-label="Footer navigation">
          <a href="/">HOME</a>
          <a href="/stations">STATIONS</a>
          <a href="/games">GAMES</a>
          <a href="/stations">BOOK A STATION</a>
          <a href="/food">FOOD & DRINKS</a>
        </nav>
      </div>

      <div className="footer-bottom">
        <p>Built for gamers. Powered by passion.</p>

        <p>© {new Date().getFullYear()} GameZone. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default Footer;
