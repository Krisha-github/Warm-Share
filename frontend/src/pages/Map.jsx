import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Card from '../components/Card';
import StatusChip from '../components/StatusChip';

// Fix leaflet default icon paths broken by Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const makeIcon = (color) =>
  L.divIcon({
    html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

const ZONE_COLORS = { cold: '#3b82f6', rain: '#10b981', default: '#f59e0b' };
const RESOURCE_FILTERS = ['all', 'blankets', 'warmClothes', 'tarpaulin'];
const RESOURCE_ICONS = { blankets: '🧣', warmClothes: '🧥', tarpaulin: '⛺', all: '📦' };

export default function ReliefMap() {
  const { role } = useAuth();
  const [ngos, setNgos] = useState([]);
  const [weather, setWeather] = useState(null);
  const [impact, setImpact] = useState(null);
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    // Import NGO list directly from mock data (no dedicated API endpoint yet)
    import('../mock/data').then(m => {
      setNgos(m.mockNGOs);
    });
    api.getWeather().then(setWeather);
    api.getImpact().then(setImpact);
    api.getRequests().then(setRequests);
  }, []);

  const getZone = (ngoId) =>
    weather?.zones?.find(z => z.ngoId === ngoId)?.condition || 'default';

  const filteredRequests =
    filter === 'all' ? requests : requests.filter(r => r.resource === filter);
  const visibleNgoIds = new Set(filteredRequests.map(r => r.ngoId));
  const visibleNgos =
    filter === 'all' ? ngos : ngos.filter(n => visibleNgoIds.has(n.ngoId));

  return (
    <div>
      <div
        className="page-header"
        style={{
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'flex-start', flexWrap: 'wrap',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <h1>Live Relief Map</h1>
          <p>NGO locations, weather conditions, and resource needs across Northeast India.</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          {RESOURCE_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-full)',
                border: '1.5px solid var(--clr-border)',
                background: filter === f ? 'var(--clr-navy)' : 'var(--surface-1)',
                color: filter === f ? '#fff' : 'var(--clr-text)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {RESOURCE_ICONS[f]}{' '}
              {f === 'all' ? 'All' :
               f === 'warmClothes' ? 'Warm Clothes' :
               f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="map-layout">
        <div className="map-container">
          <MapContainer
            center={[26.2, 92.5]}
            zoom={6}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {visibleNgos.map(ngo => {
              const zone  = getZone(ngo.ngoId);
              const color = ZONE_COLORS[zone];
              const ngoRequests = requests.filter(
                r => r.ngoId === ngo.ngoId && (filter === 'all' || r.resource === filter)
              );
              return (
                <Marker
                  key={ngo.ngoId}
                  position={[ngo.lat, ngo.lng]}
                  icon={makeIcon(color)}
                >
                  <Popup>
                    <div style={{ minWidth: 180 }}>
                      <strong style={{ fontFamily: 'sans-serif', fontSize: 13 }}>
                        {ngo.name}
                      </strong>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>
                        {ngo.district}, {ngo.state}
                      </div>
                      {ngoRequests.map(r => (
                        <div key={r.requestId} style={{ fontSize: 12, marginBottom: 4 }}>
                          {r.resource}: needs <strong>{r.required}</strong>, stock {r.currentStock}
                          {' '}
                          <span style={{
                            background:
                              r.urgency === 'high'   ? '#fee2e2' :
                              r.urgency === 'medium' ? '#fef3c7' : '#d1fae5',
                            padding: '1px 6px',
                            borderRadius: 9,
                            fontSize: 11,
                            fontWeight: 600,
                          }}>
                            {r.urgency}
                          </span>
                        </div>
                      ))}
                      {ngoRequests.length === 0 && (
                        <div style={{ fontSize: 12, color: '#666' }}>
                          No requests for selected filter.
                        </div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>

        <div className="map-sidebar">
          {/* Legend */}
          <Card>
            <div className="card__header" style={{ marginBottom: 'var(--space-4)' }}>
              <span className="card__title">Legend</span>
            </div>
            <div className="map-legend">
              <div className="legend-item">
                <div className="legend-dot" style={{ background: ZONE_COLORS.cold }} />
                Cold wave zone
              </div>
              <div className="legend-item">
                <div className="legend-dot" style={{ background: ZONE_COLORS.rain }} />
                Heavy rainfall zone
              </div>
              <div className="legend-item">
                <div className="legend-dot" style={{ background: ZONE_COLORS.default }} />
                General area
              </div>
            </div>
            {weather && (
              <div style={{
                marginTop: 'var(--space-4)',
                paddingTop: 'var(--space-4)',
                borderTop: '1px solid var(--clr-border)',
              }}>
                <div style={{
                  fontSize: 'var(--text-xs)', fontWeight: 700,
                  color: 'var(--clr-text-muted)', marginBottom: 'var(--space-2)',
                  textTransform: 'uppercase', letterSpacing: '0.05em',
                }}>
                  Active Alerts
                </div>
                {weather.alerts.map((a, i) => (
                  <div key={i} style={{
                    fontSize: 'var(--text-xs)', padding: 'var(--space-2)',
                    background: a.type === 'cold' ? '#eff6ff' : '#ecfdf5',
                    borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-2)',
                    color: a.type === 'cold' ? '#1e40af' : '#065f46',
                  }}>
                    {a.message}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Impact — visible to donors and admin */}
          {(role === 'donor' || role === 'admin') && impact && (
            <Card className="impact-panel">
              <div className="card__header" style={{ marginBottom: 'var(--space-4)' }}>
                <span className="card__title">Platform Impact</span>
              </div>
              {[
                { label: 'People Reached',  value: impact.peopleReached.toLocaleString() },
                { label: 'NGOs Served',     value: impact.ngosServed },
                { label: 'Blankets',        value: impact.totalBlankets },
                { label: 'Warm Clothes',    value: impact.totalWarmClothes },
                { label: 'Tarpaulins',      value: impact.totalTarpaulin },
              ].map(r => (
                <div key={r.label} className="impact-row">
                  <span className="impact-row__label">{r.label}</span>
                  <span className="impact-row__value">{r.value}</span>
                </div>
              ))}
            </Card>
          )}

          {/* Request summary */}
          <Card>
            <div className="card__header" style={{ marginBottom: 'var(--space-4)' }}>
              <span className="card__title">Active Requests</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {(filter === 'all' ? requests : requests.filter(r => r.resource === filter))
                .slice(0, 6)
                .map(r => (
                  <div key={r.requestId} style={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center', fontSize: 'var(--text-xs)',
                    padding: 'var(--space-2) 0',
                    borderBottom: '1px solid var(--clr-border)',
                  }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.ngoName}</div>
                      <div style={{ color: 'var(--clr-text-muted)' }}>
                        needs {r.required} {r.resource}
                      </div>
                    </div>
                    <StatusChip status={r.urgency} />
                  </div>
                ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
