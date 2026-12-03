import "./AuthModal.css";
import { useState } from "react";
import { loginUser, registerUser } from "../api/authApi.js";

const initialForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  dob: "",
  gamerTag: "",
};

function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      let user;

      if (isRegister) {
        user = await registerUser({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          phone: form.phone.trim(),
          dob: form.dob,
          gamerTag: form.gamerTag.trim(),
        });
      } else {
        user = await loginUser({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        });
      }

      onAuthenticated(user);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setMode((current) => (current === "login" ? "register" : "login"));
    setForm(initialForm);
    setError("");
  }

  return (
    <div className="drawer-backdrop auth-backdrop" onClick={onClose}>
      <section
        className="cart-drawer auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-heading"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <span className="eyebrow">GAMEZONE ACCOUNT</span>
            <h2 id="auth-heading">
              {isRegister ? "Join the squad" : "Welcome back"}
            </h2>
          </div>

          <button
            className="close-button"
            type="button"
            onClick={onClose}
            aria-label="Close authentication"
          >
            ×
          </button>
        </div>

        <p className="auth-intro">
          {isRegister
            ? "Create your account to get started."
            : "Log in to continue your GameZone experience."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label>
                Full name
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  minLength={2}
                  maxLength={50}
                  autoComplete="name"
                  required
                />
              </label>

              <label>
                Gamer tag
                <input
                  name="gamerTag"
                  type="text"
                  value={form.gamerTag}
                  onChange={handleChange}
                  maxLength={20}
                  autoComplete="nickname"
                  required
                />
              </label>

              <label>
                Phone number
                <input
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  autoComplete="tel"
                  required
                />
              </label>

              <label>
                Date of birth
                <input
                  name="dob"
                  type="date"
                  value={form.dob}
                  onChange={handleChange}
                  max={new Date().toISOString().split("T")[0]}
                  autoComplete="bday"
                  required
                />
              </label>
            </>
          )}

          <label>
            Email address
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              minLength={8}
              autoComplete={isRegister ? "new-password" : "current-password"}
              required
            />
            {isRegister && (
              <span className="auth-field-hint">
                Use at least 8 characters.
              </span>
            )}
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="primary-button auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : "Log in"}
            {!loading && <span>→</span>}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Already part of the squad?" : "New to GameZone?"}{" "}
          <button type="button" onClick={switchMode}>
            {isRegister ? "Log in" : "Create an account"}
          </button>
        </p>
      </section>
    </div>
  );
}

export default AuthModal;
