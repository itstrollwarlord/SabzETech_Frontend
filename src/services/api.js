export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : "https://sabzetech-pk.runasp.net")
).replace(/\/+$/, "");

export const DEVICE_CODE = "ESP32-FIELD-01";
export const STATION_ID = 2;

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

async function postJson(path, payload) {
  return requestJson(path, {
    method: "POST",
    headers: {
      accept: "*/*",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function getSensorReadings(deviceCode = DEVICE_CODE, hours = 24) {
  const targetCode = deviceCode || DEVICE_CODE;
  const { ok, status, data } = await requestJson(
    `/api/SensorReadings/history/${encodeURIComponent(targetCode)}?hours=${encodeURIComponent(hours)}`
  );
  if (!ok) {
    throw new Error(`Readings fetch failed: HTTP ${status}`);
  }
  return Array.isArray(data) ? data : Array.isArray(data?.readings) ? data.readings : [];
}

export const getReadingHistory = getSensorReadings;

export async function getDeviceStatus(deviceCode = DEVICE_CODE) {
  const targetCode = deviceCode || DEVICE_CODE;
  const { ok, status, data } = await requestJson(
    `/api/Devices/active?deviceCode=${encodeURIComponent(targetCode)}`
  );
  if (!ok) {
    throw new Error(`Device status fetch failed: HTTP ${status}`);
  }
  return data ?? {};
}

export async function getAlerts(deviceCode = DEVICE_CODE) {
  const targetCode = deviceCode || DEVICE_CODE;
  const { ok, status, data } = await requestJson(
    `/api/Alerts?deviceCode=${encodeURIComponent(targetCode)}`
  );
  if (!ok) {
    throw new Error(`Alerts fetch failed: HTTP ${status}`);
  }
  return Array.isArray(data) ? data : Array.isArray(data?.alerts) ? data.alerts : [];
}

export async function analyzeLeafPhoto(
  file,
  { stationId = STATION_ID, deviceCode = DEVICE_CODE } = {}
) {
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

export function registerUser(payload) {
  return postJson("/api/Auth/register", payload);
}

export function loginUser(payload) {
  return postJson("/api/Auth/login", payload);
}

export function claimDevice(payload) {
  return postJson("/api/Devices/claim", payload);
}

export async function submitEasyPaisaPayment(payload) {
  return postJson("/api/Payments/easypaisa/submit", payload);
}

export const payEasyPaisaDummy = submitEasyPaisaPayment;

export async function verifyEasyPaisaPayment(transactionId) {
  return requestJson(`/api/Payments/easypaisa/${Number(transactionId)}/verify`, {
    method: "POST",
    headers: { accept: "*/*" },
  });
}

export async function getEasyPaisaLedger() {
  return requestJson("/api/Payments/easypaisa/ledger", {
    headers: { accept: "*/*" },
  });
}
