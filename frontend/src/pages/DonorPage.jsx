import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { api } from '../services/api';
import { buildDonationBody } from '../services/adapters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import FloatingField from '../ui/FloatingField';

const RESOURCES = [
  { key: 'blankets', label: 'Blankets', art: 'blanket' },
  { key: 'warmClothes', label: 'Warm clothes', art: 'jacket' },
  { key: 'tarpaulin', label: 'Tarpaulin sheets', art: 'tarp' },
];

const EMPTY_FORM = {
  name: '',
  phone: '',
  street: '',
  locality: '',
  city: '',
  district: '',
  state: '',
  pincode: '',
  collectionMode: 'DROP_OFF',
};

function ResourceArt({ type }) {
  if (type === 'blanket') {
    return (
      <svg viewBox="0 0 64 54" fill="none" aria-hidden="true">
        <path d="M8 12a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v33H8V12Z" fill="var(--indigo-100)" stroke="var(--indigo-600)" strokeWidth="2" />
        <path d="M8 19h48M8 28h48M8 37h48" stroke="var(--indigo-500)" strokeWidth="2" />
        <path d="M17 7v38M47 7v38" stroke="var(--indigo-300)" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === 'jacket') {
    return (
      <svg viewBox="0 0 64 54" fill="none" aria-hidden="true">
        <path d="m22 8-14 8v12h9v19h30V28h9V16L42 8l-10 5-10-5Z" fill="var(--butter-200)" stroke="var(--indigo-700)" strokeWidth="2" strokeLinejoin="round" />
        <path d="m22 8 10 11L42 8M32 19v28M21 32h7M36 32h7" stroke="var(--indigo-600)" strokeWidth="1.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 54" fill="none" aria-hidden="true">
      <path d="m8 18 9-11h30l9 11v27H8V18Z" fill="var(--indigo-100)" stroke="var(--indigo-600)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 18h48M17 7v38M47 7v38M32 18v27" stroke="var(--indigo-500)" strokeWidth="1.7" strokeDasharray="4 3" />
    </svg>
  );
}

function QuantityStepper({ label, value, onChange }) {
  return (
    <div className="ws-stepper-row">
      <div className="ws-stepper-row__label">
        <span className="ws-resource-art"><ResourceArt type={RESOURCES.find(item => item.label === label)?.art} /></span>
        <span>{label}</span>
      </div>
      <div className="ws-stepper" role="group" aria-label={`${label} quantity`}>
        <button type="button" className="ws-stepper__button" aria-label={`Decrease ${label}`}
          disabled={value === 0} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
        <AnimatePresence mode="wait" initial={false}>
          <motion.output
            key={value}
            className="ws-stepper__value"
            aria-live="polite"
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -7 }}
            transition={{ duration: 0.13 }}
          >
            {value}
          </motion.output>
        </AnimatePresence>
        <button type="button" className="ws-stepper__button" aria-label={`Increase ${label}`}
          disabled={value === 100000} onClick={() => onChange(Math.min(100000, value + 1))}>+</button>
      </div>
    </div>
  );
}

function groupPledges(donations) {
  const grouped = new Map();
  for (const donation of donations) {
    const timeKey = (donation.createdAt ?? '').slice(0, 19);
    const fallback = timeKey
      ? `${donation.donorId}:${timeKey}`
      : donation.donationId;
    const key = donation.pledgeId || fallback;
    if (!grouped.has(key)) grouped.set(key, { key, createdAt: donation.createdAt, records: [] });
    grouped.get(key).records.push(donation);
  }
  return [...grouped.values()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

function statusComplete(pledge, milestone) {
  const records = pledge.records;
  if (milestone === 'pledged') return true;
  if (milestone === 'received') {
    return records.every(record => record.status !== 'pledged' && record.status !== '');
  }
  if (milestone === 'allocated') {
    return records.every(record => record.outcomes?.length > 0);
  }
  return records.every(record =>
    record.outcomes?.length > 0
    && record.outcomes.every(outcome => outcome.deliveryStatus === 'delivered'),
  );
}

export default function DonorPage() {
  const { userId, isDemo } = useAuth();
  const toast = useToast();
  const reducedMotion = useReducedMotion();
  const [form, setForm] = useState(EMPTY_FORM);
  const [quantities, setQuantities] = useState({ blankets: 0, warmClothes: 0, tarpaulin: 0 });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [donations, setDonations] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [celebrating, setCelebrating] = useState(false);
  const pledges = useMemo(() => groupPledges(donations), [donations]);

  const loadDonations = async () => {
    try {
      const all = await api.getDonationsMine();
      setDonations(all.filter(item => item.donorId === userId));
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Could not load donations.');
    }
  };

  useEffect(() => {
    loadDonations();
  }, [userId]);

  const updateForm = field => event => {
    setForm(current => ({ ...current, [field]: event.target.value }));
    setErrors(current => ({ ...current, [field]: '' }));
  };

  const updateQuantity = key => value => {
    setQuantities(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, quantities: '' }));
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Enter your name (at least 2 characters).';
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      next.phone = 'Enter a 10-digit mobile number beginning with 6–9.';
    }
    for (const field of ['street', 'locality', 'city', 'district', 'state', 'pincode']) {
      if (!form[field].trim()) next[field] = 'This address field is required.';
    }
    for (const [resource, value] of Object.entries(quantities)) {
      if (!Number.isInteger(value) || value < 0 || value > 100000) {
        next.quantities = 'Each quantity must be a whole number from 0 to 100,000.';
        break;
      }
    }
    if (!Object.values(quantities).some(value => value > 0)) {
      next.quantities = 'Add at least one item to your pledge.';
    }
    return next;
  };

  const submit = async event => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      await api.createDonation(buildDonationBody({ ...form, ...quantities }));
      setForm(EMPTY_FORM);
      setQuantities({ blankets: 0, warmClothes: 0, tarpaulin: 0 });
      setErrors({});
      setCelebrating(true);
      window.setTimeout(() => setCelebrating(false), reducedMotion ? 1000 : 2400);
      toast(isDemo
        ? 'Saved in demo, nothing is sent'
        : 'Your pledge is on its way to someone who needs it. Thank you!', 'success');
      await loadDonations();
    } catch (error) {
      const message = error.message || 'Your pledge could not be submitted. Please try again.';
      setErrors(current => ({ ...current, submit: message }));
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-content">
      <header className="ws-page-heading">
        <p className="ws-eyebrow">Give warmth, simply</p>
        <h1>Your donation</h1>
        <p>Choose the items you can share. We’ll take care of getting them to the right place.</p>
      </header>

      <div className="ws-donor-grid">
        <section className="ws-panel ws-donation-panel" aria-labelledby="donation-form-heading">
          <div className="ws-panel-heading">
            <span className="ws-panel-icon" aria-hidden="true">✦</span>
            <div>
              <h2 id="donation-form-heading">Make a pledge</h2>
              <p>One small act can make a cold night warmer.</p>
            </div>
          </div>

          <form className="ws-form" onSubmit={submit} noValidate>
            <div className="ws-form-grid">
              <FloatingField id="donor-name" label="Full name" autoComplete="name"
                value={form.name} onChange={updateForm('name')} error={errors.name} required />
              <FloatingField id="donor-phone" label="Phone number" type="tel" inputMode="numeric"
                autoComplete="tel" maxLength={10} value={form.phone}
                onChange={updateForm('phone')} error={errors.phone} required />
            </div>

            <div className="ws-form-section">
              <h3>Collection address</h3>
              <div className="ws-form-grid">
                <FloatingField id="address-street" label="Street address" autoComplete="street-address"
                  value={form.street} onChange={updateForm('street')} error={errors.street} required />
                <FloatingField id="address-locality" label="Locality" value={form.locality}
                  onChange={updateForm('locality')} error={errors.locality} required />
                <FloatingField id="address-city" label="City" autoComplete="address-level2"
                  value={form.city} onChange={updateForm('city')} error={errors.city} required />
                <FloatingField id="address-district" label="District" value={form.district}
                  onChange={updateForm('district')} error={errors.district} required />
                <FloatingField id="address-state" label="State" autoComplete="address-level1"
                  value={form.state} onChange={updateForm('state')} error={errors.state} required />
                <FloatingField id="address-pincode" label="PIN code" autoComplete="postal-code"
                  inputMode="numeric" value={form.pincode} onChange={updateForm('pincode')}
                  error={errors.pincode} required />
              </div>
              <label className="ws-select-field">
                <span>Collection method</span>
                <select value={form.collectionMode} onChange={updateForm('collectionMode')}>
                  <option value="DROP_OFF">I’ll drop it off</option>
                  <option value="PICKUP">Please arrange a pickup</option>
                </select>
              </label>
            </div>

            <div className="ws-form-section">
              <div className="ws-section-title">
                <div>
                  <h3>What would you like to give?</h3>
                  <p>Use the plus and minus controls to set each quantity.</p>
                </div>
                <span className="ws-limit-note">Up to 100,000 each</span>
              </div>
              <div className="ws-stepper-list">
                {RESOURCES.map(resource => (
                  <QuantityStepper
                    key={resource.key}
                    label={resource.label}
                    value={quantities[resource.key]}
                    onChange={updateQuantity(resource.key)}
                  />
                ))}
              </div>
              {errors.quantities && <p className="ws-field__error" role="alert">{errors.quantities}</p>}
            </div>

            {errors.submit && <p className="ws-form-error" role="alert">{errors.submit}</p>}
            <button type="submit" className="ws-button ws-button--butter ws-button--wide" disabled={busy}>
              {busy ? 'Sending your pledge…' : 'Pledge items'}
              <span aria-hidden="true">→</span>
            </button>
            <p className="ws-privacy-note">Your contact details are only used to coordinate this donation.</p>
          </form>

          <AnimatePresence>
            {celebrating && (
              <motion.div
                className="ws-celebration"
                role="status"
                aria-live="polite"
                initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
              >
                <span className="ws-celebration__spark" aria-hidden="true">✦</span>
                <strong>A little warmth goes a long way.</strong>
                <span>Your pledge has been received.</span>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <section className="ws-panel ws-donation-history" aria-labelledby="donation-history-heading">
          <div className="ws-panel-heading">
            <span className="ws-panel-icon ws-panel-icon--soft" aria-hidden="true">↗</span>
            <div>
              <h2 id="donation-history-heading">Your donations</h2>
              <p>Follow each pledge from promise to delivery.</p>
            </div>
          </div>

          {loadError && <p className="ws-form-error" role="alert">{loadError}</p>}
          {!loadError && pledges.length === 0 && (
            <div className="ws-empty-state">
              <span aria-hidden="true">☁</span>
              <h3>Your next kind act starts here.</h3>
              <p>Once you make a pledge, its journey will appear here.</p>
            </div>
          )}

          <div className="ws-pledge-list">
            {pledges.map(pledge => (
              <article className="ws-pledge-card" key={pledge.key}>
                <div className="ws-pledge-card__top">
                  <div>
                    <p className="ws-pledge-kicker">Pledge</p>
                    <h3>{pledge.records[0]?.pledgeId || 'Warm Share pledge'}</h3>
                  </div>
                  <time dateTime={pledge.createdAt}>
                    {pledge.createdAt ? new Date(pledge.createdAt).toLocaleDateString() : 'Recently'}
                  </time>
                </div>

                <ol className="ws-timeline" aria-label="Pledge progress">
                  {[
                    ['pledged', 'Pledged'],
                    ['received', 'Received'],
                    ['allocated', 'Allocated'],
                    ['delivered', 'Delivered'],
                  ].map(([key, label]) => {
                    const complete = statusComplete(pledge, key);
                    return (
                      <li className={complete ? 'is-complete' : ''} key={key}>
                        <span className="ws-timeline__dot" aria-hidden="true">{complete ? '✓' : ''}</span>
                        <span>{label}</span>
                      </li>
                    );
                  })}
                </ol>

                <div className="ws-donation-items">
                  {pledge.records.map(donation => (
                    <div className="ws-donation-item" key={donation.donationId}>
                      <div className="ws-donation-item__title">
                        <span>{RESOURCES.find(item => (
                          item.key === donation.resource
                          || (item.key === 'warmClothes' && donation.resource === 'warm_clothes')
                          || (item.key === 'tarpaulin' && donation.resource === 'tarpaulin_sheets')
                        ))?.label ?? donation.resource}</span>
                        <span>{donation.pledgedQty} pledged</span>
                      </div>
                      {donation.outcomes?.length > 0 && (
                        <ul className="ws-outcome-list">
                          {donation.outcomes.map((outcome, index) => (
                            <li key={`${outcome.deliveryId}-${index}`}>
                              <span className="ws-outcome-list__mark" aria-hidden="true">↗</span>
                              <span>
                                <strong>{outcome.ngoName || 'Relief partner'}</strong>
                                <small>{outcome.district} · {outcome.quantity} items allocated</small>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
