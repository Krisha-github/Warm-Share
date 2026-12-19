import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { buildRequestBody } from '../services/adapters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import FloatingField from '../ui/FloatingField';

const WeatherMap = lazy(() => import('../components/maps/WeatherMap.jsx'));

const RESOURCE_FIELDS = [
  { key: 'blankets', label: 'Blankets' },
  { key: 'warmClothes', label: 'Warm clothes' },
  { key: 'tarpaulin', label: 'Tarpaulin sheets' },
];

const ADDRESS_FIELDS = [
  ['street', 'Street address'],
  ['locality', 'Locality'],
  ['city', 'City'],
  ['district', 'District'],
  ['state', 'State'],
  ['pincode', 'PIN code'],
];

const EMPTY_ADDRESS = {
  street: '',
  locality: '',
  city: '',
  district: '',
  state: '',
  pincode: '',
};

const EMPTY_REQUEST = {
  blankets: 0,
  blanketsStock: 0,
  warmClothes: 0,
  warmClothesStock: 0,
  tarpaulin: 0,
  tarpaulinStock: 0,
  peopleAffected: 0,
};

function isMissingProfile(error) {
  return /NGO profile not found|API error 404/i.test(error?.message ?? '');
}

function statusLabel(status) {
  return (status ?? 'not assigned').replace(/-/g, ' ');
}

function allocationRows(requests, allocations, deliveries) {
  return requests.flatMap(request => {
    const rows = allocations.filter(row => row.resource === request.resource);
    if (!rows.length) {
      const unmet = Math.max(
        0,
        request.required - request.currentStock - request.approvedIncoming,
      );
      return [{
        key: `${request.requestId}-pending`,
        resource: request.resource,
        requested: request.required,
        allotted: 0,
        warehouse: 'Awaiting allocation',
        distance: null,
        delivery: null,
        unmet,
      }];
    }
    return rows.map((row, index) => {
      const delivery = deliveries.find(item =>
        item.resource === row.resource && item.warehouseId === row.warehouseId,
      );
      return {
        key: `${request.requestId}-${row.warehouseId}-${index}`,
        resource: request.resource,
        requested: request.required,
        allotted: row.quantity,
        warehouse: row.warehouseName || row.warehouseId,
        distance: row.distanceM ? row.distanceM / 1000 : null,
        delivery,
        unmet: row.unmetDemand ?? 0,
      };
    });
  });
}

export default function NGOPage() {
  const { userId, isDemo } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', address: EMPTY_ADDRESS });
  const [profileErrors, setProfileErrors] = useState({});
  const [requestForm, setRequestForm] = useState(EMPTY_REQUEST);
  const [requestErrors, setRequestErrors] = useState({});
  const [requests, setRequests] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [savedProfile, setSavedProfile] = useState(false);

  const rows = useMemo(
    () => allocationRows(requests, allocations, deliveries),
    [requests, allocations, deliveries],
  );

  const loadPage = async () => {
    setLoading(true);
    setPageError('');
    const results = await Promise.allSettled([
      api.getNGOMe(),
      api.getRequests(),
      api.getAllocation('latest'),
      api.getDeliveries(),
    ]);

    const errors = [];
    const [profileResult, requestResult, allocationResult, deliveryResult] = results;
    if (profileResult.status === 'fulfilled') {
      const nextProfile = profileResult.value;
      const address = nextProfile.address_fields ?? EMPTY_ADDRESS;
      setProfile(nextProfile);
      setProfileForm({
        name: nextProfile.name ?? '',
        phone: nextProfile.phone ?? '',
        address: { ...EMPTY_ADDRESS, ...address },
      });
      setSavedProfile(true);
    } else if (isMissingProfile(profileResult.reason)) {
      setProfile(null);
      setSavedProfile(false);
    } else {
      errors.push('profile');
    }

    if (requestResult.status === 'fulfilled') {
      setRequests(requestResult.value.filter(item => item.ngoId === userId));
    } else {
      errors.push('requests');
    }

    if (allocationResult.status === 'fulfilled') {
      setAllocations(allocationResult.value.allocations.filter(item => item.ngoId === userId));
    } else if (!/API error 404|No allocation batches found/i.test(allocationResult.reason?.message ?? '')) {
      errors.push('allocation');
    } else {
      setAllocations([]);
    }

    if (deliveryResult.status === 'fulfilled') {
      setDeliveries(deliveryResult.value.filter(item => item.ngoId === userId));
    } else {
      errors.push('deliveries');
    }

    if (errors.length) setPageError(`Could not load ${errors.join(', ')}. Refresh to try again.`);
    setLoading(false);
  };

  useEffect(() => {
    loadPage();
  }, [userId]);

  const updateProfile = field => event => {
    setProfileForm(current => ({ ...current, [field]: event.target.value }));
    setProfileErrors(current => ({ ...current, [field]: '' }));
  };

  const updateAddress = field => event => {
    setProfileForm(current => ({
      ...current,
      address: { ...current.address, [field]: event.target.value },
    }));
    setProfileErrors(current => ({ ...current, [field]: '' }));
  };

  const updateRequest = field => event => {
    const value = event.target.value === '' ? 0 : Number(event.target.value);
    setRequestForm(current => ({ ...current, [field]: value }));
    setRequestErrors(current => ({ ...current, [field]: '' }));
  };

  const saveProfile = async event => {
    event.preventDefault();
    const next = {};
    if (profileForm.name.trim().length < 2) next.name = 'Enter your organization name.';
    if (profileForm.phone && !/^[6-9]\d{9}$/.test(profileForm.phone.trim())) {
      next.phone = 'Enter a valid 10-digit mobile number.';
    }
    for (const [field] of ADDRESS_FIELDS) {
      if (!profileForm.address[field]?.trim()) next[field] = 'This address field is required.';
    }
    setProfileErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const payload = {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address,
      };
      const saved = profile
        ? await api.updateNGOMe(payload)
        : await api.createNGOProfile(payload);
      setProfile(saved);
      setSavedProfile(true);
      toast(isDemo
        ? 'Saved in demo, nothing is sent'
        : profile ? 'Your profile has been updated.' : 'Your profile has been saved.', 'success');
    } catch (error) {
      toast(error.message || 'Profile could not be saved.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async event => {
    event.preventDefault();
    const next = {};
    for (const resource of RESOURCE_FIELDS) {
      for (const field of [resource.key, `${resource.key}Stock`]) {
        const value = requestForm[field];
        if (!Number.isInteger(value) || value < 0 || value > 100000) {
          next[field] = 'Enter a whole number from 0 to 100,000.';
        }
      }
    }
    if (!RESOURCE_FIELDS.some(resource => requestForm[resource.key] > 0)) {
      next.quantities = 'Request at least one resource.';
    }
    const people = requestForm.peopleAffected;
    if (!Number.isInteger(people) || people < 0 || people > 100000) {
      next.peopleAffected = 'Enter a whole number from 0 to 100,000.';
    }
    setRequestErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await api.createRequest(buildRequestBody(requestForm));
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Your resource request has been saved.', 'success');
      setRequestForm(EMPTY_REQUEST);
      setRequestErrors({});
      await loadPage();
    } catch (error) {
      toast(error.message || 'Request could not be saved.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelivery = async delivery => {
    try {
      const updated = await api.updateDeliveryStatus(delivery.deliveryId, 'DELIVERED');
      setDeliveries(current => current.map(item => (
        item.deliveryId === delivery.deliveryId ? updated : item
      )));
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Thank you for confirming receipt.', 'success');
    } catch (error) {
      toast(error.message || 'Receipt could not be confirmed.', 'error');
    }
  };

  return (
    <div className="ws-content">
      <header className="ws-page-heading">
        <p className="ws-eyebrow">Organization workspace</p>
        <h1>Your relief work</h1>
        <p>Keep your organization details current and tell us what your community needs.</p>
      </header>

      {pageError && <p className="ws-form-error ws-page-alert" role="alert">{pageError}</p>}

      <section className="ws-panel" aria-labelledby="ngo-profile-heading">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon" aria-hidden="true">⌂</span>
          <div>
            <h2 id="ngo-profile-heading">Organization profile</h2>
            <p>{savedProfile ? 'Your details are saved and can be edited any time.' : 'Save your organization details to get started.'}</p>
          </div>
        </div>
        <form className="ws-form" onSubmit={saveProfile} noValidate>
          <div className="ws-form-grid">
            <FloatingField id="ngo-name" label="Organization name" value={profileForm.name}
              onChange={updateProfile('name')} error={profileErrors.name} required />
            <FloatingField id="ngo-phone" label="Organization phone" type="tel" inputMode="numeric"
              maxLength={10} value={profileForm.phone} onChange={updateProfile('phone')}
              error={profileErrors.phone} />
          </div>
          <div className="ws-form-section">
            <h3>Delivery address</h3>
            <div className="ws-form-grid">
              {ADDRESS_FIELDS.map(([field, label]) => (
                <FloatingField
                  key={field}
                  id={`ngo-${field}`}
                  label={label}
                  value={profileForm.address[field] ?? ''}
                  onChange={updateAddress(field)}
                  error={profileErrors[field]}
                  required
                />
              ))}
            </div>
          </div>
          <div className="ws-form-actions">
            <button type="submit" className="ws-button ws-button--indigo" disabled={busy}>
              {busy ? 'Saving…' : profile ? 'Update profile' : 'Save profile'}
            </button>
          </div>
        </form>
      </section>

      <section className="ws-panel" aria-labelledby="ngo-demand-heading">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon ws-panel-icon--soft" aria-hidden="true">＋</span>
          <div>
            <h2 id="ngo-demand-heading">Resource request</h2>
            <p>Tell us what you need and what you already have in stock.</p>
          </div>
        </div>
        <form className="ws-form" onSubmit={submitRequest} noValidate>
          <div className="ws-demand-list">
            {RESOURCE_FIELDS.map(resource => (
              <fieldset className="ws-demand-row" key={resource.key}>
                <legend>{resource.label}</legend>
                <FloatingField
                  id={`${resource.key}-needed`}
                  label="Needed"
                  type="number"
                  min="0"
                  max="100000"
                  inputMode="numeric"
                  value={requestForm[resource.key]}
                  onChange={updateRequest(resource.key)}
                  error={requestErrors[resource.key]}
                  required
                />
                <FloatingField
                  id={`${resource.key}-stock`}
                  label="Current stock"
                  type="number"
                  min="0"
                  max="100000"
                  inputMode="numeric"
                  value={requestForm[`${resource.key}Stock`]}
                  onChange={updateRequest(`${resource.key}Stock`)}
                  error={requestErrors[`${resource.key}Stock`]}
                />
              </fieldset>
            ))}
          </div>
          {requestErrors.quantities && <p className="ws-field__error" role="alert">{requestErrors.quantities}</p>}
          <div className="ws-form-grid ws-form-grid--request">
            <FloatingField id="people-affected" label="People affected" type="number"
              min="0" max="100000" inputMode="numeric" value={requestForm.peopleAffected}
              onChange={updateRequest('peopleAffected')} error={requestErrors.peopleAffected} />
          </div>
          <div className="ws-form-actions">
            <button type="submit" className="ws-button ws-button--butter" disabled={busy}>
              Submit resource request
            </button>
          </div>
        </form>
      </section>

      <Suspense fallback={<div className="ws-panel ws-map-placeholder">Loading weather preview…</div>}>
        <WeatherMap />
      </Suspense>

      <section className="ws-panel" aria-labelledby="ngo-allocation-heading">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon" aria-hidden="true">⇢</span>
          <div>
            <h2 id="ngo-allocation-heading">Your allocation</h2>
            <p>See what’s on the way and confirm when it arrives.</p>
          </div>
        </div>
        {loading ? (
          <p className="ws-empty-copy">Loading your allocation…</p>
        ) : rows.length === 0 ? (
          <div className="ws-empty-state ws-empty-state--compact">
            <h3>No requests to show yet.</h3>
            <p>Your requests and allocations will appear here.</p>
          </div>
        ) : (
          <div className="ws-table-scroll">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Requested</th>
                  <th>Allotted</th>
                  <th>Warehouse</th>
                  <th>Distance</th>
                  <th>Delivery status</th>
                  <th>Unmet</th>
                  <th><span className="ws-sr-only">Confirm receipt</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.key}>
                    <td>{RESOURCE_FIELDS.find(item => item.key === row.resource || (
                      item.key === 'warmClothes' && row.resource === 'warm_clothes'
                    ) || (
                      item.key === 'tarpaulin' && row.resource === 'tarpaulin_sheets'
                    ))?.label ?? row.resource}</td>
                    <td>{row.requested}</td>
                    <td><strong>{row.allotted}</strong></td>
                    <td>{row.warehouse}</td>
                    <td>{row.distance == null ? '—' : `${row.distance.toFixed(1)} km`}</td>
                    <td><span className={`ws-status ws-status--${row.delivery?.status ?? 'waiting'}`}>
                      {statusLabel(row.delivery?.status)}
                    </span></td>
                    <td>{row.unmet}</td>
                    <td>
                      {row.delivery?.status === 'in-transit' && (
                        <button type="button" className="ws-button ws-button--small ws-button--indigo"
                          onClick={() => confirmDelivery(row.delivery)}>
                          Confirm received
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
