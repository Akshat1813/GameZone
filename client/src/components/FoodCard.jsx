import "./FoodCard.css";
const fallbackImage =
  "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=800&q=85";

function FoodCard({ item, quantity, onUpdateQuantity }) {
  const categoryName = item.category?.name || "Uncategorized";
  const isOutOfStock = item.stockQuantity <= 0;
  const isAtStockLimit = quantity >= item.stockQuantity;

  function handleImageError(event) {
    event.currentTarget.onerror = null;
    event.currentTarget.src = fallbackImage;
  }

  return (
    <article className="food-card">
      <div className="food-image-wrap">
        <img
          src={item.image || fallbackImage}
          alt={item.name}
          className="food-image"
          loading="lazy"
          onError={handleImageError}
        />

        <span className="food-category">{categoryName}</span>
        {isOutOfStock && (
          <span className="food-out-of-stock">OUT OF STOCK</span>
        )}
      </div>

      <div className="food-card-body">
        <div className="food-title-row">
          <h3>{item.name}</h3>
          <span className="food-price">₹{item.price}</span>
        </div>

        <p>{item.description || "Freshly prepared for you."}</p>

        <div className="food-card-footer">
          <span className="veg-indicator" title="Food item">
            <span />
          </span>

          {isOutOfStock ? (
            <button type="button" className="add-button" disabled>
              Out of Stock
            </button>
          ) : quantity > 0 ? (
            <div className="quantity-control">
              <button
                type="button"
                onClick={() => onUpdateQuantity(item._id, -1)}
                aria-label={`Remove one ${item.name}`}
              >
                −
              </button>

              <span>{quantity}</span>

              <button
                type="button"
                onClick={() => onUpdateQuantity(item._id, 1)}
                disabled={isAtStockLimit}
                aria-label={`Add one ${item.name}`}
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="add-button"
              onClick={() => onUpdateQuantity(item._id, 1)}
            >
              <span>+</span> Add to cart
            </button>
          )}
        </div>

        {!isOutOfStock && item.stockQuantity <= 5 && (
          <p className="availability-note">Only {item.stockQuantity} left</p>
        )}
      </div>
    </article>
  );
}

export default FoodCard;
