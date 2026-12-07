import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PaymentReturnPage from "./pages/PaymentReturnPage.jsx";

import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";

import "./App.css";
import { openCashfreeCheckout } from "./api/cashfreeCheckoutApi.js";
import {
  getFoodCategories,
  getFoodMenuItems,
  createFoodOrder,
  createFoodCashfreeOrder,
} from "./api/foodApi.js";

import { getCurrentUser, logoutUser } from "./api/authApi.js";
import { getMySessions } from "./api/sessionApi.js";

import Navbar from "./components/Navbar.jsx";
import Hero from "./components/Hero.jsx";
import MenuSection from "./components/MenuSection.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import Footer from "./components/Footer.jsx";
import AuthModal from "./components/AuthModal.jsx";
import SessionStatus from "./components/SessionStatus.jsx";

import AdminLayout from "./components/admin/layout/AdminLayout.jsx";
import FoodOrders from "./components/admin/pages/FoodOrders.jsx";

import GamesPage from "./pages/GamesPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import FoodPage from "./pages/FoodPage.jsx";
import MyAccountPage from "./pages/MyAccountPage.jsx";

import GamingExperience from "./components/GamingExperience.jsx";
import FeaturedGames from "./components/FeaturedGames.jsx";
import BookingBanner from "./components/BookingBanner.jsx";
import AdminDashboard from "./components/admin/AdminDashboard.jsx";
import FoodCategories from "./components/admin/pages/FoodCategories.jsx";
import FoodMenu from "./components/admin/pages/FoodMenu.jsx";
import Games from "./components/admin/pages/Games.jsx";
import Stations from "./components/admin/pages/Stations.jsx";
import Bookings from "./components/admin/pages/Bookings.jsx";
import Customers from "./components/admin/pages/Customers.jsx";
import MyBookingsPage from "./pages/MyBookingsPage.jsx";
import StationsPage from "./pages/StationsPage.jsx";
import Platforms from "./components/admin/pages/Platforms.jsx";
import GameDetailsPage from "./pages/GameDetailsPage.jsx";
import AIChat from "./components/AIChat.jsx";

function AdminRoute({ user, authLoading }) {
  if (authLoading) {
    return (
      <div className="admin-empty-state">Checking administrator access...</div>
    );
  }

  if (user?.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

function App() {
  const location = useLocation();

  const [foodCategories, setFoodCategories] = useState([]);
  const [foodItems, setFoodItems] = useState([]);

  const [activeCategory, setActiveCategory] = useState("All Items");
  const [search, setSearch] = useState("");

  const [cartsByOwner, setCartsByOwner] = useState(() => {
    const carts = {};

    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);

        if (key?.startsWith("gamezone-cart-")) {
          const userId = key.slice("gamezone-cart-".length);
          const savedCart = JSON.parse(localStorage.getItem(key));

          if (
            savedCart &&
            typeof savedCart === "object" &&
            !Array.isArray(savedCart)
          ) {
            carts[userId] = savedCart;
          }
        }
      }
    } catch {
      return {};
    }

    return carts;
  });

  // const cart = user?._id ? cartsByOwner[user._id] || {} : {};
  const [cartOpen, setCartOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState("");
  const [sessionsReloadKey, setSessionsReloadKey] = useState(0);

  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  const checkoutLock = useRef(false);

  // Load food categories and menu items.
  useEffect(() => {
    let isMounted = true;

    async function loadMenu() {
      setLoading(true);
      setError("");

      try {
        const [categories, items] = await Promise.all([
          getFoodCategories(),
          getFoodMenuItems(),
        ]);

        if (!isMounted) return;

        setFoodCategories(categories);
        setFoodItems(items);
      } catch (err) {
        if (isMounted) {
          setError(err.message || "Unable to load the food menu.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadMenu();

    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  // Restore the logged-in user after a page refresh.
  useEffect(() => {
    let isMounted = true;

    async function restoreUser() {
      if (!localStorage.getItem("token")) {
        if (isMounted) {
          setUser(null);
          setAuthLoading(false);
        }

        return;
      }

      try {
        const currentUser = await getCurrentUser();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch {
        logoutUser();

        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    }

    restoreUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // Load the logged-in customer's gaming sessions.
  useEffect(() => {
    let isMounted = true;

    async function loadSessions() {
      if (!user) {
        setSessions([]);
        setSessionsError("");
        setSessionsLoading(false);
        return;
      }

      setSessionsLoading(true);
      setSessionsError("");

      try {
        const customerSessions = await getMySessions();

        if (isMounted) {
          setSessions(customerSessions);
        }
      } catch (err) {
        if (isMounted) {
          setSessions([]);
          setSessionsError(
            err.message || "Unable to load your gaming sessions.",
          );
        }
      } finally {
        if (isMounted) {
          setSessionsLoading(false);
        }
      }
    }

    loadSessions();

    return () => {
      isMounted = false;
    };
  }, [user, sessionsReloadKey]);

  const categories = useMemo(
    () => ["All Items", ...foodCategories.map((category) => category.name)],
    [foodCategories],
  );

  const availableItems = useMemo(
    () => foodItems.filter((item) => item.isAvailable && !item.isDeleted),
    [foodItems],
  );
  const storedCart = user?._id ? cartsByOwner[user._id] || {} : {};

  const cart = loading
    ? storedCart
    : Object.fromEntries(
        Object.entries(storedCart).filter(([itemId]) =>
          availableItems.some(
            (item) => item._id === itemId && item.stockQuantity > 0,
          ),
        ),
      );
  // Persist the active user's cart across page refreshes.
  useEffect(() => {
    if (!user?._id || loading) return;

    const storageKey = `gamezone-cart-${user._id}`;

    localStorage.setItem(storageKey, JSON.stringify(cart));
  }, [cart, user?._id, loading]);

  // Clear the customer's cart after a verified online food payment.
  useEffect(() => {
    function handleFoodPaymentVerified(event) {
      const userId = event.detail?.userId;

      if (!userId) return;

      setCartsByOwner((currentCarts) => ({
        ...currentCarts,
        [userId]: {},
      }));
    }

    window.addEventListener(
      "gamezone:food-payment-verified",
      handleFoodPaymentVerified,
    );

    return () => {
      window.removeEventListener(
        "gamezone:food-payment-verified",
        handleFoodPaymentVerified,
      );
    };
  }, []);

  const filteredItems = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return availableItems.filter((item) => {
      const categoryName = item.category?.name || "Uncategorized";

      const matchesCategory =
        activeCategory === "All Items" || categoryName === activeCategory;

      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm) ||
        (item.description || "").toLowerCase().includes(searchTerm) ||
        categoryName.toLowerCase().includes(searchTerm);

      return matchesCategory && matchesSearch;
    });
  }, [availableItems, activeCategory, search]);

  const cartItems = availableItems.filter((item) => (cart[item._id] || 0) > 0);

  const cartCount = cartItems.reduce(
    (total, item) => total + cart[item._id],
    0,
  );

  const cartTotal = cartItems.reduce(
    (total, item) => total + item.price * cart[item._id],
    0,
  );

  const activeSession = useMemo(
    () =>
      sessions.find((session) => session.sessionStatus === "Active") || null,
    [sessions],
  );

  // Update quantities without exceeding available stock.
  const updateQuantity = useCallback(
    (itemId, change) => {
      const item = availableItems.find((food) => food._id === itemId);

      if (!item || !user?._id) return;

      setCartsByOwner((currentCarts) => {
        const userId = user._id;
        const currentCart = currentCarts[userId] || {};

        const currentQuantity = currentCart[itemId] || 0;
        const nextQuantity = currentQuantity + change;

        if (nextQuantity <= 0) {
          const nextCart = { ...currentCart };
          delete nextCart[itemId];

          return {
            ...currentCarts,
            [userId]: nextCart,
          };
        }

        if (nextQuantity > item.stockQuantity) {
          return currentCarts;
        }

        return {
          ...currentCarts,
          [userId]: {
            ...currentCart,
            [itemId]: nextQuantity,
          },
        };
      });
    },
    [availableItems, user],
  );

  function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser);
    setAuthOpen(false);
  }

  function handleLogout() {
    logoutUser();
    setUser(null);
    setSessions([]);
    setSessionsError("");
    setCheckoutError("");
    setAuthOpen(false);
  }

  // Submit the cart using a freshly verified active gaming session.
  async function handleCheckout(notes = "", paymentMethod = "At Lounge") {
    if (checkoutLock.current) return;

    if (!user) {
      setCartOpen(false);
      setAuthOpen(true);
      return;
    }

    if (cartItems.length === 0) {
      setCheckoutError("Your cart is empty.");
      return;
    }

    checkoutLock.current = true;
    setCheckoutSubmitting(true);
    setCheckoutError("");

    try {
      const latestSessions = await getMySessions();
      setSessions(latestSessions);

      const latestActiveSession = latestSessions.find(
        (session) => session.sessionStatus === "Active",
      );

      if (!latestActiveSession) {
        throw new Error(
          "You need an active gaming session to place a food order. Please ask the admin to start your session.",
        );
      }

      const orderItems = cartItems.map((item) => ({
        menuItemId: item._id,
        quantity: cart[item._id] || 0,
      }));

      // Online payment through Cashfree.
      if (paymentMethod === "online") {
        const payment = await createFoodCashfreeOrder({
          sessionId: latestActiveSession._id,
          items: orderItems,
          notes,
        });

        await openCashfreeCheckout(payment.paymentSessionId);

        return;
      }

      // Existing At Lounge payment flow.
      const order = await createFoodOrder({
        sessionId: latestActiveSession._id,
        items: orderItems,
        notes,
      });

      setCartsByOwner((currentCarts) => ({
        ...currentCarts,
        [user._id]: {},
      }));

      setCheckoutError("");
      setCartOpen(false);

      const orderReference = order._id ? ` Order reference: ${order._id}.` : "";

      window.alert(`Your food order was placed successfully!${orderReference}`);
    } catch (err) {
      setCheckoutError(
        err.message || "Unable to place your food order. Please try again.",
      );
    } finally {
      checkoutLock.current = false;
      setCheckoutSubmitting(false);
    }
  }

  function clearFilters() {
    setSearch("");
    setActiveCategory("All Items");
  }

  const isAdminArea =
    location.pathname.startsWith("/admin") ||
    (location.pathname === "/" && user?.role === "admin");

  // Admin application layout.
  if (isAdminArea) {
    return (
      <div className="lounge-app">
        <Navbar
          cartCount={cartCount}
          onOpenCart={() => {
            setCheckoutError("");
            setCartOpen(true);
          }}
          user={user}
          onOpenAuth={() => setAuthOpen(true)}
          onLogout={handleLogout}
        />

        <Routes>
          <Route path="/" element={<Navigate to="/admin" replace />} />

          <Route element={<AdminRoute user={user} authLoading={authLoading} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="food-orders" element={<FoodOrders />} />
              <Route path="food-categories" element={<FoodCategories />} />
              <Route path="food-menu" element={<FoodMenu />} />
              <Route path="games" element={<Games />} />
              <Route path="platforms" element={<Platforms />} />
              <Route path="stations" element={<Stations />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="customers" element={<Customers />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <AIChat user={user} onOpenAuth={() => setAuthOpen(true)} />
      </div>
    );
  }

  // Customer application layout.
  return (
    <div className="lounge-app">
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => {
          setCheckoutError("");
          setCartOpen(true);
        }}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <Routes>
        <Route
          path="/home"
          element={
            <main id="home">
              {user?.role === "admin" ? (
                <Navigate to="/admin" replace />
              ) : (
                <>
                  <Hero />

                  {user && (
                    <SessionStatus
                      user={user}
                      sessionsLoading={sessionsLoading}
                      sessionsError={sessionsError}
                      activeSession={activeSession}
                      onRetry={() => setSessionsReloadKey((key) => key + 1)}
                    />
                  )}

                  <GamingExperience />

                  <FeaturedGames />

                  <BookingBanner />

                  <MenuSection
                    categories={categories}
                    activeCategory={activeCategory}
                    onCategoryChange={setActiveCategory}
                    search={search}
                    onSearchChange={setSearch}
                    items={filteredItems}
                    loading={loading}
                    error={error}
                    onRetry={() => setReloadKey((key) => key + 1)}
                    cart={cart}
                    onUpdateQuantity={updateQuantity}
                    onClearFilters={clearFilters}
                  />
                </>
              )}
            </main>
          }
        />

        <Route path="/games" element={<GamesPage />} />
        <Route path="/game/:id" element={<GameDetailsPage />} />
        <Route path="/stations" element={<StationsPage />} />

        <Route path="/book" element={<BookingPage />} />
        <Route path="/payment/return" element={<PaymentReturnPage />} />

        <Route
          path="/food"
          element={
            <FoodPage
              user={user}
              sessionsLoading={sessionsLoading}
              sessionsError={sessionsError}
              activeSession={activeSession}
              onRetrySessions={() =>
                setSessionsReloadKey((current) => current + 1)
              }
              categories={categories}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              search={search}
              onSearchChange={setSearch}
              items={filteredItems}
              loading={loading}
              error={error}
              onRetryMenu={() => setReloadKey((current) => current + 1)}
              cart={cart}
              onUpdateQuantity={updateQuantity}
              onClearFilters={clearFilters}
              onViewCart={() => setCartOpen(true)}
            />
          }
        />

        <Route
          path="/my-account"
          element={<MyAccountPage user={user} onUserUpdated={setUser} />}
        />
        <Route
          path="/my-bookings"
          element={
            <MyBookingsPage
              user={user}
              sessions={sessions}
              sessionsLoading={sessionsLoading}
              sessionsError={sessionsError}
              onRetrySessions={() =>
                setSessionsReloadKey((current) => current + 1)
              }
            />
          }
        />
        <Route path="*" element={<Navigate to="/home" />} />
      </Routes>

      <Footer />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => {
          if (!checkoutSubmitting) {
            setCartOpen(false);
          }
        }}
        items={cartItems}
        cart={cart}
        cartTotal={cartTotal}
        onUpdateQuantity={updateQuantity}
        onCheckout={handleCheckout}
        submitting={checkoutSubmitting}
        checkoutError={checkoutError}
        checkoutDisabled={Boolean(user && !activeSession)}
      />

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
      <AIChat user={user} onOpenAuth={() => setAuthOpen(true)} />
    </div>
  );
}

export default App;
