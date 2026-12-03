import "./OrderBanner.css";
function OrderBanner({ onViewCart }) {
  return (
    <section className="order-banner" id="orders">
      <div>
        <span className="eyebrow">STAY IN THE GAME</span>
        <h2>Your next snack is just a few clicks away.</h2>
        <p>Build your cart and get ready to place your order.</p>
      </div>

      <button
        type="button"
        className="primary-button"
        onClick={onViewCart}
      >
        View my cart <span>→</span>
      </button>
    </section>
  );
}

export default OrderBanner;
