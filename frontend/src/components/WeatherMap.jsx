export default function WeatherMap() {
  return (
    <section className="ws-panel ws-weather-card" aria-labelledby="weather-map-title">
      <div className="ws-panel-heading">
        <span className="ws-panel-icon ws-panel-icon--soft" aria-hidden="true">☼</span>
        <div>
          <h2 id="weather-map-title">Weather outlook</h2>
          <p>Weather-aware relief planning for your district.</p>
        </div>
        <span className="ws-coming-soon">Map preview coming soon</span>
      </div>
      <div className="ws-weather-placeholder" role="img" aria-label="Weather map preview placeholder">
        <svg viewBox="0 0 640 180" fill="none" aria-hidden="true">
          <path d="M40 118c46-50 86-47 129-9s73 43 114 0 74-46 114-4 86 31 126-8 61-23 89 2" stroke="var(--indigo-300)" strokeWidth="2" strokeDasharray="5 7" />
          <path d="m93 74 31-23 35 15-6 34-32 19-32-14 4-31ZM271 53l36-14 29 21-4 36-32 20-31-23 2-40ZM451 87l35-22 35 15 1 36-34 18-33-14-4-33Z" fill="var(--indigo-100)" stroke="var(--indigo-500)" strokeWidth="2" />
          <circle cx="142" cy="85" r="6" fill="var(--butter-500)" stroke="var(--indigo-900)" strokeWidth="2" />
          <circle cx="304" cy="69" r="6" fill="var(--butter-500)" stroke="var(--indigo-900)" strokeWidth="2" />
          <circle cx="502" cy="99" r="6" fill="var(--butter-500)" stroke="var(--indigo-900)" strokeWidth="2" />
          <path d="M34 145h572" stroke="var(--border-strong)" strokeWidth="1" />
        </svg>
        <div className="ws-weather-caption">
          <span>District weather layers</span>
          <span>Forecast detail will appear here</span>
        </div>
      </div>
    </section>
  );
}
