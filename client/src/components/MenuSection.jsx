
import FoodCard from "./FoodCard.jsx";
import "./MenuSection.css";

function MenuSection({
  categories,
  activeCategory,
  onCategoryChange,
  search,
  onSearchChange,
  items,
  loading,
  error,
  onRetry,
  cart,
  onUpdateQuantity,
  onClearFilters,
}) {
  const sortedItems = [...items].sort((a,b) => (a.stockQuantity <= 0 ? 1:0) - (b.stockQuantity <=0 ?1:0));
  return (
    <section className="menu-section" id="menu">
      <div className="section-heading">
        <div>
          <span className="eyebrow">POWER UP BETWEEN MATCHES</span>
          <h2>
            GAMING <span>FUEL.</span>
          </h2>
          <p>
            Grab a bite, recharge and get back into the game.
          </p>
        </div>

        <label className="search-box">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search food..."
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label="Search food"
          />
        </label>
      </div>

      <div className="category-list" aria-label="Food categories">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            className={`category-button ${
              activeCategory === category ? "selected" : ""
            }`}
            onClick={() => onCategoryChange(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="menu-summary">
        <span>
          <strong>{loading ? "…" : items.length}</strong>{" "}
          items available
        </span>

        <span className="availability-note">
          ● READY FOR YOUR NEXT BREAK
        </span>
      </div>

      {loading && (
        <div className="empty-state" role="status">
          <h3>Loading the menu…</h3>
          <p>Getting the latest food and prices.</p>
        </div>
      )}

      {!loading && error && (
        <div className="empty-state" role="alert">
          <span>⚠️</span>
          <h3>Couldn't load the menu</h3>
          <p>{error}</p>

          <button
            type="button"
            className="add-button"
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="food-grid">
            {sortedItems.map((item) => (
              <FoodCard
                key={item._id}
                item={item}
                quantity={cart[item._id] || 0}
                onUpdateQuantity={onUpdateQuantity}
              />
            ))}
          </div>

          {sortedItems.length === 0 && (
            <div className="empty-state">
              <span>🍽️</span>
              <h3>No food found</h3>
              <p>
                Try another search or choose a different category.
              </p>

              <button
                type="button"
                className="add-button"
                onClick={onClearFilters}
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default MenuSection;
