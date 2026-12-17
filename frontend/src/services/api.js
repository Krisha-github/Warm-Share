import {
  mockDonations,
  mockRequests,
  mockAllocation,
  mockDeliveries,
  mockWeather,
  mockImpact,
} from "../mock/data";

// ─── Toggle this one flag when the backend is deployed ───────────────────────
const USE_MOCK = true;
const BASE_URL = import.meta.env.VITE_API_URL;
// ─────────────────────────────────────────────────────────────────────────────

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`);
  return res.json();
}

// Simulates network latency so UI loading states are exercised during dev
const delay = (data, ms = 300) =>
  new Promise((resolve) => setTimeout(() => resolve(data), ms));

export const api = {
  // Donations
  getDonations: () =>
    USE_MOCK ? delay(mockDonations) : request("/donations"),

  createDonation: (body) =>
    USE_MOCK
      ? delay({ donationId: "don_" + Date.now(), status: "pledged", ...body })
      : request("/donations", { method: "POST", body: JSON.stringify(body) }),

  // Requests
  getRequests: () =>
    USE_MOCK ? delay(mockRequests) : request("/requests"),

  createRequest: (body) =>
    USE_MOCK
      ? delay({ requestId: "req_" + Date.now(), ...body })
      : request("/requests", { method: "POST", body: JSON.stringify(body) }),

  // Allocation
  getAllocation: (batchId = "latest") =>
    USE_MOCK ? delay(mockAllocation) : request(`/allocation/${batchId}`),

  confirmAllocation: (batchId) =>
    USE_MOCK
      ? delay({ batchId, status: "confirmed" })
      : request(`/allocation/${batchId}/confirm`, { method: "POST" }),

  // Deliveries
  getDeliveries: () =>
    USE_MOCK ? delay(mockDeliveries) : request("/deliveries"),

  updateDeliveryStatus: (deliveryId, status) =>
    USE_MOCK
      ? delay({ deliveryId, status })
      : request(`/deliveries/${deliveryId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),

  // Weather
  getWeather: () =>
    USE_MOCK ? delay(mockWeather) : request("/weather"),

  // Impact
  getImpact: () =>
    USE_MOCK ? delay(mockImpact) : request("/impact"),
};
