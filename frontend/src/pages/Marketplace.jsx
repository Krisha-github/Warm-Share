import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useToast } from '../components/Toast';
import Card from '../components/Card';
import Button from '../components/Button';
import FormField from '../components/FormField';
import StatusChip from '../components/StatusChip';
import EmptyState from '../components/EmptyState';

const RESOURCES = [
  { key: 'blankets',    label: 'Blankets',         icon: '🧣', desc: 'Warm blankets for cold nights' },
  { key: 'warmClothes', label: 'Warm Clothes',      icon: '🧥', desc: 'General sizing — no inventory needed' },
  { key: 'tarpaulin',   label: 'Tarpaulin Sheets',  icon: '⛺', desc: 'Shelter cover for heavy rain areas' },
];

function QuantityStepper({ value, onChange }) {
  return (
    <div className="qty-stepper">
      <button
        type="button"
        className="qty-stepper__btn"
        onClick={() => onChange(Math.max(0, value - 10))}
      >
        −
      </button>
      <span className="qty-stepper__val">{value}</span>
      <button
        type="button"
        className="qty-stepper__btn"
        onClick={() => onChange(value + 10)}
      >
        +
      </button>
    </div>
  );
}

// ─── Donor view ───────────────────────────────────────────────────────────────
function DonorView() {
  const toast = useToast();
  const [qty, setQty] = useState({ blankets: 0, warmClothes: 0, tarpaulin: 0 });
  const [location, setLocation] = useState('');
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [donations, setDonations] = useState(null);

  useEffect(() => {
    api.getDonations().then(setDonations);
  }, [submitted]);

  const validate = () => {
    const e = {};
    if (Object.values(qty).every(v => v === 0)) e.qty = 'Add at least one item.';
    if (!location.trim()) e.location = 'Location is required.';
    if (!contact.trim()) e.contact = 'Contact number is required.';
    else if (!/^\d{10}$/.test(contact.replace(/\s/g, '')))
      e.contact = 'Enter a valid 10-digit number.';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      await api.createDonation({ items: qty, location, contact });
      toast('Pledge submitted! Thank you for your generosity. 🧣', 'success');
      setQty({ blankets: 0, warmClothes: 0, tarpaulin: 0 });
      setLocation('');
      setContact('');
      setErrors({});
      setSubmitted(s => !s);
    } catch {
      toast('Something went wrong. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Donation Marketplace</h1>
        <p>Pledge winter relief items to NGOs across Northeast India.</p>
      </div>

      <div className="row">
        <Card style={{ maxWidth: 560 }}>
          <div className="pledge-disclaimer">
            <span>⚠️</span>
            <span>
              <strong>Important:</strong> A pledge is <em>not</em> the same as physically
              delivering items. After you pledge, our team will contact you to arrange
              collection. Items are not counted as available until confirmed.
            </span>
          </div>

          <form onSubmit={handleSubmit}>
            <h3 style={{ marginBottom: 'var(--space-4)', fontFamily: 'var(--font-heading)' }}>
              What can you donate?
            </h3>
            {errors.qty && (
              <p style={{ color: 'var(--clr-danger)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-4)' }}>
                {errors.qty}
              </p>
            )}
            <div className="resource-cards">
              {RESOURCES.map(r => (
                <div
                  key={r.key}
                  className={`resource-card ${qty[r.key] > 0 ? 'resource-card--active' : ''}`}
                >
                  <span className="resource-card__icon">{r.icon}</span>
                  <span className="resource-card__label">{r.label}</span>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--clr-text-muted)', textAlign: 'center' }}>
                    {r.desc}
                  </span>
                  <QuantityStepper
                    value={qty[r.key]}
                    onChange={v => setQty(q => ({ ...q, [r.key]: v }))}
                  />
                </div>
              ))}
            </div>

            <FormField label="Pickup Location" required error={errors.location}>
              <input
                type="text"
                placeholder="e.g. Guwahati, Assam"
                value={location}
                onChange={e => setLocation(e.target.value)}
              />
            </FormField>

            <FormField label="Contact Number" required error={errors.contact}>
              <input
                type="tel"
                placeholder="10-digit mobile number"
                value={contact}
                onChange={e => setContact(e.target.value)}
              />
            </FormField>

            <Button type="submit" variant="accent" size="lg" loading={submitting} style={{ width: '100%' }}>
              Submit Pledge
            </Button>
          </form>
        </Card>

        <Card>
          <div className="card__header">
            <span className="card__title">My Pledges</span>
          </div>
          {!donations ? (
            <p style={{ color: 'var(--clr-text-muted)' }}>Loading…</p>
          ) : donations.length === 0 ? (
            <EmptyState icon="📭" title="No pledges yet" message="Submit your first pledge above." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Items</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.map(d => (
                    <tr key={d.donationId}>
                      <td style={{ fontSize: 'var(--text-xs)' }}>
                        {Object.entries(d.items).map(([k, v]) => `${v} ${k}`).join(', ')}
                      </td>
                      <td><StatusChip status={d.status} /></td>
                      <td style={{ color: 'var(--clr-text-muted)', fontSize: 'var(--text-xs)' }}>
                        {new Date(d.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ─── NGO view ─────────────────────────────────────────────────────────────────
function NGOView() {
  const toast = useToast();
  const [form, setForm] = useState({
    resource: 'blankets',
    required: 50,
    currentStock: 0,
    urgency: 'medium',
    peopleAffected: 100,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    api.getRequests().then(setRequests);
  }, [submitted]);

  const validate = () => {
    const e = {};
    if (form.required <= 0) e.required = 'Must be greater than 0.';
    if (form.peopleAffected <= 0) e.peopleAffected = 'Must be greater than 0.';
    return e;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      await api.createRequest({ ...form, ngoId: 'n1', ngoName: 'My NGO' });
      toast('Request submitted successfully!', 'success');
      setSubmitted(s => !s);
    } catch {
      toast('Failed to submit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Resource Requests</h1>
        <p>Submit and track your resource requests.</p>
      </div>
      <div className="row">
        <Card style={{ maxWidth: 500 }}>
          <div className="card__header">
            <span className="card__title">New Request</span>
          </div>
          <form onSubmit={handleSubmit}>
            <FormField label="Resource Type" required>
              <select
                value={form.resource}
                onChange={e => setForm(f => ({ ...f, resource: e.target.value }))}
              >
                <option value="blankets">🧣 Blankets</option>
                <option value="warmClothes">🧥 Warm Clothes</option>
                <option value="tarpaulin">⛺ Tarpaulin Sheets</option>
              </select>
            </FormField>
            <FormField label="Quantity Required" required error={errors.required}>
              <input
                type="number"
                min="1"
                value={form.required}
                onChange={e => setForm(f => ({ ...f, required: +e.target.value }))}
              />
            </FormField>
            <FormField label="Current Stock (on hand)">
              <input
                type="number"
                min="0"
                value={form.currentStock}
                onChange={e => setForm(f => ({ ...f, currentStock: +e.target.value }))}
              />
            </FormField>
            <FormField label="Urgency Level" required>
              <select
                value={form.urgency}
                onChange={e => setForm(f => ({ ...f, urgency: e.target.value }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </FormField>
            <FormField label="People Affected" required error={errors.peopleAffected}>
              <input
                type="number"
                min="1"
                value={form.peopleAffected}
                onChange={e => setForm(f => ({ ...f, peopleAffected: +e.target.value }))}
              />
            </FormField>
            <Button type="submit" variant="primary" size="md" loading={submitting} style={{ width: '100%' }}>
              Submit Request
            </Button>
          </form>
        </Card>

        <Card>
          <div className="card__header">
            <span className="card__title">My Requests</span>
          </div>
          {!requests ? (
            <p style={{ color: 'var(--clr-text-muted)' }}>Loading…</p>
          ) : requests.length === 0 ? (
            <EmptyState icon="📋" title="No requests yet" />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Needed</th>
                    <th>Urgency</th>
                    <th>People</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(r => (
                    <tr key={r.requestId}>
                      <td>{r.resource}</td>
                      <td>{r.required}</td>
                      <td><StatusChip status={r.urgency} /></td>
                      <td>{r.peopleAffected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ─── Admin view ───────────────────────────────────────────────────────────────
function AdminView() {
  const [donations, setDonations] = useState(null);
  const [requests, setRequests] = useState(null);

  useEffect(() => {
    api.getDonations().then(setDonations);
    api.getRequests().then(setRequests);
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1>Marketplace Overview</h1>
        <p>All donations and requests across the platform.</p>
      </div>

      <div className="section-gap">
        <Card className="card--flush">
          <div style={{ padding: 'var(--space-5) var(--space-6)', borderBottom: '1px solid var(--clr-border)' }}>
            <span className="card__title">All Donations</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Donor</th>
                  <th>Blankets</th>
                  <th>Warm Clothes</th>
                  <th>Tarpaulin</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {!donations ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--clr-text-muted)' }}>
                      Loading…
                    </td>
                  </tr>
                ) : donations.map(d => (
                  <tr key={d.donationId}>
                    <td>{d.donorName || d.donorId}</td>
                    <td>{d.items.blankets || 0}</td>
                    <td>{d.items.warmClothes || 0}</td>
                    <td>{d.items.tarpaulin || 0}</td>
                    <td><StatusChip status={d.status} /></td>
                    <td style={{ color: 'var(--clr-text-muted)' }}>
                      {new Date(d.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="card--flush">
        <div style={{ padding: 'var(--space-5) var(--space-6)', borderBottom: '1px solid var(--clr-border)' }}>
          <span className="card__title">All Requests</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NGO</th>
                <th>Resource</th>
                <th>Required</th>
                <th>Stock</th>
                <th>Urgency</th>
                <th>People</th>
              </tr>
            </thead>
            <tbody>
              {!requests ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--clr-text-muted)' }}>
                    Loading…
                  </td>
                </tr>
              ) : requests.map(r => (
                <tr key={r.requestId}>
                  <td>{r.ngoName}</td>
                  <td>{r.resource}</td>
                  <td>{r.required}</td>
                  <td>{r.currentStock}</td>
                  <td><StatusChip status={r.urgency} /></td>
                  <td>{r.peopleAffected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─── Router ───────────────────────────────────────────────────────────────────
export default function Marketplace() {
  const { role } = useAuth();
  if (role === 'donor') return <DonorView />;
  if (role === 'ngo')   return <NGOView />;
  return <AdminView />;
}
