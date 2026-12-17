import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useToast } from '../components/Toast';
import Card from '../components/Card';
import Button from '../components/Button';
import StatusChip from '../components/StatusChip';

const STEPS = ['assigned', 'collected', 'in-transit', 'delivered'];
const STEP_LABELS = ['Assigned', 'Collected', 'In Transit', 'Delivered'];
const RESOURCE_ICONS = { blankets: '🧣', warmClothes: '🧥', tarpaulin: '⛺' };

function DeliveryStepper({ status }) {
  const idx = STEPS.indexOf(status);
  return (
    <div className="delivery-stepper">
      {STEPS.map((s, i) => (
        <div
          key={s}
          className={[
            'delivery-step',
            i < idx  ? 'delivery-step--done'   : '',
            i === idx ? 'delivery-step--active' : '',
          ].join(' ')}
        >
          <div className="delivery-step__dot" />
          <span className="delivery-step__label">{STEP_LABELS[i]}</span>
          {i < STEPS.length - 1 && <div className="delivery-step__line" />}
        </div>
      ))}
    </div>
  );
}

export default function Deliveries() {
  const toast = useToast();
  const [deliveries, setDeliveries] = useState(null);
  const [updating, setUpdating] = useState(null);

  useEffect(() => {
    api.getDeliveries().then(setDeliveries);
  }, []);

  const advance = async (del) => {
    const idx = STEPS.indexOf(del.status);
    if (idx >= STEPS.length - 1) return;
    const next = STEPS[idx + 1];
    setUpdating(del.deliveryId);
    try {
      await api.updateDeliveryStatus(del.deliveryId, next);
      setDeliveries(ds =>
        ds.map(d => d.deliveryId === del.deliveryId ? { ...d, status: next } : d)
      );
      toast(`Status updated to "${next.replace('-', ' ')}"`, 'success');
    } catch {
      toast('Update failed.', 'error');
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Volunteer & Delivery</h1>
        <p>Track and update delivery tasks across the platform.</p>
      </div>

      {!deliveries ? (
        <p style={{ color: 'var(--clr-text-muted)' }}>Loading deliveries…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {deliveries.map(del => (
            <Card key={del.deliveryId}>
              <div
                style={{
                  display: 'flex', justifyContent: 'space-between',
                  alignItems: 'flex-start', flexWrap: 'wrap',
                  gap: 'var(--space-4)', marginBottom: 'var(--space-5)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-2)' }}>
                    <span style={{ fontSize: 'var(--text-xl)' }}>
                      {RESOURCE_ICONS[del.resource] || '📦'}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontFamily: 'var(--font-heading)' }}>
                        {del.ngoName}
                      </div>
                      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--clr-text-muted)' }}>
                        {del.quantity} × {del.resource}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: 'var(--text-sm)', color: 'var(--clr-text-muted)' }}>
                    👤 {del.volunteerName} · Assigned {new Date(del.assignedAt).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <StatusChip status={del.status} />
                  {del.status !== 'delivered' && (
                    <Button
                      variant="accent"
                      size="sm"
                      loading={updating === del.deliveryId}
                      onClick={() => advance(del)}
                    >
                      Advance →
                    </Button>
                  )}
                </div>
              </div>
              <DeliveryStepper status={del.status} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
