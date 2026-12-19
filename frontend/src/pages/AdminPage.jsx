import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useToast } from '../components/Toast';

const RESOURCES = [
  ['blankets', 'Blankets'],
  ['warm_clothes', 'Warm clothes'],
  ['tarpaulin_sheets', 'Tarpaulin sheets'],
];

export default function AdminPage() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [batch, setBatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    const [summaryResult, batchResult] = await Promise.allSettled([
      api.getSummary(),
      api.getAllocation('latest'),
    ]);
    if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value);
    else setError('The admin summary could not be loaded.');
    if (batchResult.status === 'fulfilled') setBatch(batchResult.value);
    else if (!/API error 404|No allocation batches found/i.test(batchResult.reason?.message ?? '')) {
      setError(current => current || 'The latest allocation could not be loaded.');
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const runAllocation = async () => {
    setBusy(true);
    try {
      const result = await api.runAllocation();
      setBatch(result);
      toast('Allocation proposal is ready for review.', 'success');
    } catch (requestError) {
      toast(requestError.message || 'Allocation could not be run.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const approveBatch = async () => {
    if (!batch?.batchId) return;
    setBusy(true);
    try {
      const approved = await api.confirmAllocation(batch.batchId);
      setBatch(current => ({ ...current, status: approved.status ?? 'approved' }));
      toast('Allocation approved.', 'success');
    } catch (requestError) {
      toast(requestError.message || 'Allocation could not be approved.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-content">
      <header className="ws-page-heading">
        <p className="ws-eyebrow">Platform overview</p>
        <h1>Admin workspace</h1>
        <p>Review community demand and coordinate the next allocation.</p>
      </header>

      {error && <p className="ws-form-error ws-page-alert" role="alert">{error}</p>}
      {loading ? (
        <div className="ws-panel ws-empty-copy" role="status">Loading platform summary…</div>
      ) : summary && (
        <section className="ws-stat-grid" aria-label="Platform summary">
          <article className="ws-stat-card">
            <span>Donors</span><strong>{summary.donorsApplied}</strong>
            <small>people who have pledged</small>
          </article>
          <article className="ws-stat-card">
            <span>NGOs</span><strong>{summary.ngosApplied}</strong>
            <small>organizations with requests</small>
          </article>
          <article className="ws-stat-card">
            <span>Warehouse stock</span>
            <strong>{Object.values(summary.stockByResource ?? {}).reduce((sum, value) => sum + Number(value || 0), 0)}</strong>
            <small>items ready for allocation</small>
          </article>
        </section>
      )}

      <section className="ws-panel" aria-labelledby="admin-allocation-title">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon" aria-hidden="true">✦</span>
          <div>
            <h2 id="admin-allocation-title">Smart allocation</h2>
            <p>Create a balanced proposal, then approve it to create deliveries.</p>
          </div>
        </div>

        {batch ? (
          <div className="ws-batch-review">
            <div className="ws-batch-review__meta">
              <span>Latest batch</span>
              <strong>{batch.batchId}</strong>
              <span className={`ws-status ws-status--${batch.status}`}>{batch.status.replace(/-/g, ' ')}</span>
            </div>
            <div className="ws-resource-summary">
              {RESOURCES.map(([resource, label]) => {
                const quantity = (batch.allocations ?? [])
                  .filter(item => item.resource === resource)
                  .reduce((sum, item) => sum + item.quantity, 0);
                return <div key={resource}><span>{label}</span><strong>{quantity}</strong></div>;
              })}
            </div>
            <div className="ws-form-actions">
              <button type="button" className="ws-button ws-button--indigo"
                onClick={runAllocation} disabled={busy}>
                {busy ? 'Working…' : 'Run allocation'}
              </button>
              {batch.status === 'pending-admin-approval' && (
                <button type="button" className="ws-button ws-button--butter"
                  onClick={approveBatch} disabled={busy}>
                  Approve proposal
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="ws-empty-state ws-empty-state--compact">
            <h3>No allocation batch yet.</h3>
            <p>Run the allocator to create the first proposal.</p>
            <button type="button" className="ws-button ws-button--indigo"
              onClick={runAllocation} disabled={busy}>
              {busy ? 'Working…' : 'Run allocation'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
