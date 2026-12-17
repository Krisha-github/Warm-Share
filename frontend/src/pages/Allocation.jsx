import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useToast } from '../components/Toast';
import Card from '../components/Card';
import Button from '../components/Button';
import StatusChip from '../components/StatusChip';
import Skeleton from '../components/Skeleton';
import WeatherBanner from '../components/WeatherBanner';

const RESOURCE_ICONS = { blankets: '🧣', warmClothes: '🧥', tarpaulin: '⛺' };

export default function Allocation() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [batch, setBatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (role === 'donor') { navigate('/'); return; }
    api.getAllocation().then(b => { setBatch(b); setLoading(false); });
  }, [role, navigate]);

  const handleRun = async () => {
    setRunning(true);
    // Simulate processing time
    await new Promise(r => setTimeout(r, 1200));
    toast('Allocation computed successfully!', 'success');
    api.getAllocation().then(setBatch);
    setRunning(false);
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await api.confirmAllocation(batch.batchId);
      setBatch(b => ({ ...b, status: 'confirmed' }));
      toast('Allocation confirmed and dispatched!', 'success');
    } catch {
      toast('Failed to confirm allocation.', 'error');
    } finally {
      setConfirming(false);
    }
  };

  // In a real app this would come from auth token; here we hardcode ngoId 'n1'
  const myAllocations = batch?.allocations?.filter(a => a.ngoId === 'n1') || [];

  if (loading) {
    return (
      <div>
        <div className="page-header"><h1>Smart Allocation</h1></div>
        <Skeleton width="100%" height="3rem" />
        <Skeleton width="100%" height="12rem" style={{ marginTop: '1rem' }} />
      </div>
    );
  }

  return (
    <div>
      <div
        className="page-header"
        style={{
          display: 'flex', alignItems: 'flex-start',
          justifyContent: 'space-between', flexWrap: 'wrap',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <h1>Smart Allocation</h1>
          <p>
            {role === 'admin'
              ? 'Review and approve the proposed allocation plan.'
              : 'Your allocation results for this batch.'}
          </p>
        </div>
        {role === 'admin' && (
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <Button variant="ghost" size="sm" loading={running} onClick={handleRun}>
              ⚡ Run Allocation
            </Button>
            {batch?.status === 'proposed' && (
              <Button variant="success" size="sm" loading={confirming} onClick={handleConfirm}>
                ✅ Confirm Plan
              </Button>
            )}
          </div>
        )}
      </div>

      <WeatherBanner />

      {batch && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
          <span style={{ color: 'var(--clr-text-muted)', fontSize: 'var(--text-sm)' }}>
            Batch {batch.batchId} · {new Date(batch.createdAt).toLocaleString()}
          </span>
          <StatusChip status={batch.status} />
        </div>
      )}

      <Card className="card--flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NGO</th>
                <th>Resource</th>
                <th>Allocated</th>
                <th>Unmet Demand</th>
                <th>Fulfilment</th>
                <th>Priority</th>
              </tr>
            </thead>
            <tbody>
              {(role === 'ngo' ? myAllocations : batch?.allocations || []).map((a, i) => {
                const total = a.quantity + a.unmetDemand;
                const pct = total > 0 ? Math.round((a.quantity / total) * 100) : 0;
                return (
                  <tr key={i}>
                    <td style={{ fontWeight: 500 }}>{a.ngoName}</td>
                    <td>{RESOURCE_ICONS[a.resource]} {a.resource}</td>
                    <td style={{ fontWeight: 700 }}>{a.quantity}</td>
                    <td style={{ color: a.unmetDemand > 0 ? 'var(--clr-danger)' : 'var(--clr-success)' }}>
                      {a.unmetDemand}
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <div className="progress-bar" style={{ flex: 1 }}>
                          <div
                            className="progress-bar__fill"
                            style={{
                              width: `${pct}%`,
                              background: pct === 100 ? 'var(--clr-success)' : 'var(--clr-amber)',
                            }}
                          />
                        </div>
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--clr-text-muted)', minWidth: 32 }}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td><StatusChip status={a.priority} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {role === 'ngo' && myAllocations.length === 0 && (
        <div style={{ textAlign: 'center', padding: 'var(--space-12)', color: 'var(--clr-text-muted)' }}>
          <div style={{ fontSize: '3rem' }}>📊</div>
          <h3 style={{ marginTop: 'var(--space-4)' }}>No allocations yet</h3>
          <p>Allocations will appear here once the admin runs the allocation plan.</p>
        </div>
      )}
    </div>
  );
}
