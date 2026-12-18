import { useState, useEffect, useCallback, useRef } from "react";
import TrendChart from "./components/TrendChart";
import AuthPanel from "./components/AuthPanel";
import ClaimDevicePanel from "./components/ClaimDevicePanel";
import EasyPaisaCheckout from "./components/EasyPaisaCheckout";
import "./App.css";

import {
  API_BASE,
  DEVICE_CODE,
  STATION_ID,
  getSensorReadings,
  getAlerts,
} from "./services/api";

const INITIAL_AI_RANGES = {
  soilMoisture: {
    optimal: { min: 40, max: 70 },
    warning: { min: 30, max: 80 },
    critical: { min: 0, max: 100 },
  },
  lightIntensity: {
    optimal: { min: 2000, max: 35000 },
    warning: { min: 500, max: 50000 },
    critical: { min: 0, max: 100000 },
  },
  airTemperature: {
    optimal: { min: 18, max: 32 },
    warning: { min: 12, max: 38 },
    critical: { min: -5, max: 50 },
  },
  airHumidity: {
    optimal: { min: 45, max: 75 },
    warning: { min: 30, max: 88 },
    critical: { min: 0, max: 100 },
  },
};

function isValidRange(min, max) {
  return Number.isFinite(min) && Number.isFinite(max) && min <= max;
}

function normalizeMetricSpec(rawSpec, fallbackSpec) {
  const optMin = Number(rawSpec?.optimal?.min ?? rawSpec?.optMin);
  const optMax = Number(rawSpec?.optimal?.max ?? rawSpec?.optMax);
  const optimal = isValidRange(optMin, optMax)
    ? { min: optMin, max: optMax }
    : { ...fallbackSpec.optimal };

  const warnLow = Number(rawSpec?.warning?.min ?? rawSpec?.warnLow);
  const warnHigh = Number(rawSpec?.warning?.max ?? rawSpec?.warnHigh);
  const warning = isValidRange(warnLow, warnHigh)
    ? { min: warnLow, max: warnHigh }
    : { ...fallbackSpec.warning };

  const critLow = Number(rawSpec?.critical?.min ?? rawSpec?.critLow);
  const critHigh = Number(rawSpec?.critical?.max ?? rawSpec?.critHigh);
  const critical = isValidRange(critLow, critHigh)
    ? { min: critLow, max: critHigh }
    : { ...fallbackSpec.critical };

  return { optimal, warning, critical };
}

function normalizeThresholds(raw) {
  const source = raw?.thresholds ?? raw ?? {};
  return {
    soilMoisture: normalizeMetricSpec(source.soilMoisture, INITIAL_AI_RANGES.soilMoisture),
    lightIntensity: normalizeMetricSpec(source.lightIntensity, INITIAL_AI_RANGES.lightIntensity),
    airTemperature: normalizeMetricSpec(source.airTemperature, INITIAL_AI_RANGES.airTemperature),
    airHumidity: normalizeMetricSpec(source.airHumidity, INITIAL_AI_RANGES.airHumidity),
  };
}

/**
 * Evaluates strictly disjoint status bands:
 * - Optimal: [opt.min, opt.max]
 * - Warning: [warn.min, opt.min) OR (opt.max, warn.max], bounded by critical if tighter
 * - Critical: anything outside warning/critical bounds or non-finite input
 */
function evaluateDynamicStatus(value, spec) {
  const num = Number(value);
  if (!Number.isFinite(num) || !spec?.optimal) {
    return { text: "Critical", type: "critical" };
  }

  const { min: optMin, max: optMax } = spec.optimal;
  if (isValidRange(optMin, optMax) && num >= optMin && num <= optMax) {
    return { text: "Optimal", type: "optimal" };
  }

  const warnMin = Number.isFinite(spec?.warning?.min) ? spec.warning.min : -Infinity;
  const warnMax = Number.isFinite(spec?.warning?.max) ? spec.warning.max : Infinity;

  const critMin = Number.isFinite(spec?.critical?.min) ? spec.critical.min : -Infinity;
  const critMax = Number.isFinite(spec?.critical?.max) ? spec.critical.max : Infinity;

  const effectiveLow = Math.max(warnMin, critMin);
  const effectiveHigh = Math.min(warnMax, critMax);

  const inLowWarning = num >= effectiveLow && num < optMin;
  const inHighWarning = num > optMax && num <= effectiveHigh;

  if (inLowWarning || inHighWarning) {
    return { text: "Warning", type: "warning" };
  }

  return { text: "Critical", type: "critical" };
}

function formatRangeSummary(spec, unit = "") {
  const u = unit ? ` ${unit}` : "";
  const opt = `${spec.optimal.min}–${spec.optimal.max}${u}`;
  const warnLow = `${spec.warning.min}–${spec.optimal.min}${u}`;
  const warnHigh = `${spec.optimal.max}–${spec.warning.max}${u}`;
  return `Opt: ${opt} · Warn: ${warnLow} or ${warnHigh} · Crit: <${spec.warning.min} or >${spec.warning.max}${u}`;
}

function SabzETechBannerLogo() {
  return (
    <svg
      className="hero-botanical-svg"
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="SabzETech — Smart Plant Monitoring Systems"
    >
      <circle
        cx="160"
        cy="160"
        r="146"
        fill="#143326"
        stroke="#E06D53"
        strokeWidth="6"
      />
      <path
        d="M174 68 C192 68, 206 82, 206 100"
        stroke="#FAF6F0"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M174 82 C184 82, 192 90, 192 100"
        stroke="#FAF6F0"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M148 134 C122 132, 102 114, 102 90 C126 90, 146 108, 148 134 Z"
        fill="#FAF6F0"
      />
      <path
        d="M154 128 C142 102, 146 74, 160 56 C174 74, 178 102, 166 128 Z"
        fill="#FAF6F0"
      />
      <path
        d="M170 132 C172 108, 190 92, 212 92 C212 114, 194 132, 170 132 Z"
        fill="#FAF6F0"
      />
      <path
        d="M159 124 L159 156"
        stroke="#FAF6F0"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M114 156 Q146 144, 182 158"
        stroke="#E06D53"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M122 167 Q152 156, 188 169"
        stroke="#FAF6F0"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M134 177 Q156 170, 178 178"
        stroke="#E06D53"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M104 122 C96 154, 118 186, 158 186 C176 186, 192 179, 203 166"
        stroke="#FAF6F0"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M176 146 L192 132 L212 132"
        stroke="#E06D53"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="217" cy="132" r="4" stroke="#E06D53" strokeWidth="3" fill="#143326" />
      <path
        d="M188 158 L202 146 L218 146"
        stroke="#FAF6F0"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="223" cy="146" r="4" stroke="#FAF6F0" strokeWidth="3" fill="#143326" />
      <path
        d="M203 166 L211 159 L221 159"
        stroke="#E06D53"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="226" cy="159" r="4" stroke="#E06D53" strokeWidth="3" fill="#143326" />
      <text
        x="160"
        y="224"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize="34"
        fontWeight="800"
        letterSpacing="-0.5"
      >
        <tspan fill="#FAF6F0">Sabz</tspan>
        <tspan fill="#E06D53">ETech</tspan>
      </text>
      <text
        x="160"
        y="245"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize="10"
        fontWeight="600"
        letterSpacing="0.3"
      >
        <tspan fill="#FAF6F0">Smart Plant Monitoring Systems</tspan>
      </text>
    </svg>
  );
}

function SplashScreen() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0F291E",
        color: "#FAF6F0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        textAlign: "center",
      }}
    >
      <div style={{ maxWidth: 460 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
          <div style={{ width: 220, height: 220 }}>
            <SabzETechBannerLogo />
          </div>
        </div>
        <h1 style={{ margin: 0, fontSize: "2.3rem", fontWeight: 800, color: "#FAF6F0" }}>
          Sabz<span style={{ color: "#E06D53" }}>ETech</span>
        </h1>
        <p style={{ margin: "8px 0 6px", fontSize: "1.05rem", fontWeight: 600, color: "#E8DFD1" }}>
          Smart Plant Monitoring Systems
        </p>
        <p style={{ margin: 0, fontSize: "0.95rem", color: "#E06D53", fontWeight: 600 }}>
          Know your crop, save your yield.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [readings, setReadings] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard | scan | history | profile
  const [livePoll, setLivePoll] = useState(true);
  const [sendLiveReadings, setSendLiveReadings] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sabze_user")) || null;
    } catch {
      return null;
    }
  });

  const [planTier, setPlanTier] = useState(() => {
    return localStorage.getItem("sabzetech_plan") || "Simple";
  });

  const [activePlantName, setActivePlantName] = useState("Awaiting AI Leaf Scan");
  const [activeScientificName, setActiveScientificName] = useState("");
  const [thresholdSource, setThresholdSource] = useState("SystemBaseline");
  const [plantRanges, setPlantRanges] = useState(INITIAL_AI_RANGES);
  const [rangeBanner, setRangeBanner] = useState("");
  const [scanHistory, setScanHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sabzetech_scan_history")) || [];
    } catch {
      return [];
    }
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState("");
  const fileInputRef = useRef(null);

  const currentUserId = user?.userId ?? user?.id ?? null;

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1800);
    return () => clearTimeout(timer);
  }, []);

  const handleAuthSuccess = (authData) => {
    const normalizedUser = authData?.user ?? authData;
    localStorage.setItem("sabze_user", JSON.stringify(normalizedUser));
    setUser(normalizedUser);
    setActiveTab("dashboard");
  };

  const handleLogout = () => {
    localStorage.removeItem("sabze_user");
    setUser(null);
    setReadings([]);
    setAlerts([]);
  };

  const handleUpgradePlan = (nextPlan) => {
    setPlanTier(nextPlan);
    localStorage.setItem("sabzetech_plan", nextPlan);
  };

  const applyAiPlantState = useCallback((payload) => {
    if (!payload) return;
    const rawPlant = payload.activePlant ?? payload;
    const detectedName =
      rawPlant.commonName ??
      rawPlant.plantName ??
      payload.commonName ??
      payload.plantName;

    if (detectedName && String(detectedName).trim() && String(detectedName).trim() !== "N/A") {
      setActivePlantName(String(detectedName).trim());
    }

    const sci = rawPlant.scientificName ?? payload.scientificName;
    if (sci && String(sci).trim() && String(sci).trim() !== "N/A") {
      setActiveScientificName(String(sci).trim());
    }

    const src = rawPlant.source ?? (payload.modelUsed ? `AI:${payload.modelUsed}` : null);
    if (src) {
      setThresholdSource(String(src));
    }

    const rawThresholds = rawPlant.thresholds ?? payload.thresholds;
    if (rawThresholds) {
      const normalized = normalizeThresholds(rawThresholds);
      setPlantRanges(normalized);
      const label =
        detectedName && String(detectedName).trim() !== "N/A"
          ? String(detectedName).trim()
          : "AI Plant Profile";
      setRangeBanner(
        `AI thresholds active for ${label} (${src || "AI"}): Moisture Opt ${normalized.soilMoisture.optimal.min}–${normalized.soilMoisture.optimal.max}% (Warn ${normalized.soilMoisture.warning.min}–${normalized.soilMoisture.warning.max}%) · Light Opt ${normalized.lightIntensity.optimal.min}–${normalized.lightIntensity.optimal.max} lux (Warn ${normalized.lightIntensity.warning.min}–${normalized.lightIntensity.warning.max}) · Temp Opt ${normalized.airTemperature.optimal.min}–${normalized.airTemperature.optimal.max}°C (Warn ${normalized.airTemperature.warning.min}–${normalized.airTemperature.warning.max}°C) · Humidity Opt ${normalized.airHumidity.optimal.min}–${normalized.airHumidity.optimal.max}% (Warn ${normalized.airHumidity.warning.min}–${normalized.airHumidity.warning.max}%).`
      );
    }
  }, []);

  const fetchActiveAiState = useCallback(
    async (deviceCode = DEVICE_CODE) => {
      try {
        const res = await fetch(
          `${API_BASE}/api/ImageAnalysis/active?deviceCode=${encodeURIComponent(deviceCode)}`
        );
        if (res.ok) {
          const activeData = await res.json();
          applyAiPlantState({ activePlant: activeData });
        }
      } catch {
        // Non-fatal if /active isn't reached on a given cycle
      }
    },
    [applyAiPlantState]
  );

  const loadData = useCallback(async () => {
    if (!currentUserId) return;
    try {
      const targetDeviceCode = DEVICE_CODE;
      const [sensorData, alertData] = await Promise.all([
        getSensorReadings(targetDeviceCode, 24),
        getAlerts(targetDeviceCode),
      ]);
      const normalizedRows = Array.isArray(sensorData) ? sensorData : [];
      setReadings(normalizedRows);
      setAlerts(Array.isArray(alertData) ? alertData : []);

      const newest = normalizedRows[normalizedRows.length - 1];
      const targetDevice = newest?.deviceCode || targetDeviceCode;
      await fetchActiveAiState(targetDevice);

      setError("");
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(
        `Backend offline or CORS blocked (${err.message}). Make sure SabzETech API is reachable at ${API_BASE}.`
      );
    }
  }, [currentUserId, fetchActiveAiState]);

  useEffect(() => {
    if (!currentUserId) return;
    loadData();
    if (!livePoll) return;
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, [currentUserId, livePoll, loadData]);

  if (showSplash) {
    return <SplashScreen />;
  }

  if (!user || !currentUserId) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#FAF6F0",
          color: "#14241C",
          padding: "32px 16px",
        }}
      >
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <div
            style={{
              background: "#0F291E",
              color: "#FAF6F0",
              borderRadius: "16px",
              padding: "20px",
              marginBottom: "20px",
              textAlign: "center",
              borderBottom: "4px solid #E06D53",
            }}
          >
            <div style={{ width: 110, height: 110, margin: "0 auto 10px" }}>
              <SabzETechBannerLogo />
            </div>
            <h1 style={{ margin: 0, fontSize: "1.6rem" }}>
              Sabz<span style={{ color: "#E06D53" }}>ETech</span>
            </h1>
            <p style={{ margin: "4px 0 2px", fontSize: "0.9rem", color: "#E8DFD1" }}>
              Smart Plant Monitoring Systems
            </p>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#E06D53" }}>
              Know your crop, save your yield.
            </p>
          </div>

          <AuthPanel
            apiBase={API_BASE}
            onAuthSuccess={handleAuthSuccess}
            user={user}
            onLogout={handleLogout}
          />
        </div>
      </div>
    );
  }

  const latest = readings[readings.length - 1] ?? {
    id: "--",
    deviceCode: DEVICE_CODE,
    soilMoisture: 0,
    lightIntensity: 0,
    airTemperature: 0,
    airHumidity: 0,
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setScanResult(null);
    setScanError("");
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleAnalyzeLeaf = async () => {
    if (!selectedFile) {
      setScanError("Capture or select a plant leaf photo first.");
      return;
    }

    setScanning(true);
    setScanError("");

    try {
      const formData = new FormData();
      formData.append("monitoringStationId", String(STATION_ID));
      formData.append("stationId", String(STATION_ID));
      formData.append("userId", String(currentUserId));
      formData.append("deviceCode", latest.deviceCode || DEVICE_CODE);
      formData.append("includeLiveReadings", sendLiveReadings ? "true" : "false");
      formData.append("image", selectedFile);
      formData.append("file", selectedFile);

      if (sendLiveReadings) {
        formData.append("readingId", String(latest.id ?? ""));
        formData.append("currentSoilMoisture", String(latest.soilMoisture ?? 0));
        formData.append("currentLightIntensity", String(latest.lightIntensity ?? 0));
        formData.append("currentAirTemperature", String(latest.airTemperature ?? 0));
        formData.append("currentAirHumidity", String(latest.airHumidity ?? 0));
      }

      const response = await fetch(`${API_BASE}/api/ImageAnalysis/analyze`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `HTTP ${response.status}`);
      }

      const data = await response.json();
      setScanResult(data);
      applyAiPlantState(data);

      const entry = {
        id: data.scanId ?? data.id ?? Date.now(),
        userId: currentUserId,
        commonName: data.commonName || "Detected Plant",
        scientificName: data.scientificName || "",
        plantFamily: data.plantFamily || "General",
        cultivarOrVariety: data.cultivarOrVariety || "Standard Variety",
        detectedDisease: data.detectedDisease || "Healthy / Evaluated",
        confidenceScore: data.confidenceScore ?? 0,
        scannedAt: new Date().toISOString(),
      };

      setScanHistory((prev) => {
        const next = [entry, ...prev].slice(0, 50);
        localStorage.setItem("sabzetech_scan_history", JSON.stringify(next));
        return next;
      });

      loadData();
    } catch (err) {
      setScanError(`Leaf analysis failed: ${err.message}`);
    } finally {
      setScanning(false);
    }
  };

  const soilMoisture = Number(latest.soilMoisture ?? 0);
  const lightIntensity = Number(latest.lightIntensity ?? 0);
  const airTemperature = Number(latest.airTemperature ?? 0);
  const airHumidity = Number(latest.airHumidity ?? 0);

  const moistureBadge = evaluateDynamicStatus(soilMoisture, plantRanges.soilMoisture);
  const lightBadge = evaluateDynamicStatus(lightIntensity, plantRanges.lightIntensity);
  const tempBadge = evaluateDynamicStatus(airTemperature, plantRanges.airTemperature);
  const humidityBadge = evaluateDynamicStatus(airHumidity, plantRanges.airHumidity);

  const sensorCards = [
    {
      key: "soilMoisture",
      label: `Soil Moisture (${activePlantName})`,
      valueText: soilMoisture.toFixed(1),
      unit: "%",
      badge: moistureBadge,
      meta: formatRangeSummary(plantRanges.soilMoisture, "%"),
    },
    {
      key: "lightIntensity",
      label: `Light Intensity (${activePlantName})`,
      valueText: lightIntensity.toFixed(0),
      unit: "lux",
      badge: lightBadge,
      meta: formatRangeSummary(plantRanges.lightIntensity, "lux"),
    },
    {
      key: "airTemperature",
      label: `Air Temperature (${activePlantName})`,
      valueText: airTemperature.toFixed(1),
      unit: "°C",
      badge: tempBadge,
      meta: formatRangeSummary(plantRanges.airTemperature, "°C"),
    },
    {
      key: "airHumidity",
      label: `Air Humidity (${activePlantName})`,
      valueText: airHumidity.toFixed(1),
      unit: "%",
      badge: humidityBadge,
      meta: formatRangeSummary(plantRanges.airHumidity, "%"),
    },
  ];

  const userHistoryItems = scanHistory.filter((item) => item.userId === currentUserId);

  return (
    <div className="app">
      <header className="editorial-hero">
        <div className="hero-left">
          <div className="hero-kicker">
            <span className="kicker-pill">FIELD STATION 01</span>
            <span>·</span>
            <span>{latest.deviceCode}</span>
            <span>·</span>
            <span>PLANT: {activePlantName.toUpperCase()}</span>
            <span>·</span>
            <span>PLAN: {planTier.toUpperCase()}</span>
            <span>·</span>
            <span>READING #{latest.id}</span>
          </div>

          <h1 className="hero-wordmark">
            <span className="word-forest">SABZ</span>
            <span className="word-coral">ETECH</span>
          </h1>

          <p className="hero-subtitle">
            Smart Plant Monitoring Systems · Know your crop, save your yield
            {activeScientificName ? ` · ${activePlantName} (${activeScientificName})` : ""}
            {lastUpdated && ` · Synced ${lastUpdated}`}
          </p>

          <div className="hero-controls">
            <div className="status-badge">
              <span className={`dot ${!error && readings.length > 0 ? "ok" : "err"}`} />
              {!error && readings.length > 0 ? "API Connected" : "Disconnected"}
            </div>

            <button className="btn-outline" onClick={() => setLivePoll((v) => !v)}>
              {livePoll ? "Auto-Refresh: ON (5s)" : "Auto-Refresh: OFF"}
            </button>

            <button className="btn-solid-coral" onClick={loadData}>
              Refresh Now
            </button>
          </div>
        </div>

        <div className="hero-right">
          <SabzETechBannerLogo />
        </div>
      </header>

      {error && <div className="error-box">{error}</div>}

      {rangeBanner && (
        <div
          style={{
            background: "#e8f5ec",
            color: "#17442c",
            border: "1px solid #8fd1a6",
            borderRadius: "10px",
            padding: "10px 16px",
            marginBottom: "16px",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          {rangeBanner}
        </div>
      )}

      <nav className="tabs">
        <button
          className={`tab-btn ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          Dashboard
        </button>
        <button
          className={`tab-btn ${activeTab === "scan" ? "active" : ""}`}
          onClick={() => setActiveTab("scan")}
        >
          AI Plant Scan
        </button>
        <button
          className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          Plant History ({userHistoryItems.length})
        </button>
        <button
          className={`tab-btn ${activeTab === "profile" ? "active" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          Profile &amp; Plan ({planTier})
        </button>
      </nav>

      {/* SCREEN 1: DASHBOARD */}
      {activeTab === "dashboard" && (
        <>
          <section className="telemetry-ledger" aria-label="Live Sensor Telemetry">
            {sensorCards.map((card) => (
              <div
                key={card.key}
                className={`ledger-cell sabz-led-card sabz-led-${card.badge.type}`}
              >
                <div className="ledger-top">
                  <span className="ledger-label">{card.label}</span>
                  <span className={`pill sabz-led-pill sabz-led-${card.badge.type}`}>
                    <span className="sabz-led-bulb" aria-hidden="true" />
                    {card.badge.text}
                  </span>
                </div>
                <div className="ledger-val">
                  {card.valueText}
                  <small>{card.unit}</small>
                </div>
                <div className="ledger-meta">{card.meta}</div>
              </div>
            ))}
          </section>

          <section className="workbench-grid" style={{ gridTemplateColumns: "1fr" }}>
            <div className="workbench-main">
              <div className="panel">
                <div className="panel-header">
                  <h2>Live Sensor Trends (Last 20 Readings)</h2>
                  <span className="panel-tag">TELEMETRY STREAM</span>
                </div>
                <TrendChart readings={readings} />
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h2>Recent Threshold &amp; AI Alerts</h2>
                  <span className="panel-tag coral">{alerts.length} ACTIVE</span>
                </div>
                <div className="alerts-list">
                  {alerts.length === 0 ? (
                    <div className="empty-box">No alerts triggered for your claimed devices.</div>
                  ) : (
                    alerts.slice(0, 8).map((a, idx) => (
                      <div
                        key={a.alertId ?? a.id ?? idx}
                        className={`alert-card ${(a.severity ?? "").toLowerCase() === "critical" || (a.severity ?? "").toLowerCase() === "high" ? "critical" : ""}`}
                      >
                        <div className="alert-title-row">
                          <strong>{a.type ?? a.alertType ?? a.sensorType ?? "Threshold Alert"}</strong>
                          {a.severity && <span className="alert-sev">{a.severity}</span>}
                        </div>
                        <div>{a.message ?? a.description ?? "Sensor value exceeded safe range."}</div>
                        {(a.createdAt || a.triggeredAt) && (
                          <div className="alert-meta">
                            {new Date(a.createdAt ?? a.triggeredAt).toLocaleString()}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h2>Database Telemetry History (dbo.SensorReadings)</h2>
                  <span className="panel-tag">{readings.length} ROWS</span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Reading ID</th>
                        <th>Device</th>
                        <th>Soil Moisture</th>
                        <th>Light (lux)</th>
                        <th>Temperature</th>
                        <th>Humidity</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {readings
                        .slice()
                        .reverse()
                        .map((r) => (
                          <tr key={r.id}>
                            <td>#{r.id}</td>
                            <td>{r.deviceCode || DEVICE_CODE}</td>
                            <td>{Number(r.soilMoisture ?? 0).toFixed(1)}%</td>
                            <td>{Number(r.lightIntensity ?? 0).toFixed(1)}</td>
                            <td>{Number(r.airTemperature ?? 0).toFixed(1)}°C</td>
                            <td>{Number(r.airHumidity ?? 0).toFixed(1)}%</td>
                            <td>
                              {r.timeLabel ||
                                (r.timestamp
                                  ? new Date(r.timestamp).toLocaleTimeString()
                                  : "—")}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* SCREEN 2: DEDICATED AI PLANT SCAN SCREEN */}
      {activeTab === "scan" && (
        <section className="panel scanner-panel" style={{ maxWidth: 820, margin: "0 auto" }}>
          <div className="panel-header">
            <h2>AI Plant Pathology &amp; Species Scanner</h2>
            <span className="panel-tag">VISION + SENSOR FUSION</span>
          </div>

          <p className="scanner-desc">
            Capture a field leaf photo or upload an image. Toggle whether to send current ESP32 readings to AI for deeper context, species family/variety, habitat/environment details, and trajectory forecasting.
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              background: sendLiveReadings ? "rgba(38, 65, 52, 0.08)" : "rgba(0, 0, 0, 0.04)",
              border: "1px solid rgba(38, 65, 52, 0.22)",
              borderRadius: "8px",
              padding: "8px 12px",
              marginBottom: "12px",
              fontSize: "0.82rem",
            }}
          >
            <div>
              <strong>Send Current Readings to AI?</strong>
              <div style={{ fontSize: "0.75rem", color: "#4a5550" }}>
                {sendLiveReadings
                  ? `Attached (#${latest.id}): ${soilMoisture.toFixed(1)}% soil · ${lightIntensity.toFixed(0)} lux · ${airTemperature.toFixed(1)}°C · ${airHumidity.toFixed(1)}% RH`
                  : "Photo-only mode (live sensor numbers not sent)"}
              </div>
            </div>
            <button
              type="button"
              className={sendLiveReadings ? "btn-solid-forest" : "btn-outline"}
              style={{ padding: "6px 10px", fontSize: "0.78rem", whiteSpace: "nowrap" }}
              onClick={() => setSendLiveReadings((v) => !v)}
            >
              {sendLiveReadings ? "Readings: ON" : "Readings: OFF"}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />

          <div
            className="scanner-dropzone"
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
          >
            {previewUrl ? (
              <img src={previewUrl} alt="Captured leaf preview" className="leaf-preview" />
            ) : (
              <div className="dropzone-placeholder">
                <div className="dropzone-circle">+</div>
                <strong>Capture or Select Leaf Photo</strong>
                <span>Opens rear camera on mobile · JPG / PNG</span>
              </div>
            )}
          </div>

          <div className="scanner-actions">
            <button
              type="button"
              className="btn-outline"
              onClick={() => fileInputRef.current?.click()}
            >
              {previewUrl ? "Retake Photo" : "Choose Photo"}
            </button>

            <button
              type="button"
              className="btn-solid-forest"
              disabled={!selectedFile || scanning}
              onClick={handleAnalyzeLeaf}
            >
              {scanning ? "Analyzing Leaf..." : "Run AI Diagnosis"}
            </button>
          </div>

          {scanError && <div className="error-box" style={{ marginTop: 14 }}>{scanError}</div>}

          {scanResult && (
            <div className="diagnosis-card">
              <div className="diagnosis-header">
                <span className="diagnosis-label">BOTANICAL &amp; HEALTH REPORT</span>
                <span className="confidence-pill">
                  {Math.round((scanResult.confidenceScore ?? 0) * 100)}% AI CERTAINTY
                </span>
              </div>

              <div
                style={{
                  background: "rgba(38, 65, 52, 0.08)",
                  borderLeft: "3px solid #264134",
                  padding: "10px 12px",
                  borderRadius: "6px",
                  marginBottom: "12px",
                  fontSize: "0.92rem",
                }}
              >
                <div>
                  <strong>Identified Species:</strong>{" "}
                  {scanResult.commonName || "Unknown Plant"}
                  {scanResult.scientificName ? ` (${scanResult.scientificName})` : ""}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong>Condition / Diagnosis:</strong>{" "}
                  {scanResult.detectedDisease || "Healthy / Evaluated"}
                </div>
                {scanResult.recommendation && (
                  <div style={{ marginTop: 4 }}>
                    <strong>Care Recommendation:</strong> {scanResult.recommendation}
                  </div>
                )}
              </div>

              <div className="diagnosis-grid">
                <div>
                  <strong>Plant Family</strong>
                  <span>{scanResult.plantFamily || "General"}</span>
                </div>
                <div>
                  <strong>Cultivar / Variety</strong>
                  <span>{scanResult.cultivarOrVariety || "Standard Variety"}</span>
                </div>
                <div>
                  <strong>Threshold Source</strong>
                  <span>{thresholdSource}</span>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* SCREEN 3: PLANT SCAN HISTORY */}
      {activeTab === "history" && (
        <section className="panel" style={{ maxWidth: 820, margin: "0 auto" }}>
          <div className="panel-header">
            <h2>Saved AI Leaf Scan History</h2>
            <span className="panel-tag">{userHistoryItems.length} SCANS</span>
          </div>

          {userHistoryItems.length === 0 ? (
            <div className="empty-box">No leaf scans recorded yet for this account.</div>
          ) : (
            <div className="alerts-list">
              {userHistoryItems.map((item) => (
                <div key={item.id} className="alert-card">
                  <div className="alert-title-row">
                    <strong>
                      {item.commonName}
                      {item.scientificName ? ` (${item.scientificName})` : ""}
                    </strong>
                    <span className="alert-sev">
                      {Math.round((item.confidenceScore ?? 0) * 100)}%
                    </span>
                  </div>
                  <div>
                    <strong>Status:</strong> {item.detectedDisease} · <strong>Family:</strong>{" "}
                    {item.plantFamily}
                  </div>
                  {item.scannedAt && (
                    <div className="alert-meta">
                      {new Date(item.scannedAt).toLocaleString()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SCREEN 4: PROFILE, DEVICE CLAIM & EASYPAISA PLAN */}
      {activeTab === "profile" && (
        <section
          className="workbench-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}
        >
          <div className="panel">
            <div className="panel-header">
              <h2>Account &amp; Device Binding</h2>
              <span className="panel-tag">{planTier.toUpperCase()}</span>
            </div>
            <p style={{ margin: "0 0 8px" }}>
              <strong>User:</strong> {user.fullname || user.fullName || user.email || `User #${currentUserId}`}
            </p>
            <p style={{ margin: "0 0 14px" }}>
              <strong>Active Device:</strong> {latest.deviceCode || DEVICE_CODE} ·{" "}
              <strong>API Base:</strong> {API_BASE}
            </p>

            <ClaimDevicePanel
              apiBase={API_BASE}
              userId={currentUserId}
              onClaimSuccess={loadData}
            />

            <div style={{ marginTop: 16 }}>
              <button type="button" className="btn-outline" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2>EasyPaisa Plan &amp; Ledger</h2>
              <span className="panel-tag coral">PKR</span>
            </div>
            <EasyPaisaCheckout
              apiBase={API_BASE}
              userId={currentUserId}
              monitoringStationId={STATION_ID}
              currentPlan={planTier}
              onPlanUpgraded={handleUpgradePlan}
            />
          </div>
        </section>
      )}
    </div>
  );
}
