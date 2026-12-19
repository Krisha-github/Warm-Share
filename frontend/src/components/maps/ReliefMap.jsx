import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { MapContainer, TileLayer } from 'react-leaflet';
import { api } from '../../services/api';

const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 360;
const MAP_CENTER = [26.2, 92.7];
const MAP_ZOOM = 7;
const TILE_SIZE = 256;
const RESOURCES = [
  ['blankets', 'blankets'],
  ['warm_clothes', 'warm clothes'],
  ['tarpaulin_sheets', 'tarpaulin sheets'],
];

function project(point) {
  const longitude = Number(point?.lng);
  const latitude = Number(point?.lat);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  const scale = TILE_SIZE * 2 ** MAP_ZOOM;
  const mercatorY = coordinate => {
    const radians = (coordinate * Math.PI) / 180;
    return (0.5 - Math.asinh(Math.tan(radians)) / (2 * Math.PI)) * scale;
  };
  const centerX = ((MAP_CENTER[1] + 180) / 360) * scale;
  const pointX = ((longitude + 180) / 360) * scale;
  return {
    x: VIEW_WIDTH / 2 + pointX - centerX,
    y: VIEW_HEIGHT / 2 + mercatorY(latitude) - mercatorY(MAP_CENTER[0]),
  };
}

function deliveryStatus(status) {
  if (status === 'in-transit' || status === 'DISPATCHED') return 'dispatched';
  if (status === 'delivered' || status === 'DELIVERED') return 'delivered';
  return 'ready';
}

function arcFor(delivery, index) {
  const start = project(delivery.warehouse);
  const end = project(delivery.ngo);
  if (!start || !end) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const direction = index % 2 === 0 ? 1 : -1;
  const bend = Math.min(42, Math.max(15, length * 0.24)) * direction;
  const control = {
    x: (start.x + end.x) / 2 - (dy / length) * bend,
    y: (start.y + end.y) / 2 + (dx / length) * bend,
  };
  return {
    ...delivery,
    start,
    control,
    end,
    statusKey: deliveryStatus(delivery.status),
    path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
  };
}

function pointOnArc(arc, progress) {
  const inverse = 1 - progress;
  return {
    x: inverse * inverse * arc.start.x
      + 2 * inverse * progress * arc.control.x
      + progress * progress * arc.end.x,
    y: inverse * inverse * arc.start.y
      + 2 * inverse * progress * arc.control.y
      + progress * progress * arc.end.y,
  };
}

function makeNgoStats(ngos, requests, allocations, deliveries) {
  const stats = new Map();
  const get = (ngoId, resource) => {
    const key = `${ngoId}:${resource}`;
    if (!stats.has(key)) stats.set(key, { requested: 0, allotted: 0, delivered: 0 });
    return stats.get(key);
  };

  for (const request of requests) {
    get(request.ngoId, request.resource).requested += Number(request.required ?? 0);
  }
  for (const allocation of allocations) {
    get(allocation.ngoId, allocation.resource).allotted += Number(allocation.quantity ?? 0);
  }
  for (const delivery of deliveries) {
    if (deliveryStatus(delivery.status) === 'delivered') {
      get(delivery.ngoId, delivery.resource).delivered += Number(delivery.quantity ?? 0);
    }
  }

  const allNgoIds = new Set([
    ...ngos.map(ngo => ngo.ngoId),
    ...requests.map(request => request.ngoId),
    ...deliveries.map(delivery => delivery.ngoId),
  ]);
  return [...allNgoIds].map(ngoId => {
    const ngo = ngos.find(item => item.ngoId === ngoId)
      ?? deliveries.find(item => item.ngoId === ngoId)?.ngo
      ?? {};
    const byResource = Object.fromEntries(
      RESOURCES.map(([resource]) => [resource, get(ngoId, resource)]),
    );
    const requested = Object.values(byResource).reduce((sum, item) => sum + item.requested, 0);
    const allotted = Object.values(byResource).reduce((sum, item) => sum + item.allotted, 0);
    const delivered = Object.values(byResource).reduce((sum, item) => sum + item.delivered, 0);
    return {
      ngoId,
      name: ngo.name ?? deliveries.find(item => item.ngoId === ngoId)?.ngoName ?? 'NGO',
      point: project({ lat: ngo.lat ?? deliveries.find(item => item.ngoId === ngoId)?.ngo?.lat,
        lng: ngo.lng ?? deliveries.find(item => item.ngoId === ngoId)?.ngo?.lng }),
      byResource,
      requested,
      allotted,
      delivered,
      fulfilled: allotted > 0 ? Math.min(1, delivered / allotted) : 0,
    };
  }).filter(ngo => ngo.point);
}

function CountUp({ value }) {
  const reducedMotion = useReducedMotion();
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 80, damping: 20 });
  const rounded = useTransform(spring, latest => Math.round(latest));

  useEffect(() => {
    if (reducedMotion) {
      spring.set(value);
      return;
    }
    motionValue.set(value);
  }, [motionValue, reducedMotion, spring, value]);

  return <motion.span>{rounded}</motion.span>;
}

function ParticleLayer({ arcs }) {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const movingArcs = useMemo(
    () => arcs.filter(arc => arc.statusKey === 'dispatched'),
    [arcs],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !parent || !context) return undefined;

    let frame = 0;
    let width = 0;
    let height = 0;
    const resize = () => {
      const bounds = parent.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio * width / VIEW_WIDTH, 0, 0,
        ratio * height / VIEW_HEIGHT, 0, 0);
    };
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(resize);
    observer?.observe(parent);
    resize();

    const draw = timestamp => {
      context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      movingArcs.forEach((arc, index) => {
        const progress = reducedMotion
          ? 0.5
          : ((timestamp / (2300 + (index % 4) * 260) + index * 0.23) % 1);
        const point = pointOnArc(arc, progress);
        context.beginPath();
        context.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
        context.fillStyle = '#F4D35E';
        context.shadowColor = '#F4D35E';
        context.shadowBlur = 12;
        context.fill();
      });
      context.shadowBlur = 0;
      if (!reducedMotion) frame = requestAnimationFrame(draw);
    };
    draw(0);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [movingArcs, reducedMotion]);

  return <canvas ref={canvasRef} className="ws-relief-canvas" aria-hidden="true" />;
}

function ngoTooltip(ngo) {
  return RESOURCES.map(([resource, label]) => {
    const values = ngo.byResource[resource];
    return `${label}: ${values.delivered} / ${values.allotted} / ${values.requested}`;
  }).join(' · ');
}

export default function ReliefMap({ onManageDeliveries }) {
  const reducedMotion = useReducedMotion();
  const activeRef = useRef(true);
  const [deliveries, setDeliveries] = useState([]);
  const [requests, setRequests] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [ngos, setNgos] = useState([]);
  const [feedError, setFeedError] = useState('');
  const [contextError, setContextError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (document.visibilityState === 'hidden') return;
    try {
      const feed = await api.getReliefFeed();
      if (!activeRef.current) return;
      setDeliveries(feed);
      setFeedError('');
    } catch {
      if (activeRef.current) setFeedError('The relief feed could not be refreshed.');
    } finally {
      if (activeRef.current) setLoading(false);
    }
  }, []);

  const loadContext = useCallback(async () => {
    const [requestResult, allocationResult, ngoResult] = await Promise.allSettled([
      api.getRequests(),
      api.getAllocation('latest'),
      api.getNGOs(),
    ]);
    if (!activeRef.current) return;

    const errors = [];
    if (requestResult.status === 'fulfilled') setRequests(requestResult.value);
    else errors.push('NGO demand could not be loaded.');
    if (allocationResult.status === 'fulfilled') {
      setAllocations(allocationResult.value.allocations ?? []);
    } else if (!/API error 404|No allocation batches found/i.test(
      allocationResult.reason?.message ?? '',
    )) {
      errors.push('Allocation details could not be loaded.');
    }
    if (ngoResult.status === 'fulfilled') setNgos(ngoResult.value);
    else errors.push('NGO locations could not be loaded.');
    setContextError(errors.join(' '));
  }, []);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    activeRef.current = true;
    loadContext();
    const poll = async () => {
      if (!active || inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      try {
        await refresh();
      } finally {
        inFlight = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') poll();
    };
    poll();
    const timer = window.setInterval(poll, 15000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      activeRef.current = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [loadContext, refresh]);

  const arcs = useMemo(
    () => deliveries.map(arcFor).filter(Boolean),
    [deliveries],
  );
  const ngoStats = useMemo(
    () => makeNgoStats(ngos, requests, allocations, deliveries),
    [ngos, requests, allocations, deliveries],
  );
  const warehousePoints = useMemo(() => {
    const points = new Map();
    for (const delivery of deliveries) {
      if (delivery.warehouse && !points.has(delivery.warehouseId)) {
        const point = project(delivery.warehouse);
        if (point) points.set(delivery.warehouseId, {
          ...point,
          name: delivery.warehouse.name || delivery.warehouseName,
        });
      }
    }
    return [...points.entries()];
  }, [deliveries]);
  const itemsDelivered = deliveries
    .filter(delivery => deliveryStatus(delivery.status) === 'delivered')
    .reduce((sum, delivery) => sum + Number(delivery.quantity ?? 0), 0);
  const ngosReached = new Set(deliveries
    .filter(delivery => deliveryStatus(delivery.status) === 'delivered')
    .map(delivery => delivery.ngoId)).size;
  const itemsInTransit = deliveries
    .filter(delivery => deliveryStatus(delivery.status) === 'dispatched')
    .reduce((sum, delivery) => sum + Number(delivery.quantity ?? 0), 0);
  const latestDeliveries = useMemo(
    () => [...deliveries]
      .sort((left, right) => (right.dispatchedAt ?? right.deliveredAt ?? right.createdAt ?? '')
        .localeCompare(left.dispatchedAt ?? left.deliveredAt ?? left.createdAt ?? ''))
      .slice(0, 6),
    [deliveries],
  );

  return (
    <section className="ws-panel ws-relief-panel" aria-labelledby="relief-map-title">
      <div className="ws-panel-heading">
        <span className="ws-panel-icon" aria-hidden="true">⌖</span>
        <div>
          <h2 id="relief-map-title">Relief in motion</h2>
          <p>Live movement from warehouses to community partners.</p>
        </div>
        <span className="ws-live-indicator"><i aria-hidden="true" /> Live · 15 sec</span>
        <button type="button" className="ws-button ws-button--quiet ws-relief-manage"
          onClick={onManageDeliveries}>
          Manage deliveries
        </button>
      </div>

      <div className="ws-relief-totals" aria-label="Delivery totals">
        <article><span>Items delivered</span><strong><CountUp value={itemsDelivered} /></strong></article>
        <article><span>NGOs reached</span><strong><CountUp value={ngosReached} /></strong></article>
        <article><span>In transit</span><strong><CountUp value={itemsInTransit} /></strong></article>
      </div>

      {(contextError || feedError) && (
        <p className="ws-form-error" role="alert">
          {[contextError, feedError].filter(Boolean).join(' ')}
        </p>
      )}
      <div className="ws-relief-layout">
        <div className="ws-relief-map-wrap">
          <MapContainer
            className="ws-relief-map-leaflet"
            center={MAP_CENTER}
            zoom={MAP_ZOOM}
            minZoom={4}
            maxZoom={19}
            zoomControl={false}
            scrollWheelZoom={false}
            doubleClickZoom={false}
            touchZoom={false}
            boxZoom={false}
            keyboard={false}
            dragging={false}
            aria-label="Relief deliveries map"
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
          </MapContainer>
          <svg
            className="ws-relief-map-svg"
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            role="img"
            aria-label="Relief deliveries between warehouses and NGOs"
          >
            <defs>
              <pattern id="relief-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(169,164,242,.12)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill="url(#relief-grid)" />
            {arcs.map((arc, index) => (
              <g key={arc.deliveryId}>
                <path
                  d={arc.path}
                  className={`ws-relief-arc ws-relief-arc--${arc.statusKey}`}
                />
                {arc.statusKey === 'delivered' && (
                  <>
                    {!reducedMotion && <circle cx={arc.end.x} cy={arc.end.y} r="8" className="ws-relief-arrival-pulse" />}
                    <g className="ws-relief-check" transform={`translate(${arc.end.x + 8} ${arc.end.y - 10})`}>
                      <circle r="8" />
                      <path d="m-3 0 2 2 4-5" />
                    </g>
                  </>
                )}
              </g>
            ))}
          </svg>
          <ParticleLayer arcs={arcs} />
          <svg
            className="ws-relief-markers-svg"
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            aria-label="Warehouse and NGO locations"
          >
            {warehousePoints.map(([id, warehouse]) => (
              <g key={id} className="ws-relief-warehouse" transform={`translate(${warehouse.x} ${warehouse.y})`}>
                <title>{warehouse.name}</title>
                <rect x="-6" y="-6" width="12" height="12" rx="2" />
              </g>
            ))}
            {ngoStats.map(ngo => {
              const radius = Math.max(10, Math.min(23, 9 + Math.log2(ngo.requested + 1) * 2));
              const circumference = 2 * Math.PI * (radius + 4);
              return (
                <g
                  key={ngo.ngoId}
                  className="ws-relief-ngo"
                  transform={`translate(${ngo.point.x} ${ngo.point.y})`}
                  role="img"
                  aria-label={`${ngo.name}: ${ngoTooltip(ngo)}`}
                >
                  <title>{`${ngo.name} · ${ngoTooltip(ngo)}`}</title>
                  <circle className="ws-relief-ngo__ring-bg" r={radius + 4} />
                  <circle
                    className="ws-relief-ngo__ring"
                    r={radius + 4}
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - ngo.fulfilled)}
                  />
                  <circle className="ws-relief-ngo__bubble" r={radius} />
                  <text y={radius + 15} textAnchor="middle">{ngo.name}</text>
                </g>
              );
            })}
          </svg>
          {!loading && deliveries.length === 0 && (
            <p className="ws-map-empty">No relief deliveries are available yet.</p>
          )}
          <div className="ws-relief-legend">
            <span><i className="ws-relief-legend__warehouse" /> Warehouse</span>
            <span><i className="ws-relief-legend__ngo" /> NGO · ring = delivered / allotted</span>
            <span><i className="ws-relief-legend__line ws-relief-legend__line--ready" /> Ready</span>
            <span><i className="ws-relief-legend__line ws-relief-legend__line--moving" /> Dispatched</span>
            <span><i className="ws-relief-legend__line ws-relief-legend__line--delivered" /> Delivered</span>
          </div>
        </div>

        <aside className="ws-relief-ticker" aria-label="Latest deliveries">
          <h3>Latest deliveries</h3>
          {loading && <p className="ws-empty-copy" role="status">Loading delivery activity…</p>}
          {!loading && !latestDeliveries.length && (
            <p className="ws-empty-copy">Delivery updates will appear here.</p>
          )}
          <ol>
            {latestDeliveries.map(delivery => (
              <li key={delivery.deliveryId}>
                <span className={`ws-ticker-status ws-ticker-status--${deliveryStatus(delivery.status)}`} />
                <div>
                  <strong>{delivery.quantity} {delivery.resource?.replace(/_/g, ' ')}</strong>
                  <span>→ {delivery.ngoName || delivery.ngoId}</span>
                </div>
                <small>{deliveryStatus(delivery.status).replace(/-/g, ' ')}</small>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
