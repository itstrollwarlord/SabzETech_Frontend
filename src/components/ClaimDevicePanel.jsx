import { useState } from "react";

function normalizeMacInput(raw) {
  return raw.trim().replace(/-/g, ":").toUpperCase();
}

export default function ClaimDevicePanel({
  apiBase = "https://sabzetech-pk.runasp.net",
  userId,
  onClaimSuccess,
}) {
  const [deviceCode, setDeviceCode] = useState("ESP32-FIELD-01");
  const [macAddress, setMacAddress] = useState("");
  const [claimPin, setClaimPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [claimedInfo, setClaimedInfo] = useState(null);

  const handleClaim = async (e) => {
    e.preventDefault();
    setError("");
    setClaimedInfo(null);

    if (!userId) {
      setError("You must be signed in before claiming an ESP32 device.");
      return;
    }

    const formattedMac = normalizeMacInput(macAddress);
    const trimmedCode = deviceCode.trim();
    const trimmedPin = claimPin.trim();

    if (!trimmedCode && !formattedMac) {
      setError("Enter a Device Code or ESP32 MAC Address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/Devices/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          UserId: Number(userId),
          DeviceCode: trimmedCode,
          MacAddress: formattedMac,
          ClaimPin: trimmedPin,
        }),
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
            `Could not claim device (HTTP ${res.status}).`
        );
        return;
      }

      const result = data?.data ?? data;
      setClaimedInfo(result);
      if (typeof onClaimSuccess === "function") {
        onClaimSuccess(result);
      }
    } catch (err) {
      setError(`Network error while claiming device: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        background: "#FAF6F0",
        border: "1px solid #DFD8CC",
        borderRadius: "12px",
        padding: "16px",
      }}
    >
      <p style={{ margin: "0 0 12px", fontSize: "0.88rem", color: "#42544B" }}>
        Bind your ESP32 hardware to your account (<strong>User #{userId}</strong>) so only you can view its readings.
      </p>

      <form onSubmit={handleClaim} style={{ display: "grid", gap: "12px" }}>
        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.82rem",
              fontWeight: 700,
              color: "#0F291E",
              marginBottom: "4px",
            }}
          >
            Device Code
          </label>
          <input
            type="text"
            placeholder="e.g. ESP32-FIELD-01"
            value={deviceCode}
            onChange={(e) => setDeviceCode(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1.5px solid #D5CEC0",
              background: "#FFFFFF",
              color: "#14241C",
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.82rem",
              fontWeight: 700,
              color: "#0F291E",
              marginBottom: "4px",
            }}
          >
            ESP32 MAC Address
          </label>
          <input
            type="text"
            placeholder="20:50:0D:09:16:B0"
            value={macAddress}
            onChange={(e) => setMacAddress(e.target.value)}
            required
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1.5px solid #D5CEC0",
              background: "#FFFFFF",
              color: "#14241C",
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.82rem",
              fontWeight: 700,
              color: "#0F291E",
              marginBottom: "4px",
            }}
          >
            Claim PIN
          </label>
          <input
            type="text"
            placeholder="Enter device claim PIN"
            value={claimPin}
            onChange={(e) => setClaimPin(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1.5px solid #D5CEC0",
              background: "#FFFFFF",
              color: "#14241C",
            }}
          />
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: "#FDECE8",
              color: "#9E2A15",
              border: "1px solid #E06D53",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "0.84rem",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {claimedInfo && (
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
            {claimedInfo.message || "Device claimed successfully."} (
            {claimedInfo.deviceCode || deviceCode} ·{" "}
            {claimedInfo.macAddress || formattedMac})
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "11px 16px",
            borderRadius: "8px",
            border: "none",
            background: "#0F291E",
            color: "#FAF6F0",
            fontWeight: 700,
            fontSize: "0.92rem",
            cursor: "pointer",
          }}
        >
          {loading ? "Claiming Device..." : "Claim ESP32 Device"}
        </button>
      </form>
    </div>
  );
}
