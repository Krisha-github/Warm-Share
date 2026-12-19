import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import 'leaflet/dist/leaflet.css';

const RESOURCE_LABELS = [
  ['blankets', 'Blankets'],
  ['warm_clothes', 'Warm clothes'],
  ['tarpaulin_sheets', 'Tarpaulin sheets'],
];

const DEFAULT_CENTER = [26.2, 92];

function mapColorLevel(zone, mode) {
  const scores = zone.scores ?? {};
  const score = mode === 'cold'
    ? Math.max(Number(scores.blankets ?? 0), Number(scores.warm_clothes ?? 0))
    : Number(scores.tarpaulin_sheets ?? 0);
  if (score >= 0.8) return 5;
  if (score >= 0.6) return 4;
  if (score >= 0.4) return 3;
  if (score >= 0.2) return 2;
  return 1;
}

function hasCoordinates(zone) {
  return zone.lat !== null && zone.lat !== undefined
    && zone.lng !== null && zone.lng !== undefined
    && Number.isFinite(Number(zone.lat)) && Number.isFinite(Number(zone.lng));
}

function zoneIcon(level, alertLevel) {
  const alert = ['LOW', 'MEDIUM', 'HIGH'].includes(alertLevel) ? alertLevel.toLowerCase() : 'low';
  return L.divIcon({
    className: `ws-weather-zone ws-weather-zone--wx-${level} ws-weather-zone--${alert}`,
    html: '<span class="ws-weather-zone__glow" aria-hidden="true"></span>',
    iconSize: [116, 116],
    iconAnchor: [58, 58],
  });
}

function MapResizeInvalidator() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const invalidate = () => map.invalidateSize({ pan: false });
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(invalidate);
    observer?.observe(container);
    window.addEventListener('resize', invalidate);
    invalidate();

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', invalidate);
    };
  }, [map]);

  return null;
}

function MapExtent({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points.length) {
      map.fitBounds(points, { padding: [24, 24], maxZoom: 7 });
    } else {
      map.setView(DEFAULT_CENTER, 6);
    }
  }, [map, points]);

  return null;
}

function formatValue(value, suffix = '') {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}${suffix}` : '—';
}

export default function WeatherMap() {
  const { role, userId } = useAuth();
  const [mode, setMode] = useState('cold');
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.getWeather()
      .then(records => {
        if (active) setZones(records);
      })
      .catch(() => {
        if (active) setError('Weather data could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const visibleZones = useMemo(
    () => role === 'NGO' ? zones.filter(zone => zone.ngoId === userId) : zones,
    [role, userId, zones],
  );
  const points = useMemo(
    () => visibleZones
      .filter(hasCoordinates)
      .map(zone => [Number(zone.lat), Number(zone.lng)]),
    [visibleZones],
  );
  const updatedTimes = visibleZones
    .map(zone => zone.fetchedAt)
    .filter(Boolean)
    .sort();
  const lastUpdated = updatedTimes[updatedTimes.length - 1];

  return (
    <section className="ws-panel ws-weather-card" aria-labelledby="weather-map-title">
      <div className="ws-panel-heading">
        <span className="ws-panel-icon ws-panel-icon--soft" aria-hidden="true">☼</span>
        <div>
          <h2 id="weather-map-title">Weather outlook</h2>
          <p>Weather-aware relief planning by NGO zone.</p>
        </div>
      </div>

      <div className="ws-weather-toolbar">
        <div className="ws-weather-toggle" role="group" aria-label="Weather layer">
          <button type="button" aria-pressed={mode === 'cold'} onClick={() => setMode('cold')}>
            Cold
          </button>
          <button type="button" aria-pressed={mode === 'rain'} onClick={() => setMode('rain')}>
            Rain
          </button>
        </div>
        <span className="ws-weather-updated">
          {lastUpdated
            ? `Last updated ${new Date(lastUpdated).toLocaleString()}`
            : loading ? 'Loading forecast…' : 'Forecast update unavailable'}
        </span>
      </div>

      {error && <p className="ws-form-error" role="alert">{error}</p>}
      <div className="ws-weather-map-wrap">
        <MapContainer
          className="ws-weather-map"
          center={DEFAULT_CENTER}
          zoom={6}
          minZoom={4}
          maxZoom={11}
          scrollWheelZoom={false}
          attributionControl={false}
          aria-label="Weather map of NGO zones"
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution="&copy; OpenStreetMap contributors &copy; CARTO"
          />
          <MapResizeInvalidator />
          <MapExtent points={points} />
          {visibleZones.map(zone => {
            const level = mapColorLevel(zone, mode);
            const alertLevel = ['LOW', 'MEDIUM', 'HIGH'].includes(zone.alertLevel)
              ? zone.alertLevel
              : 'LOW';
            const scores = zone.scores ?? {};
            if (!hasCoordinates(zone)) {
              return null;
            }

            return (
              <Marker
                key={zone.ngoId}
                position={[Number(zone.lat), Number(zone.lng)]}
                icon={zoneIcon(level, alertLevel)}
                keyboard
                title={`${zone.district || zone.ngoName} weather zone`}
              >
                <Popup>
                  <div className="ws-weather-popup">
                    <strong>{zone.district || zone.ngoName}</strong>
                    <span>{zone.ngoName}</span>
                    <span>Minimum temperature · 48 h: {formatValue(zone.minTempC, '°C')}</span>
                    <span>Rainfall: {formatValue(zone.totalRainMm, ' mm')}</span>
                    <span className={`ws-alert-chip ws-alert-chip--${alertLevel.toLowerCase()}`}>
                      {alertLevel}
                    </span>
                    <div className="ws-weather-scores">
                      {RESOURCE_LABELS.map(([resource, label]) => (
                        <span key={resource}>
                          {label}: {Math.round(Number(scores[resource] ?? 0) * 100)}%
                        </span>
                      ))}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
        {!loading && !error && !visibleZones.length && (
          <p className="ws-map-empty">No weather zones are available for this account.</p>
        )}
        <span className="ws-weather-attribution">
        &copy; OpenStreetMap contributors &middot; &copy; CARTO
        </span>
      </div>
      <div className="ws-weather-footer">
        <div className="ws-weather-legend" aria-label="Weather intensity legend">
          <span>Lower impact</span>
          {[1, 2, 3, 4, 5].map(level => (
            <i key={level} className={`ws-weather-legend__swatch ws-weather-legend__swatch--${level}`} />
          ))}
          <span>Higher impact</span>
        </div>
        <span className="ws-weather-mode-label">
          {mode === 'cold' ? 'Cold-response score' : 'Rain-response score'}
        </span>
      </div>
    </section>
  );
}
