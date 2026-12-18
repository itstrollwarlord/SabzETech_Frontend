import { useState } from "react";

export default function AuthPanel({
  apiBase = "https://sabzetech-pk.runasp.net",
  onAuthSuccess,
  user,
  onLogout,
}) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [fullname, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");
    setLoading(true);

    try {
      const endpoint =
        mode === "register" ? "/api/Auth/register" : "/api/Auth/login";

      const payload =
        mode === "register"
          ? {
              Fullname: fullname.trim(),
              Email: email.trim(),
              PhoneNumber: phoneNumber.trim(),
              Password: password,
            }
          : {
              Email: email.trim(),
              Password: password,
            };

      const res = await fetch(`${apiBase}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let data = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(
          data?.message ||
            data?.error ||
            rawText ||
            `Authentication failed (HTTP ${res.status}).`
        );
        return;
      }

      const authUser = data?.data ?? data;
      setStatusMessage(
        mode === "register"
          ? "Account created successfully. Signing you in..."
          : "Signed in successfully."
      );
      setPassword("");

      if (typeof onAuthSuccess === "function") {
        onAuthSuccess(authUser);
      }
    } catch (err) {
      setError(`Unable to reach authentication service: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="auth-card">
        <h2>Active Account</h2>
        <p className="auth-subtitle">
          You are signed in to your isolated SabzETech workspace.
        </p>
        <div
          style={{
            background: "#FAF6F0",
            border: "1px solid #DFD8CC",
            borderRadius: "10px",
            padding: "14px",
            marginBottom: "14px",
            fontSize: "0.92rem",
            color: "#14241C",
            lineHeight: 1.6,
          }}
        >
          <div>
            <strong>Name:</strong> {user.fullname || user.Fullname || "—"}
          </div>
          <div>
            <strong>Email:</strong> {user.email || user.Email || "—"}
          </div>
          {(user.phoneNumber || user.PhoneNumber) && (
            <div>
              <strong>Phone:</strong> {user.phoneNumber || user.PhoneNumber}
            </div>
          )}
          <div>
            <strong>User ID:</strong> #{user.userId ?? user.id ?? "—"}
          </div>
        </div>

        {typeof onLogout === "function" && (
          <button
            type="button"
            className="auth-switch-btn"
            onClick={onLogout}
          >
            Sign Out
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="auth-card">
      <h2>{mode === "login" ? "Sign In" : "Create Account"}</h2>
      <p className="auth-subtitle">
        {mode === "login"
          ? "Sign in with your registered email and password to view your ESP32 telemetry."
          : "Register first to create your account, then claim your ESP32 device."}
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "8px",
          marginBottom: "16px",
          background: "#FAF6F0",
          padding: "4px",
          borderRadius: "10px",
          border: "1px solid #DFD8CC",
        }}
      >
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError("");
            setStatusMessage("");
          }}
          style={{
            padding: "8px 12px",
            borderRadius: "8px",
            border: "none",
            fontWeight: 700,
            fontSize: "0.88rem",
            cursor: "pointer",
            background: mode === "login" ? "#0F291E" : "transparent",
            color: mode === "login" ? "#FAF6F0" : "#14241C",
          }}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError("");
            setStatusMessage("");
          }}
          style={{
            padding: "8px 12px",
            borderRadius: "8px",
            border: "none",
            fontWeight: 700,
            fontSize: "0.88rem",
            cursor: "pointer",
            background: mode === "register" ? "#0F291E" : "transparent",
            color: mode === "register" ? "#FAF6F0" : "#14241C",
          }}
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {mode === "register" && (
          <>
            <input
              type="text"
              placeholder="Full Name"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              required
              autoComplete="name"
            />
            <input
              type="tel"
              placeholder="Phone Number (e.g. +923001234567)"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              required
              autoComplete="tel"
            />
          </>
        )}

        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />

        {error && (
          <div
            role="alert"
            style={{
              background: "#FDECE8",
              color: "#9E2A15",
              border: "1px solid #E06D53",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {statusMessage && (
          <div
            style={{
              background: "#E8F5EC",
              color: "#143326",
              border: "1px solid #7BC496",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            {statusMessage}
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading
            ? "Please wait..."
            : mode === "login"
            ? "Sign In"
            : "Register Account"}
        </button>
      </form>

      <button
        type="button"
        className="auth-switch-btn"
        onClick={() => {
          setMode((prev) => (prev === "login" ? "register" : "login"));
          setError("");
          setStatusMessage("");
        }}
      >
        {mode === "login"
          ? "New to SabzETech? Create an Account"
          : "Already registered? Sign In"}
      </button>
    </div>
  );
}
