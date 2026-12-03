// import SessionStatus from "../components/SessionStatus.jsx";
import MenuSection from "../components/MenuSection.jsx";
import FoodOrderHistory from "../components/FoodOrderHistory.jsx";
import OrderBanner from "../components/OrderBanner.jsx";

function FoodPage({
  user,
  categories,
  activeCategory,
  onCategoryChange,
  search,
  onSearchChange,
  items,
  loading,
  error,
  onRetryMenu,
  cart,
  onUpdateQuantity,
  onClearFilters,
  onViewCart,
}) {
  return (
    <main className="food-page">
    
      <MenuSection
        categories={categories}
        activeCategory={activeCategory}
        onCategoryChange={onCategoryChange}
        search={search}
        onSearchChange={onSearchChange}
        items={items}
        loading={loading}
        error={error}
        onRetry={onRetryMenu}
        cart={cart}
        onUpdateQuantity={onUpdateQuantity}
        onClearFilters={onClearFilters}
      />

      <OrderBanner onViewCart={onViewCart} />
      <FoodOrderHistory user={user} />

    </main>
  );
}

export default FoodPage;