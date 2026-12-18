export default function AiPlantConditionCard({ scan, telemetry }) {
  if (!scan) return null;

  const rawStatus = String(
    scan.condition || scan.status || scan.healthStatus || "WARNING"
  ).toUpperCase();

  const condition =
    rawStatus.includes("CRIT") || rawStatus.includes("SEVERE")
      ? "CRITICAL"
      : rawStatus.includes("HEALTH") || rawStatus.includes("GOOD")
        ? "HEALTHY"
        : "WARNING";

  const statusClass =
    condition === "HEALTHY"
      ? "ai-condition-healthy"
      : condition === "CRITICAL"
        ? "ai-condition-critical"
        : "ai-condition-warning";

  const statusLabel =
    condition === "CRITICAL"
      ? "WARNING IN WARNING · CRITICAL CONDITION"
      : condition === "HEALTHY"
        ? "CONDITION: HEALTHY"
        : "CONDITION: WARNING";

  const targets = {
    soilMoisture:
      scan.targets?.soilMoisture ||
      scan.requirements?.soilMoisture ||
      scan.targetSoilMoisture ||
      "55–70%",
    climate:
      scan.targets?.climate ||
      scan.requirements?.climate ||
      scan.targetClimate ||
      "22–28°C · 55–70% RH",
    light:
      scan.targets?.light ||
      scan.requirements?.light ||
      scan.targetLight ||
      "6,000–15,000 lux",
    water:
      scan.targets?.water ||
      scan.requirements?.water ||
      scan.targetWater ||
      "Balanced relay schedule",
  };

  const actual = {
    soilMoisture:
      scan.actual?.soilMoisture ||
      scan.current?.soilMoisture ||
      (telemetry?.soilMoisture != null ? `${telemetry.soilMoisture}%` : "—"),
    climate:
      scan.actual?.climate ||
      scan.current?.climate ||
      (telemetry?.temperature != null || telemetry?.humidity != null
        ? `${telemetry?.temperature ?? "—"}°C · ${telemetry?.humidity ?? "—"}% RH`
        : "—"),
    light:
      scan.actual?.light ||
      scan.current?.light ||
      (telemetry?.lux != null ? `${telemetry.lux} lux` : "—"),
    water:
      scan.actual?.water ||
      scan.current?.water ||
      telemetry?.pumpStatus ||
      "ESP32-FIELD-01 (Station #2)",
  };

  const issues = Array.isArray(scan.issues) && scan.issues.length > 0
    ? scan.issues
    : Array.isArray(scan.recommendations) && scan.recommendations.length > 0
      ? scan.recommendations
      : scan.summary || scan.analysis || scan.details
        ? [scan.summary || scan.analysis || scan.details]
        : ["No critical mismatches detected against current targets."];

  return (
    <section
      className="ai-scan-card"
      aria-label="AI Plant Condition Report"
    >
      <div className={`ai-condition-banner ${statusClass}`}>
        <div className="ai-condition-kicker">{statusLabel}</div>
        <h3 className="ai-condition-title">
          {scan.plantName || scan.cropName || "Monitored Plant"} —{" "}
          {scan.headline || scan.verdict || "AI Health & Telemetry Assessment"}
        </h3>
      </div>

      <div className="ai-comparison-grid">
        <div className="ai-spec-box">
          <h4>Plant Requirements (Target)</h4>
          <p><strong>Soil Moisture:</strong> {targets.soilMoisture}</p>
          <p><strong>Temp / Humidity:</strong> {targets.climate}</p>
          <p><strong>Light (BH1750):</strong> {targets.light}</p>
          <p><strong>Watering / Relay:</strong> {targets.water}</p>
        </div>

        <div className="ai-spec-box">
          <h4>Currently Getting (Live / Scan)</h4>
          <p><strong>Soil Moisture:</strong> {actual.soilMoisture}</p>
          <p><strong>Temp / Humidity:</strong> {actual.climate}</p>
          <p><strong>Light (BH1750):</strong> {actual.light}</p>
          <p><strong>Water / Pump:</strong> {actual.water}</p>
        </div>
      </div>

      <div className="ai-issues-box">
        <h4>Detected Issues &amp; Required Action</h4>
        <ul>
          {issues.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
