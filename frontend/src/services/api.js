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
  mockWarehouses,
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
const COGNITO_CONFIGURED = Boolean(
  import.meta.env.VITE_COGNITO_USER_POOL_ID && import.meta.env.VITE_COGNITO_CLIENT_ID,
);
const LOCAL_MOCK_MODE = import.meta.env.VITE_USE_MOCK === 'true' && !COGNITO_CONFIGURED;
const BASE_URL  = import.meta.env.VITE_API_URL ?? '';
const mockCreatedDonations = [];
const mockCreatedRequests = [];
const mockDeliveryStatuses = new Map();
const mockGeneratedDeliveries = [];
let mockLatestAllocation = mockAllocation;
let _demoSession = null;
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

function listMockDeliveries() {
  return [...mockDeliveries, ...mockGeneratedDeliveries].map(delivery => ({
    ...delivery,
    status: mockDeliveryStatuses.get(delivery.delivery_id) ?? delivery.status,
  }));
}

function useMockData() {
  return LOCAL_MOCK_MODE || Boolean(_demoSession);
}

function visibleMockDonations(donations) {
  if (!_demoSession) return donations;
  return _demoSession.role === 'Donor'
    ? donations.filter(donation => donation.donor_id === _demoSession.userId)
    : [];
}

function visibleMockRequests(requests) {
  if (!_demoSession) return requests;
  return _demoSession.role === 'Admin'
    ? requests
    : _demoSession.role === 'NGO'
      ? requests.filter(request => request.ngo_id === _demoSession.userId)
      : [];
}

function visibleMockDeliveries(deliveries) {
  if (!_demoSession) return deliveries;
  if (_demoSession.role === 'Admin') return deliveries;
  if (_demoSession.role === 'NGO') {
    return deliveries.filter(delivery => delivery.ngo_id === _demoSession.userId);
  }
  if (_demoSession.role === 'WarehouseOperator') {
    return deliveries.filter(delivery => delivery.warehouse_id === _demoSession.userId);
  }
  return [];
}

// Token holder — set by AuthContext after sign-in, cleared on sign-out.
// Never put the token in a URL, localStorage, or console.log.
let _idToken = null;
export function setAuthToken(token) {
  _demoSession = null;
  _idToken = token ?? null;
}
export function setApiDemoSession(session) {
  _idToken = null;
  _demoSession = session?.demo
    ? { role: session.role, userId: session.userId }
    : null;
}
export function clearAuthToken() {
  _idToken = null;
  _demoSession = null;
}

// ── HTTP helper ────────────────────────────────────────────────────────────
async function request(path, options = {}) {
  if (useMockData()) {
    throw new Error('Backend requests are disabled in demo and local mock modes.');
  }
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
    useMockData()
      ? delay((_demoSession?.role === 'Admin' || !_demoSession
        ? mockDonations
        : []).map(adaptDonation))
      : request('/donations').then(list => list.map(adaptDonation)),

  getDonationsMine: () =>
    useMockData()
      ? delay(visibleMockDonations([...mockDonations, ...mockCreatedDonations]).map(adaptDonation))
      : request('/donations/mine').then(list => list.map(adaptDonation)),

  createDonation: (body) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'Donor') {
            return Promise.reject(new Error('Only a donor demo session can create donations.'));
          }
          const pledgeId = `mock-pledge-${Date.now()}`;
          const donations = Object.entries(body.items)
            .filter(([, quantity]) => quantity > 0)
            .map(([resource, quantity], index) => ({
              donation_id: `${pledgeId}-${index + 1}`,
              pledge_id: pledgeId,
              donor_id: _demoSession?.userId ?? 'd1',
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
    useMockData()
      ? delay(visibleMockRequests([...mockRequests, ...mockCreatedRequests]).map(adaptRequest))
      : request('/requests').then(list => list.map(adaptRequest)),

  createRequest: (body) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'NGO') {
            return Promise.reject(new Error('Only an NGO demo session can create requests.'));
          }
          const requests = Object.entries(body.items)
            .filter(([, item]) => item.requested_quantity > 0)
            .map(([resource, item], index) => ({
              request_id: `mock-request-${Date.now()}-${index}`,
              ngo_id: _demoSession?.userId ?? 'n1',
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
    useMockData()
      ? _demoSession && _demoSession.role !== 'NGO'
        ? Promise.reject(new Error('NGO profile is not available in this demo role.'))
        : delay({ ...mockNgoProfile })
      : request('/ngos/me'),

  createNGOProfile: (body) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'NGO') {
            return Promise.reject(new Error('Only an NGO demo session can save an NGO profile.'));
          }
          saveMockNGOProfile(body);
          return delay({ ...mockNgoProfile });
        })()
      : request('/ngos', { method: 'POST', body: JSON.stringify(body) }),

  updateNGOMe: (body) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'NGO') {
            return Promise.reject(new Error('Only an NGO demo session can update an NGO profile.'));
          }
          saveMockNGOProfile(body);
          return delay({ ...mockNgoProfile });
        })()
      : request('/ngos/me', { method: 'PUT', body: JSON.stringify(body) }),

  // ── Allocation ────────────────────────────────────────────────────────
  getAllocation: (batchId = 'latest') =>
    useMockData()
      ? (() => {
          const batch = batchId === 'latest'
            ? mockLatestAllocation
            : mockLatestAllocation.batch_id === batchId ? mockLatestAllocation : null;
          if (!batch) return Promise.reject(new Error('Allocation batch not found'));
          const allocation = adaptAllocation(batch);
          if (_demoSession && !['Admin', 'NGO'].includes(_demoSession.role)) {
            return Promise.reject(new Error('Allocations are not available in this demo role.'));
          }
          return delay(_demoSession?.role === 'NGO'
            ? {
                ...allocation,
                allocations: allocation.allocations.filter(item => item.ngoId === _demoSession.userId),
                unmetDemand: allocation.unmetDemand.filter(item => item.ngoId === _demoSession.userId),
              }
            : allocation);
        })()
      : request(batchId === 'latest' ? '/allocation/latest' : `/allocation/${batchId}`)
          .then(adaptAllocation),

  runAllocation: () =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'Admin') {
            return Promise.reject(new Error('Only an admin demo session can run allocation.'));
          }
          mockLatestAllocation = {
            ...mockAllocation,
            batch_id: `mock-batch-${Date.now()}`,
            status: 'PENDING_ADMIN_APPROVAL',
            created_at: new Date().toISOString(),
          };
          return delay(adaptAllocation(mockLatestAllocation), 2100);
        })()
      : request('/allocation/run', { method: 'POST' }).then(adaptAllocation),

  // Phase 3: renamed confirm → approve to match backend contract
  confirmAllocation: (batchId) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'Admin') {
            return Promise.reject(new Error('Only an admin demo session can approve allocation.'));
          }
          if (mockLatestAllocation.batch_id !== batchId) {
            return Promise.reject(new Error('Allocation batch not found'));
          }
          if (mockLatestAllocation.status === 'APPROVED') {
            return Promise.reject(new Error('Allocation has already been approved'));
          }
          mockLatestAllocation = { ...mockLatestAllocation, status: 'APPROVED' };
          mockGeneratedDeliveries.push(
            ...mockLatestAllocation.allocations.map((allocation, index) => ({
              delivery_id: `${batchId}-delivery-${index + 1}`,
              batch_id: batchId,
              warehouse_id: allocation.warehouse_id,
              warehouse_name: allocation.warehouse_name,
              ngo_id: allocation.ngo_id,
              ngo_name: allocation.ngo_name,
              resource: allocation.resource,
              quantity: allocation.allocated_quantity,
              status: 'READY_FOR_DISPATCH',
              created_at: new Date().toISOString(),
            })),
          );
          return delay({ batch_id: batchId, status: 'APPROVED' });
        })()
      : request(`/allocation/${batchId}/approve`, { method: 'POST' }),

  // ── Deliveries ────────────────────────────────────────────────────────
  getDeliveries: () =>
    useMockData()
      ? delay(visibleMockDeliveries(listMockDeliveries()).map(adaptDelivery))
      : request('/deliveries').then(list => list.map(adaptDelivery)),

  updateDeliveryStatus: (deliveryId, status) =>
    useMockData()
      ? (() => {
          const delivery = listMockDeliveries().find(item => item.delivery_id === deliveryId);
          if (!delivery) return Promise.reject(new Error('Delivery not found'));
          if (_demoSession?.role === 'NGO'
            && (status !== 'DELIVERED' || delivery.ngo_id !== _demoSession.userId)) {
            return Promise.reject(new Error('This NGO demo can only confirm its own deliveries.'));
          }
          if (_demoSession?.role === 'WarehouseOperator'
            && (status !== 'DISPATCHED' || delivery.warehouse_id !== _demoSession.userId)) {
            return Promise.reject(new Error('This warehouse demo can only dispatch its own deliveries.'));
          }
          if (_demoSession && !['Admin', 'NGO', 'WarehouseOperator'].includes(_demoSession.role)) {
            return Promise.reject(new Error('This demo role cannot update delivery status.'));
          }
          mockDeliveryStatuses.set(deliveryId, status);
          return delay(adaptDelivery({ ...delivery, status }));
        })()
      : request(`/deliveries/${deliveryId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }).then(adaptDelivery),

  receiveDonation: (donationId, receivedQuantity) =>
    useMockData()
      ? (() => {
          if (_demoSession && _demoSession.role !== 'WarehouseOperator') {
            return Promise.reject(new Error('Only a warehouse demo session can receive donations.'));
          }
          const donation = [...mockDonations, ...mockCreatedDonations]
            .find(item => item.donation_id === donationId);
          if (!donation) return Promise.reject(new Error('Donation not found.'));
          donation.status = 'RECEIVED';
          donation.received_quantity = receivedQuantity;
          donation.remaining_quantity = receivedQuantity;
          return delay({
            donation_id: donationId,
            status: donation.status,
            received_quantity: donation.received_quantity,
            remaining_quantity: donation.remaining_quantity,
          });
        })()
      : request(`/donations/${donationId}/receive`, {
          method: 'PATCH',
          body: JSON.stringify({ received_quantity: receivedQuantity }),
        }),

  // ── Weather ───────────────────────────────────────────────────────────
  getWeather: () =>
    useMockData()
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
            alert_level:   z.alertLevel ?? (z.condition === 'cold' ? 'HIGH' : z.condition === 'rain' ? 'HIGH' : 'LOW'),
            scores: {
              blankets:          z.condition === 'cold' ? 0.9 : 0.1,
              warm_clothes:      z.condition === 'cold' ? 0.9 : 0.1,
              tarpaulin_sheets:  z.condition === 'rain' ? 0.85 : 0.1,
            },
            fetched_at: mockWeather.updatedAt,
            condition: z.condition,
          });
        }).filter(record => !_demoSession || (
          _demoSession.role === 'Admin'
          || (_demoSession.role === 'NGO' && record.ngoId === _demoSession.userId)
        )))
      : request('/weather').then(list => list.map(adaptWeatherRecord)),

  // ── NGOs (Admin map / relief feed) ───────────────────────────────────
  getNGOs: () =>
    useMockData()
      ? delay(mockNGOs
        .filter(ngo => !_demoSession
          || _demoSession.role === 'Admin'
          || (_demoSession.role === 'NGO' && ngo.ngoId === _demoSession.userId))
        .map(adaptNGO))
      : request('/ngos').then(list => list.map(adaptNGO)),

  // ── Summary (replaces /impact) ────────────────────────────────────────
  getSummary: () =>
    useMockData()
      ? _demoSession && _demoSession.role !== 'Admin'
        ? Promise.reject(new Error('The admin summary is not available in this demo role.'))
        : delay(adaptSummary({
            ...mockSummary,
            latest_batch_id: mockLatestAllocation.batch_id,
          }))
      : request('/admin/summary').then(adaptSummary),

  // ── Relief feed (live map) ────────────────────────────────────────────
  getReliefFeed: () =>
    useMockData()
      ? delay(visibleMockDeliveries(listMockDeliveries()).map(delivery => {
          const warehouse = mockWarehouses.find(
            item => item.warehouseId === delivery.warehouse_id,
          );
          const ngo = mockNGOs.find(item => item.ngoId === delivery.ngo_id);
          return adaptDelivery({
            ...delivery,
            warehouse: warehouse && {
              id: warehouse.warehouseId,
              name: warehouse.name,
              lat: warehouse.lat,
              lon: warehouse.lng,
            },
            ngo: ngo && {
              id: ngo.ngoId,
              name: ngo.name,
              lat: ngo.lat,
              lon: ngo.lng,
            },
          });
        }))
      : request('/relief-feed').then(list => list.map(adaptDelivery)),
};
