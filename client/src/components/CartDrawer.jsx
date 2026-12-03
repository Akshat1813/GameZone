
import FoodCheckout from "./FoodCheckout.jsx";
import "./CartDrawer.css";

const fallbackImage =
  "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=800&q=85";

function CartDrawer({
  isOpen,
  onClose,
  items,
  cart,
  cartTotal,
  onUpdateQuantity,
  onCheckout,
  submitting = false,
  checkoutError = "",
  checkoutDisabled = false,
}) {
  if (!isOpen) return null;

  function handleImageError(event) {
    event.currentTarget.onerror = null;
    event.currentTarget.src = fallbackImage;
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Your food cart"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <span className="eyebrow">YOUR SELECTION</span>
            <h2>Your cart</h2>
          </div>

          <button
            type="button"
            className="close-button"
            onClick={onClose}
            aria-label="Close cart"
          >
            ×
          </button>
        </div>

        {items.length === 0 ? (
          <div className="empty-cart">
            <span>🛒</span>
            <h3>Your cart is empty</h3>
            <p>Add your favourite food to get started.</p>

            <button
              type="button"
              className="primary-button"
              onClick={onClose}
            >
              Explore menu
            </button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map((item) => (
                <div className="cart-item" key={item._id}>
                  <img
                    src={item.image || fallbackImage}
                    alt=""
                    onError={handleImageError}
                  />

                  <div className="cart-item-info">
                    <strong>{item.name}</strong>
                    <span>₹{item.price} each</span>

                    <div className="quantity-control">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(item._id, -1)
                        }
                        aria-label={`Remove one ${item.name}`}
                      >
                        −
                      </button>

                      <span>{cart[item._id] || 0}</span>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(item._id, 1)
                        }
                        disabled={
                          (cart[item._id] || 0) >= item.stockQuantity
                        }
                        aria-label={`Add one ${item.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <strong>
                    ₹{item.price * (cart[item._id] || 0)}
                  </strong>
                </div>
              ))}
            </div>

            <div className="cart-total">
              <span>Subtotal</span>
              <strong>₹{cartTotal}</strong>
            </div>

            <p className="cart-disclaimer">
              Final prices and availability will be confirmed by the
              server when your order is placed.
            </p>

            <FoodCheckout
              onCheckout={onCheckout}
              submitting={submitting}
              disabled={checkoutDisabled}
              error={checkoutError}
            />
          </>
        )}
      </aside>
    </div>
  );
}

export default CartDrawer;
