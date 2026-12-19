import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const WeatherMap = lazy(() => import('../components/maps/WeatherMap.jsx'));
const ReliefMap = lazy(() => import('../components/maps/ReliefMap.jsx'));

const RESOURCES = [
  ['blankets', 'Blankets'],
  ['warm_clothes', 'Warm clothes'],
  ['tarpaulin_sheets', 'Tarpaulin sheets'],
];
const ALLOCATION_STEPS = [
  'Fetching weather',
  'Computing distances',
  'Optimising',
  'Done',
];

function AnimatedNumber({ value }) {
  const reducedMotion = useReducedMotion();
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 82, damping: 22 });
  const rounded = useTransform(spring, latest => Math.round(latest));

  useEffect(() => {
    if (reducedMotion) {
      spring.set(value);
    } else {
      motionValue.set(value);
    }
  }, [motionValue, reducedMotion, spring, value]);

  return <motion.span>{rounded}</motion.span>;
}

function quantity(map, resource) {
  return Number(map?.[resource] ?? 0);
}

function distanceLabel(distanceM) {
  if (distanceM === null || distanceM === undefined || !Number.isFinite(Number(distanceM))) {
    return '—';
  }
  return `${(Number(distanceM) / 1000).toFixed(1)} km`;
}

function batchStatus(status) {
  return String(status ?? '').toLowerCase().replace(/_/g, '-');
}

export default function AdminPage() {
  const { isDemo } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [batch, setBatch] = useState(null);
  const [ngos, setNgos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [runStep, setRunStep] = useState(-1);
  const [deliveries, setDeliveries] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState('');
  const [deliveryBusyId, setDeliveryBusyId] = useState('');
  const approvalDialog = useRef(null);
  const drawerDialog = useRef(null);
  const progressTimer = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    const [summaryResult, batchResult, ngosResult] = await Promise.allSettled([
      api.getSummary(),
      api.getAllocation('latest'),
      api.getNGOs(),
    ]);
    if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value);
    else setError('The admin summary could not be loaded.');
    if (batchResult.status === 'fulfilled') {
      setBatch(batchResult.value);
    } else if (!/API error 404|No allocation batches found/i.test(
      batchResult.reason?.message ?? '',
    )) {
      setError(current => current || 'The latest allocation could not be loaded.');
    }
    if (ngosResult.status === 'fulfilled') setNgos(ngosResult.value);
    else setError(current => current || 'NGO details could not be loaded.');
    setLoading(false);
  };

  useEffect(() => {
    load();
    return () => {
      window.clearInterval(progressTimer.current);
    };
  }, []);

  const allocatedByResource = useMemo(() => Object.fromEntries(
    RESOURCES.map(([resource]) => [
      resource,
      (batch?.allocations ?? [])
        .filter(item => item.resource === resource)
        .reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
    ]),
  ), [batch]);
  const unmetByResource = useMemo(() => Object.fromEntries(
    RESOURCES.map(([resource]) => [
      resource,
      (batch?.unmetDemand ?? [])
        .filter(item => item.resource === resource)
        .reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
    ]),
  ), [batch]);

  const runAllocation = async () => {
    window.clearInterval(progressTimer.current);
    setBusy(true);
    setRunStep(0);
    progressTimer.current = window.setInterval(() => {
      setRunStep(current => Math.min(current + 1, ALLOCATION_STEPS.length - 2));
    }, 650);
    try {
      const proposal = await api.runAllocation();
      window.clearInterval(progressTimer.current);
      setBatch(proposal);
      setSummary(current => current
        ? { ...current, latestBatchId: proposal.batchId }
        : current);
      setRunStep(ALLOCATION_STEPS.length - 1);
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Allocation proposal is ready for review.', 'success');
    } catch (requestError) {
      window.clearInterval(progressTimer.current);
      setRunStep(-1);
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
      setBatch(current => ({
        ...current,
        status: batchStatus(approved.status ?? 'approved'),
      }));
      approvalDialog.current?.close();
      toast(isDemo ? 'Saved in demo, nothing is sent' : 'Allocation approved and deliveries created.', 'success');
    } catch (requestError) {
      toast(requestError.message || 'Allocation could not be approved.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openDrawer = async () => {
    drawerDialog.current?.showModal();
    setDrawerLoading(true);
    setDrawerError('');
    try {
      setDeliveries(await api.getReliefFeed());
    } catch (requestError) {
      setDrawerError(requestError.message || 'Deliveries could not be loaded.');
    } finally {
      setDrawerLoading(false);
    }
  };

  const updateDelivery = async (delivery, nextStatus) => {
    setDeliveryBusyId(delivery.deliveryId);
    setDrawerError('');
    try {
      const updated = await api.updateDeliveryStatus(delivery.deliveryId, nextStatus);
      setDeliveries(current => current.map(item => item.deliveryId === delivery.deliveryId
        ? {
            ...item,
            ...updated,
            warehouseName: item.warehouseName,
            ngoName: item.ngoName,
            warehouse: item.warehouse,
            ngo: item.ngo,
          }
        : item));
      toast(isDemo
        ? 'Saved in demo, nothing is sent'
        : nextStatus === 'DISPATCHED' ? 'Delivery marked dispatched.' : 'Delivery marked delivered.', 'success');
    } catch (requestError) {
      setDrawerError(requestError.message || 'Delivery status could not be updated.');
    } finally {
      setDeliveryBusyId('');
    }
  };

  return (
    <div className="ws-content ws-admin-content">
      {error && <p className="ws-form-error ws-page-alert" role="alert">{error}</p>}

      <section className="ws-admin-summary" aria-label="Community operations summary">
        <motion.div
          className="ws-admin-summary__top"
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <article>
            <span>Donors applied</span>
            <strong>{loading ? '—' : <AnimatedNumber value={summary?.donorsApplied ?? 0} />}</strong>
          </article>
          <article>
            <span>NGOs applied</span>
            <strong>{loading ? '—' : <AnimatedNumber value={summary?.ngosApplied ?? 0} />}</strong>
          </article>
          <article>
            <span>Latest batch</span>
            <strong className="ws-admin-batch-id">{summary?.latestBatchId || batch?.batchId || '—'}</strong>
          </article>
        </motion.div>

        <div className="ws-admin-resource-grid">
          {RESOURCES.map(([resource, label], index) => (
            <motion.article
              className="ws-admin-resource-card"
              key={resource}
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: index * 0.06 }}
            >
              <h2>{label}</h2>
              <dl>
                <div><dt>Donated</dt><dd>{loading ? '—' : <AnimatedNumber value={quantity(summary?.byResource, resource)} />}</dd></div>
                <div><dt>Demand</dt><dd>{loading ? '—' : <AnimatedNumber value={quantity(summary?.demandByResource, resource)} />}</dd></div>
                <div><dt>Available stock</dt><dd>{loading ? '—' : <AnimatedNumber value={quantity(summary?.stockByResource, resource)} />}</dd></div>
                <div><dt>Supplied</dt><dd>{loading ? '—' : <AnimatedNumber value={quantity(summary?.suppliedByResource, resource)} />}</dd></div>
                <div><dt>Allocated</dt><dd>{loading ? '—' : <AnimatedNumber value={allocatedByResource[resource]} />}</dd></div>
                <div><dt>Unmet</dt><dd>{loading ? '—' : <AnimatedNumber value={unmetByResource[resource]} />}</dd></div>
              </dl>
            </motion.article>
          ))}
        </div>
      </section>

      <Suspense fallback={<div className="ws-panel ws-map-placeholder" role="status">Loading weather map…</div>}>
        <WeatherMap />
      </Suspense>

      <section className="ws-panel ws-admin-allocation" aria-labelledby="admin-allocation-title">
        <div className="ws-panel-heading">
          <span className="ws-panel-icon" aria-hidden="true">✦</span>
          <div>
            <h2 id="admin-allocation-title">Smart allocation</h2>
            <p>Review the proposal before creating delivery assignments.</p>
          </div>
        </div>

        <div className="ws-admin-run">
          <button type="button" className="ws-button ws-button--indigo ws-admin-run-button"
            onClick={runAllocation} disabled={busy}>
            {runStep >= 0 && runStep < ALLOCATION_STEPS.length - 1
              ? 'Running allocation…'
              : 'Run Allocation'}
          </button>
          {runStep >= 0 && (
            <ol className="ws-allocation-stepper" aria-label="Allocation progress" aria-live="polite">
              {ALLOCATION_STEPS.map((label, index) => (
                <li key={label} className={
                  index < runStep ? 'is-complete' : index === runStep ? 'is-current' : ''
                }>
                  <span>{index < runStep ? '✓' : index + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}
        </div>

        {batch && (
          <>
            <div className="ws-admin-batch-meta">
              <span>Batch <strong>{batch.batchId}</strong></span>
              <span className={`ws-status ws-status--${batch.status}`}>{batch.status.replace(/-/g, ' ')}</span>
            </div>
            {RESOURCES.map(([resource, label]) => {
              const rows = (batch.allocations ?? []).filter(item => item.resource === resource);
              return (
                <section className="ws-admin-resource-table" key={resource} aria-label={`${label} allocation`}>
                  <h3>{label}</h3>
                  {rows.length ? (
                    <div className="ws-table-scroll">
                      <table className="ws-table">
                        <thead>
                          <tr>
                            <th>Warehouse → NGO</th>
                            <th>Quantity</th>
                            <th>Road distance</th>
                            <th>Priority score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, index) => (
                            <tr key={`${row.warehouseId}-${row.ngoId}-${index}`}>
                              <td><strong>{row.warehouseName}</strong><span className="ws-allocation-destination"> → {row.ngoName || row.ngoId}</span></td>
                              <td>{row.quantity}</td>
                              <td>
                                {distanceLabel(row.distanceM)}
                                {row.estimated && <span className="ws-estimated-flag">Estimated distance</span>}
                              </td>
                              <td>{Number(row.priorityScore ?? 0).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="ws-empty-copy">No {label.toLowerCase()} allocations in this batch.</p>}
                </section>
              );
            })}

            <section className="ws-unmet-section" aria-labelledby="unmet-demand-title">
              <h3 id="unmet-demand-title">Unmet demand</h3>
              {!batch.unmetDemand?.length ? (
                <p className="ws-empty-copy">All requested demand is covered by this proposal.</p>
              ) : (
                <ul>
                  {batch.unmetDemand.map((item, index) => {
                    const ngo = ngos.find(candidate => candidate.ngoId === item.ngoId);
                    return (
                      <li
                        key={`${item.ngoId}-${item.resource}-${index}`}
                        className={item.manualReview ? 'ws-unmet-item ws-unmet-item--review' : 'ws-unmet-item'}
                      >
                        <span><strong>{ngo?.name || item.ngoName || item.ngoId}</strong> · {item.resource.replace(/_/g, ' ')}</span>
                        <span>{item.quantity} unfilled</span>
                        {item.manualReview && <strong className="ws-manual-review">Manual review</strong>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {batch.status === 'pending-admin-approval' && (
              <div className="ws-form-actions ws-admin-approve-actions">
                <button type="button" className="ws-button ws-button--butter"
                  onClick={() => approvalDialog.current?.showModal()} disabled={busy}>
                  Approve and create deliveries
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <Suspense fallback={<div className="ws-panel ws-map-placeholder" role="status">Loading relief map…</div>}>
        <ReliefMap onManageDeliveries={openDrawer} />
      </Suspense>

      <dialog ref={approvalDialog} className="ws-confirm-dialog" aria-labelledby="approve-title">
        <h2 id="approve-title">Approve allocation?</h2>
        <p>This creates delivery records for batch <strong>{batch?.batchId}</strong>.</p>
        <div className="ws-form-actions">
          <button type="button" className="ws-button ws-button--quiet"
            onClick={() => approvalDialog.current?.close()} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="ws-button ws-button--butter"
            onClick={approveBatch} disabled={busy}>
            {busy ? 'Approving…' : 'Approve and create deliveries'}
          </button>
        </div>
      </dialog>

      <dialog
        ref={drawerDialog}
        className="ws-delivery-drawer"
        aria-labelledby="delivery-drawer-title"
        onClick={event => {
          if (event.target === drawerDialog.current) drawerDialog.current.close();
        }}
      >
        <header className="ws-delivery-drawer__header">
          <div>
            <p className="ws-eyebrow">Admin controls</p>
            <h2 id="delivery-drawer-title">Delivery status</h2>
          </div>
          <button type="button" className="ws-icon-button" aria-label="Close delivery drawer"
            onClick={() => drawerDialog.current?.close()}>×</button>
        </header>
        {drawerError && <p className="ws-form-error" role="alert">{drawerError}</p>}
        {drawerLoading ? (
          <p className="ws-empty-copy" role="status">Loading deliveries…</p>
        ) : !deliveries.length ? (
          <p className="ws-empty-copy">No deliveries are available.</p>
        ) : (
          <ul className="ws-delivery-admin-list">
            {deliveries.map(delivery => (
              <li key={delivery.deliveryId}>
                <div>
                  <strong>{delivery.quantity} {delivery.resource?.replace(/_/g, ' ')}</strong>
                  <span>{delivery.warehouseName} → {delivery.ngoName || delivery.ngoId}</span>
                  <small className={`ws-status ws-status--${delivery.status}`}>{delivery.status.replace(/-/g, ' ')}</small>
                </div>
                {delivery.status === 'assigned' && (
                  <button type="button" className="ws-button ws-button--indigo ws-button--small"
                    disabled={Boolean(deliveryBusyId)} onClick={() => updateDelivery(delivery, 'DISPATCHED')}>
                    Mark dispatched
                  </button>
                )}
                {delivery.status === 'in-transit' && (
                  <button type="button" className="ws-button ws-button--butter ws-button--small"
                    disabled={Boolean(deliveryBusyId)} onClick={() => updateDelivery(delivery, 'DELIVERED')}>
                    Mark delivered
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </dialog>
    </div>
  );
}
