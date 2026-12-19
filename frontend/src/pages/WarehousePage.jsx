import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import FloatingField from '../ui/FloatingField';

export default function WarehousePage() {
  const { userId, isDemo } = useAuth();
  const toast = useToast();
  const [donationId, setDonationId] = useState('');
  const [receivedQuantity, setReceivedQuantity] = useState('');
  const [errors, setErrors] = useState({});
  const [deliveries, setDeliveries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadDeliveries = async () => {
    try {
      const results = await api.getDeliveries();
      setDeliveries(results.filter(item => item.warehouseId === userId));
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Deliveries could not be loaded.');
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, [userId]);

  const receive = async event => {
    event.preventDefault();
    const next = {};
    const quantity = Number(receivedQuantity);
    if (!donationId.trim()) next.donationId = 'Enter a donation ID.';
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
      next.quantity = 'Enter a whole number from 1 to 100,000.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await api.receiveDonation(donationId.trim(), quantity);
      setDonationId('');
      setReceivedQuantity('');
      setErrors({});
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Donation received and added to warehouse stock.', 'success');
    } catch (error) {
      toast(error.message || 'Donation could not be received.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const dispatch = async delivery => {
    setBusy(true);
    try {
      const updated = await api.updateDeliveryStatus(delivery.deliveryId, 'DISPATCHED');
      setDeliveries(current => current.map(item => (
        item.deliveryId === delivery.deliveryId ? updated : item
      )));
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Delivery marked as dispatched.', 'success');
    } catch (error) {
      toast(error.message || 'Delivery could not be dispatched.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-content">
      <header className="ws-page-heading">
        <p className="ws-eyebrow">Warehouse workspace</p>
        <h1>Collection point</h1>
        <p>Receive pledged items into stock and send approved deliveries on their way.</p>
      </header>

      <section className="ws-panel" aria-labelledby="receive-title">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon" aria-hidden="true">↓</span>
          <div>
            <h2 id="receive-title">Receive a donation</h2>
            <p>Confirm the donation ID and the quantity physically received.</p>
          </div>
        </div>
        <form className="ws-form ws-receive-form" onSubmit={receive} noValidate>
          <FloatingField id="receive-donation-id" label="Donation ID" value={donationId}
            onChange={event => {
              setDonationId(event.target.value);
              setErrors(current => ({ ...current, donationId: '' }));
            }} error={errors.donationId} required />
          <FloatingField id="receive-quantity" label="Received quantity" type="number" min="1" max="100000"
            inputMode="numeric" value={receivedQuantity}
            onChange={event => {
              setReceivedQuantity(event.target.value);
              setErrors(current => ({ ...current, quantity: '' }));
            }} error={errors.quantity} required />
          <button type="submit" className="ws-button ws-button--butter" disabled={busy}>
            {busy ? 'Saving…' : 'Confirm receipt'}
          </button>
        </form>
      </section>

      <section className="ws-panel" aria-labelledby="dispatch-title">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon ws-panel-icon--soft" aria-hidden="true">→</span>
          <div>
            <h2 id="dispatch-title">Ready to dispatch</h2>
            <p>Only deliveries assigned to this warehouse appear here.</p>
          </div>
        </div>
        {loadError && <p className="ws-form-error" role="alert">{loadError}</p>}
        {!loadError && deliveries.length === 0 ? (
          <div className="ws-empty-state ws-empty-state--compact">
            <h3>No deliveries are waiting.</h3>
            <p>Approved allocations will appear here when they are ready.</p>
          </div>
        ) : (
          <div className="ws-dispatch-list">
            {deliveries.map(delivery => (
              <article className="ws-dispatch-card" key={delivery.deliveryId}>
                <div>
                  <p className="ws-pledge-kicker">{delivery.resource?.replace(/_/g, ' ')}</p>
                  <h3>{delivery.quantity} items · {delivery.ngoName || delivery.ngoId}</h3>
                  <span className={`ws-status ws-status--${delivery.status}`}>
                    {delivery.status.replace(/-/g, ' ')}
                  </span>
                </div>
                {delivery.status === 'assigned' && (
                  <button type="button" className="ws-button ws-button--indigo"
                    disabled={busy} onClick={() => dispatch(delivery)}>
                    Mark dispatched
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
