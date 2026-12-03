import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import "./Navbar.css";

function Navbar({ cartCount, onOpenCart, user, onOpenAuth, onLogout }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isAdmin = user?.role === "admin";
  const profilePictureUrl = user?.profilePicture
    ? user.profilePicture.startsWith("http://") ||
      user.profilePicture.startsWith("https://")
      ? user.profilePicture
      : `http://localhost:5000/${user.profilePicture}`
    : "";

  const customerLinks = [
    { label: "Stations", path: "/stations" },
    { label: "Games", path: "/games" },
    { label: "Book a Session", path: "/book" },
    { label: "Food & Drinks", path: "/food" },
    ...(user
      ? [
          { label: "My Account", path: "/my-account" },
          { label: "My Bookings", path: "/my-bookings" },
        ]
      : []),
  ];

  const adminLinks = [
    { label: "Overview", path: "/admin", end: true },
    { label: "Food Orders", path: "/admin/food-orders" },
    { label: "Categories", path: "/admin/food-categories" },
    { label: "Food Menu", path: "/admin/food-menu" },
    { label: "Games", path: "/admin/games" },
    { label: "Platforms", path: "/admin/platforms" },
    { label: "Stations", path: "/admin/stations" },
    { label: "Bookings", path: "/admin/bookings" },
    { label: "Customers", path: "/admin/customers" },
  ];

  const navLinks = isAdmin ? adminLinks : customerLinks;

  const navLinkClass = ({ isActive }) => (isActive ? "nav-active" : "");

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="topbar">
      <Link
        className="brand"
        to={isAdmin ? "/admin" : "/"}
        aria-label="GameZone home"
      >
        <span className="brand-icon">G</span>

        <span>
          <strong>GAMEZONE</strong>
          <small>{isAdmin ? "ADMIN PANEL" : "PLAY. EAT. REPEAT."}</small>
        </span>
      </Link>

      <nav
        className="desktop-nav"
        aria-label={isAdmin ? "Admin navigation" : "Main navigation"}
      >
        {navLinks.map((link) => (
          <NavLink
            key={link.path}
            to={link.path}
            end={link.end}
            className={navLinkClass}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="header-actions">
        {user ? (
          <div className="account-actions">
            <div className="account-greeting">
              {user.profilePicture ? (
                <img
                  src={profilePictureUrl}
                  alt="Profile"
                  className="header-profile-picture"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <span className="header-profile-avatar">
                  {(user.name || "U").charAt(0).toUpperCase()}
                </span>
              )}

              <span>
                Hi,{" "}
                {isAdmin
                  ? user.name || "Administrator"
                  : user.gamerTag || user.name}
              </span>
            </div>

            <button type="button" className="account-button" onClick={onLogout}>
              Log out
            </button>
          </div>
        ) : (
          <button type="button" className="account-button" onClick={onOpenAuth}>
            Log in
          </button>
        )}

        {!isAdmin && (
          <button
            type="button"
            className="cart-button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
          >
            <span aria-hidden="true">🛒</span>
            <span>My Cart</span>
            <span className="cart-badge">{cartCount}</span>
          </button>
        )}

        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setIsMobileMenuOpen((previous) => !previous)}
          aria-label={
            isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-navigation"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      {isMobileMenuOpen && (
        <nav
          className="mobile-nav"
          id="mobile-navigation"
          aria-label={isAdmin ? "Mobile admin navigation" : "Mobile navigation"}
        >
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.end}
              className={navLinkClass}
              onClick={closeMobileMenu}
            >
              {link.label}
            </NavLink>
          ))}

          {user ? (
            <button
              type="button"
              className="account-button"
              onClick={() => {
                closeMobileMenu();
                onLogout();
              }}
            >
              Log out
            </button>
          ) : (
            <button
              type="button"
              className="account-button"
              onClick={() => {
                closeMobileMenu();
                onOpenAuth();
              }}
            >
              Log in
            </button>
          )}
        </nav>
      )}
    </header>
  );
}

export default Navbar;
