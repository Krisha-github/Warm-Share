/**
 * api.js — the ONLY file that calls fetch() / talks to the backend.
 *
 * Toggle: set VITE_USE_MOCK=true in .env for local development.
 * Auth: every real request gets Authorization: Bearer <idToken>.
 *       Call setAuthToken(token) from AuthContext after sign-in.
 *       Token is NEVER logged or stored here — the Auth library owns it.
 */
import {
  mockDonations,
  mockRequests,
  mockAllocation,
  mockDeliveries,
  mockWeather,
  mockNGOs,
  mockSummary,
} from '../mock/data';

import {
  adaptDonation,
  adaptRequest,
  adaptAllocation,
  adaptDelivery,
  adaptWeatherRecord,
  adaptNGO,
  adaptSummary,
} from './adapters';

// ── Configuration ──────────────────────────────────────────────────────────
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const BASE_URL  = import.meta.env.VITE_API_URL ?? '';
const mockCreatedDonations = [];
const mockCreatedRequests = [];
const mockDeliveryStatuses = new Map();
let mockNgoProfile = {
  ngo_id: 'n1',
  name: 'Guwahati Relief Trust',
  phone: '',
  address_fields: {
    street: '1 Relief Centre Road',
    locality: 'Central',
    city: 'Guwahati',
    district: 'Kamrup',
    state: 'Assam',
    pincode: '781001',
  },
};

function saveMockNGOProfile(body) {
  const { address, ...profile } = body;
  mockNgoProfile = {
    ...mockNgoProfile,
    ...profile,
    address_fields: { ...address },
    district: address?.district ?? '',
    ngo_id: 'n1',
  };
}

// Token holder — set by AuthContext after sign-in, cleared on sign-out.
// Never put the token in a URL, localStorage, or console.log.
let _idToken = null;
export function setAuthToken(token) { _idToken = token ?? null; }
export function clearAuthToken()    { _idToken = null; }

// ── HTTP helper ────────────────────────────────────────────────────────────
async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (_idToken) headers['Authorization'] = `Bearer ${_idToken}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearAuthToken();
    window.dispatchEvent(new Event('auth:expired'));
    throw new Error('Session expired — please sign in again');
  }
  if (res.status === 403) {
    throw new Error('You do not have permission to perform this action');
  }
  if (!res.ok) {
    let msg = `API error ${res.status}`;
    try { const j = await res.json(); msg = j.error ?? msg; } catch (_) {}
    throw new Error(msg);
  }
  return res.json();
}

const delay = (data, ms = 350) =>
  new Promise(resolve => setTimeout(() => resolve(data), ms));

// ── API surface ────────────────────────────────────────────────────────────
export const api = {
  // ── Donations ─────────────────────────────────────────────────────────
  getDonations: () =>
    USE_MOCK
      ? delay(mockDonations.map(adaptDonation))
      : request('/donations').then(list => list.map(adaptDonation)),

  getDonationsMine: () =>
    USE_MOCK
      ? delay([...mockDonations, ...mockCreatedDonations].map(adaptDonation))
      : request('/donations/mine').then(list => list.map(adaptDonation)),

  createDonation: (body) =>
    USE_MOCK
      ? (() => {
          const pledgeId = `mock-pledge-${Date.now()}`;
          const donations = Object.entries(body.items)
            .filter(([, quantity]) => quantity > 0)
            .map(([resource, quantity], index) => ({
              donation_id: `${pledgeId}-${index + 1}`,
              pledge_id: pledgeId,
              donor_id: 'd1',
              donor_name: body.name,
              resource,
              pledged_quantity: quantity,
              status: 'PLEDGED',
              created_at: new Date().toISOString(),
              outcomes: [],
            }));
          mockCreatedDonations.push(...donations);
          return delay({ pledge_id: pledgeId, donations: donations.map(adaptDonation) });
        })()
      : request('/donations', { method: 'POST', body: JSON.stringify(body) })
          .then(result => ({
            pledgeId: result.pledge_id,
            donations: (result.donations ?? []).map(adaptDonation),
          })),

  // ── Requests ──────────────────────────────────────────────────────────
  getRequests: () =>
    USE_MOCK
      ? delay([...mockRequests, ...mockCreatedRequests].map(adaptRequest))
      : request('/requests').then(list => list.map(adaptRequest)),

  createRequest: (body) =>
    USE_MOCK
      ? (() => {
          const requests = Object.entries(body.items)
            .filter(([, item]) => item.requested_quantity > 0)
            .map(([resource, item], index) => ({
              request_id: `mock-request-${Date.now()}-${index}`,
              ngo_id: 'n1',
              resource,
              requested_quantity: item.requested_quantity,
              current_stock: item.current_stock,
              people_affected: body.people_affected,
              status: 'OPEN',
              created_at: new Date().toISOString(),
            }));
          mockCreatedRequests.push(...requests);
          return delay(requests.map(adaptRequest));
        })()
      : request('/requests', { method: 'POST', body: JSON.stringify(body) })
          .then(list => list.map(adaptRequest)),

  getNGOMe: () =>
    USE_MOCK ? delay({ ...mockNgoProfile }) : request('/ngos/me'),

  createNGOProfile: (body) =>
    USE_MOCK
      ? (() => {
          saveMockNGOProfile(body);
          return delay({ ...mockNgoProfile });
        })()
      : request('/ngos', { method: 'POST', body: JSON.stringify(body) }),

  updateNGOMe: (body) =>
    USE_MOCK
      ? (() => {
          saveMockNGOProfile(body);
          return delay({ ...mockNgoProfile });
        })()
      : request('/ngos/me', { method: 'PUT', body: JSON.stringify(body) }),

  // ── Allocation ────────────────────────────────────────────────────────
  getAllocation: (batchId = 'latest') =>
    USE_MOCK
      ? delay(adaptAllocation(mockAllocation))
      : request(batchId === 'latest' ? '/allocation/latest' : `/allocation/${batchId}`)
          .then(adaptAllocation),

  runAllocation: () =>
    USE_MOCK
      ? delay(adaptAllocation({ ...mockAllocation, status: 'PENDING_ADMIN_APPROVAL' }), 1200)
      : request('/allocation/run', { method: 'POST' }).then(adaptAllocation),

  // Phase 3: renamed confirm → approve to match backend contract
  confirmAllocation: (batchId) =>
    USE_MOCK
      ? delay({ batchId, status: 'approved' })
      : request(`/allocation/${batchId}/approve`, { method: 'POST' }),

  // ── Deliveries ────────────────────────────────────────────────────────
  getDeliveries: () =>
    USE_MOCK
      ? delay(mockDeliveries.map(delivery => adaptDelivery({
          ...delivery,
          status: mockDeliveryStatuses.get(delivery.delivery_id) ?? delivery.status,
        })))
      : request('/deliveries').then(list => list.map(adaptDelivery)),

  updateDeliveryStatus: (deliveryId, status) =>
    USE_MOCK
      ? (() => {
          mockDeliveryStatuses.set(deliveryId, status);
          return delay(adaptDelivery({
            ...mockDeliveries.find(delivery => delivery.delivery_id === deliveryId),
            delivery_id: deliveryId,
            status,
          }));
        })()
      : request(`/deliveries/${deliveryId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }).then(adaptDelivery),

  receiveDonation: (donationId, receivedQuantity) =>
    USE_MOCK
      ? delay({
          donation_id: donationId,
          status: 'RECEIVED',
          received_quantity: receivedQuantity,
          remaining_quantity: receivedQuantity,
        })
      : request(`/donations/${donationId}/receive`, {
          method: 'PATCH',
          body: JSON.stringify({ received_quantity: receivedQuantity }),
        }),

  // ── Weather ───────────────────────────────────────────────────────────
  getWeather: () =>
    USE_MOCK
      ? delay(mockWeather.zones.map(z => {
          const ngo = mockNGOs.find(n => n.ngoId === z.ngoId) ?? {};
          return adaptWeatherRecord({
            ngo_id: z.ngoId,
            ngo_name: ngo.name ?? '',
            district: ngo.district ?? '',
            latitude: ngo.lat ?? 0,
            longitude: ngo.lng ?? 0,
            min_temp_c:    z.condition === 'cold' ? 6  : 22,
            total_rain_mm: z.condition === 'rain' ? 42 : 1,
            alert_level:   z.condition === 'cold' ? 'HIGH' : z.condition === 'rain' ? 'HIGH' : 'LOW',
            scores: {
              blankets:          z.condition === 'cold' ? 0.9 : 0.1,
              warm_clothes:      z.condition === 'cold' ? 0.9 : 0.1,
              tarpaulin_sheets:  z.condition === 'rain' ? 0.85 : 0.1,
            },
            fetched_at: mockWeather.updatedAt,
            condition: z.condition,
          });
        }))
      : request('/weather').then(list => list.map(adaptWeatherRecord)),

  // ── NGOs (Admin map / relief feed) ───────────────────────────────────
  getNGOs: () =>
    USE_MOCK
      ? delay(mockNGOs.map(adaptNGO))
      : request('/ngos').then(list => list.map(adaptNGO)),

  // ── Summary (replaces /impact) ────────────────────────────────────────
  getSummary: () =>
    USE_MOCK
      ? delay(adaptSummary(mockSummary))
      : request('/admin/summary').then(adaptSummary),

  // ── Relief feed (live map) ────────────────────────────────────────────
  getReliefFeed: () =>
    USE_MOCK
      ? delay(mockDeliveries.map(adaptDelivery))
      : request('/relief-feed').then(list => list.map(adaptDelivery)),
};
