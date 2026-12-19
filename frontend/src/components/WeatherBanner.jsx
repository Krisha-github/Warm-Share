export default function WeatherBanner({ alerts = [] }) {
  if (!alerts.length) return null;
  return (
    <div className="weather-banner" role="alert">
      <span className="weather-banner__icon" aria-hidden="true">🌨️</span>
      <div className="weather-banner__alerts">
        {alerts.map((a, i) => (
          <span key={i} className={`weather-alert weather-alert--${a.type}`}>
            {a.message}
          </span>
        ))}
      </div>
    </div>
  );
}
