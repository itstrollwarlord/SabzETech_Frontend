export const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://sabzetech-pk.runasp.net";


export const DEVICE_CODE = "ESP32-FIELD-01";

export async function getSensorReadings(deviceCode = DEVICE_CODE, hours = 24) {
  const res = await fetch(
    `${API_BASE}/api/SensorReadings/history/${encodeURIComponent(deviceCode)}?hours=${hours}`
  );
  if (!res.ok) {
    throw new Error(`Readings fetch failed: HTTP ${res.status}`);
  }
  return res.json();
}

export const getReadingHistory = getSensorReadings;

export async function getAlerts(deviceCode = DEVICE_CODE) {
  const res = await fetch(
    `${API_BASE}/api/Alerts?deviceCode=${encodeURIComponent(deviceCode)}`
  );
  if (!res.ok) {
    throw new Error(`Alerts fetch failed: HTTP ${res.status}`);
  }
  return res.json();
}

export async function analyzeLeafPhoto(file, { stationId = 1, deviceCode = DEVICE_CODE } = {}) {
  const formData = new FormData();
  formData.append("monitoringStationId", String(stationId));
  formData.append("stationId", String(stationId));
  formData.append("deviceCode", deviceCode);
  formData.append("image", file);
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/api/ImageAnalysis/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(`HTTP ${res.status}${bodyText ? `: ${bodyText}` : ""}`);
  }

  return res.json();
}