import { mockWeather } from '../mock/data';

export default function WeatherBanner() {
  const alerts = mockWeather.alerts;
  if (!alerts.length) return null;
  return (
    <div className="weather-banner">
      <span className="weather-banner__icon">🌨️</span>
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
