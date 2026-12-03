import "./MyAccountPage.css";
import { useRef, useState } from "react";
import {
  updateCurrentUser,
  uploadProfilePicture,
  changeCurrentPassword,
} from "../api/authApi.js";
import FoodOrderHistory from "../components/FoodOrderHistory.jsx";

function ProfileSection({ user, onUserUpdated }) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    dob: "",
    phone: "",
    gamerTag: "",
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fileInputRef = useRef(null);

  const API_ORIGIN = new URL(
    import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  ).origin;

  const profilePictureUrl = user.profilePicture
    ? user.profilePicture.startsWith("http")
      ? user.profilePicture
      : `${API_ORIGIN}${user.profilePicture}`
    : "";

  const getDateInputValue = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "";
    }

    return parsedDate.toISOString().slice(0, 10);
  };

  const handleEdit = () => {
    setFormData({
      name: user.name || "",
      dob: getDateInputValue(user.dob),
      phone: user.phone || "",
      gamerTag: user.gamerTag || "",
    });

    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const updatedUser = await updateCurrentUser(formData);

      onUserUpdated(updatedUser);
      setIsEditing(false);
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  const handlePictureUpload = async (e) => {
    const imageFile = e.target.files?.[0];

    if (!imageFile) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(imageFile.type)) {
      setError("Please select a JPG, PNG or WebP image.");
      e.target.value = "";
      return;
    }

    if (imageFile.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setUploading(true);

    try {
      const updatedUser = await uploadProfilePicture(imageFile);

      onUserUpdated(updatedUser);
      setSuccess("Profile picture updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to upload profile picture.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <section className="account-profile-section">
      <div className="account-section-heading">
        <p className="account-eyebrow">PERSONAL INFORMATION</p>
        <h2>My Profile</h2>
        <p>Manage and view your GameZone account information.</p>
      </div>

      <div className="account-profile-card">
        <div className="account-avatar">
          {profilePictureUrl ? (
            <img src={profilePictureUrl} alt="Profile" />
          ) : (
            (user.name || "U").charAt(0).toUpperCase()
          )}
        </div>

        <button
          type="button"
          className="account-profile-picture-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading
            ? "Uploading..."
            : user.profilePicture
              ? "Change Profile Picture"
              : "Add Profile Picture"}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={handlePictureUpload}
        />

        <div className="account-profile-details">
          <h3>{user.name || "GameZone Customer"}</h3>

          <span className="account-role">
            {user.role === "admin" ? "Administrator" : "Member"}
          </span>
        </div>

        {!isEditing ? (
          <>
            <div className="account-profile-fields">
              <div className="account-profile-field">
                <span>Full Name</span>
                <strong>{user.name || "Not available"}</strong>
              </div>

              <div className="account-profile-field">
                <span>Email Address</span>
                <strong>{user.email || "Not available"}</strong>
              </div>

              <div className="account-profile-field">
                <span>Phone Number</span>
                <strong>{user.phone || "Not provided"}</strong>
              </div>

              <div className="account-profile-field">
                <span>Date of Birth</span>
                <strong>
                  {user.dob
                    ? new Date(user.dob).toLocaleDateString("en-IN")
                    : "Not provided"}
                </strong>
              </div>

              <div className="account-profile-field">
                <span>Gamer Tag</span>
                <strong>{user.gamerTag || "Not provided"}</strong>
              </div>
            </div>

            <div className="account-profile-actions">
              <button
                type="button"
                className="account-profile-button"
                onClick={handleEdit}
              >
                Edit Profile
              </button>
            </div>
          </>
        ) : (
          <form className="account-profile-edit-form" onSubmit={handleSubmit}>
            <div className="account-profile-fields">
              <div className="account-profile-field">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  minLength={2}
                  maxLength={50}
                  pattern="[A-Za-z ]+"
                  required
                />
              </div>

              <div className="account-profile-field">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={user.email || ""}
                  disabled
                />
              </div>

              <div className="account-profile-field">
                <label htmlFor="profile-phone">Phone Number</label>
                <input
                  id="profile-phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  pattern="[0-9]{10}"
                  maxLength={10}
                  required
                />
              </div>

              <div className="account-profile-field">
                <label htmlFor="profile-dob">Date of Birth</label>
                <input
                  id="profile-dob"
                  type="date"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="account-profile-field">
                <label htmlFor="profile-gamer-tag">Gamer Tag</label>
                <input
                  id="profile-gamer-tag"
                  type="text"
                  name="gamerTag"
                  value={formData.gamerTag}
                  onChange={handleChange}
                  maxLength={20}
                  required
                />
              </div>
            </div>

            <div className="account-profile-form-actions">
              <button
                type="submit"
                className="account-profile-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                className="account-profile-button account-profile-button-secondary"
                onClick={handleCancel}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="account-profile-feedback account-profile-feedback-error">
            {error}
          </p>
        )}

        {success && (
          <p className="account-profile-feedback account-profile-feedback-success">
            {success}
          </p>
        )}
      </div>
    </section>
  );
}

function ChangePasswordSection() {
  const [formData, setFormData] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (formData.newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (formData.oldPassword === formData.newPassword) {
      setError("New password cannot be the same as the old password.");
      return;
    }

    setSaving(true);

    try {
      const response = await changeCurrentPassword({
        oldPassword: formData.oldPassword,
        newPassword: formData.newPassword,
      });

      setFormData({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setSuccess(response.message || "Password changed successfully.");
    } catch (err) {
      setError(err.message || "Unable to change your password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="account-security-section">
      <div className="account-section-heading">
        <p className="account-eyebrow">ACCOUNT SECURITY</p>
        <h2>Change Password</h2>
        <p>Keep your account secure by updating your password regularly.</p>
      </div>

      <div className="account-profile-card">
        <form onSubmit={handleSubmit}>
          <div className="account-profile-fields">
            <div className="account-profile-field">
              <label htmlFor="old-password">Current Password</label>
              <input
                id="old-password"
                type={showPasswords ? "text" : "password"}
                name="oldPassword"
                value={formData.oldPassword}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
            </div>

            <div className="account-profile-field">
              <label htmlFor="new-password">New Password</label>
              <input
                id="new-password"
                type={showPasswords ? "text" : "password"}
                name="newPassword"
                value={formData.newPassword}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="account-profile-field">
              <label htmlFor="confirm-password">Confirm New Password</label>
              <input
                id="confirm-password"
                type={showPasswords ? "text" : "password"}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>
          </div>

          <label className="account-password-visibility">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
            />
            Show passwords
          </label>

          <div className="account-profile-form-actions">
            <button
              type="submit"
              className="account-profile-button"
              disabled={saving}
            >
              {saving ? "Updating..." : "Change Password"}
            </button>
          </div>
        </form>

        {error && (
          <p className="account-profile-feedback account-profile-feedback-error">
            {error}
          </p>
        )}

        {success && (
          <p className="account-profile-feedback account-profile-feedback-success">
            {success}
          </p>
        )}
      </div>
    </section>
  );
}

function MyAccountPage({ user, onUserUpdated }) {
  if (!user) {
    return (
      <main className="my-account-page">
        <section className="account-login-message">
          <h1>My Account</h1>
          <p>Please log in to view your account information and activity.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="my-account-page">
      <section className="account-page-hero">
        <div>
          <p className="account-eyebrow">GAMEZONE MEMBER AREA</p>
          <h1>MY ACCOUNT</h1>
          <p>Manage your profile and view your food orders.</p>
        </div>
      </section>

      <div className="account-page-content">
        <ProfileSection user={user} onUserUpdated={onUserUpdated} />

        <ChangePasswordSection />

        <FoodOrderHistory user={user} />
      </div>
    </main>
  );
}

export default MyAccountPage;
