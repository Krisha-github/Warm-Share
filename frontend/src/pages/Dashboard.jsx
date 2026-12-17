import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import StatTile from '../components/StatTile';
import WeatherBanner from '../components/WeatherBanner';
import StatusChip from '../components/StatusChip';
import Card from '../components/Card';
import Skeleton, { SkeletonCard } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';

const RESOURCE_LABELS = {
  blankets:    '🧣 Blankets',
  warmClothes: '🧥 Warm Clothes',
  tarpaulin:   '⛺ Tarpaulin',
};

export default function Dashboard() {
  const { role } = useAuth();
  const [donations, setDonations] = useState(null);
  const [requests, setRequests] = useState(null);
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    api.getDonations().then(setDonations);
    api.getRequests().then(setRequests);
    api.getImpact().then(setImpact);
  }, []);

  const loading = !donations || !requests || !impact;

  const totalItems = (d) =>
    Object.values(d.items || {}).reduce((s, v) => s + v, 0);

  const donorStats = donations ? [
    { label: 'My Pledges',    value: donations.length,                                                                             icon: '📦', accent: 'var(--clr-amber)'     },
    { label: 'Items Pledged', value: donations.reduce((s, d) => s + totalItems(d), 0),                                            icon: '🧣', accent: 'var(--clr-blue-cold)' },
    { label: 'Confirmed',     value: donations.filter(d => ['confirmed','received','allocated','delivered'].includes(d.status)).length, icon: '✅', accent: 'var(--clr-success)'   },
    { label: 'Delivered',     value: donations.filter(d => d.status === 'delivered').length,                                      icon: '🚚', accent: '#6d28d9'              },
  ] : [];

  const ngoStats = requests ? [
    { label: 'Open Requests',   value: requests.filter(r => r.status === 'open').length,              icon: '📋', accent: 'var(--clr-amber)'     },
    { label: 'Items Requested', value: requests.reduce((s, r) => s + r.required, 0),                 icon: '📦', accent: 'var(--clr-blue-cold)' },
    { label: 'People Affected', value: requests.reduce((s, r) => s + r.peopleAffected, 0),           icon: '👥', accent: 'var(--clr-danger)'     },
    { label: 'High Urgency',    value: requests.filter(r => r.urgency === 'high').length,             icon: '🚨', accent: 'var(--clr-danger)'     },
  ] : [];

  const adminStats = donations && requests ? [
    { label: 'Total Donations',  value: donations.length,                                                                                                       icon: '📦', accent: 'var(--clr-amber)'     },
    { label: 'Items Available',  value: donations.filter(d => ['confirmed','received'].includes(d.status)).reduce((s, d) => s + totalItems(d), 0),              icon: '✅', accent: 'var(--clr-success)'   },
    { label: 'Open Requests',    value: requests.length,                                                                                                        icon: '📋', accent: 'var(--clr-blue-cold)' },
    { label: 'Unmet Demand',     value: requests.reduce((s, r) => s + r.required, 0),                                                                          icon: '⚠️', accent: 'var(--clr-danger)'     },
  ] : [];

  const stats =
    role === 'donor' ? donorStats :
    role === 'ngo'   ? ngoStats   :
    adminStats;

  return (
    <div>
      <div className="page-header">
        <h1>
          {role === 'donor' ? 'My Dashboard' :
           role === 'ngo'   ? 'NGO Dashboard' :
           'Admin Dashboard'}
        </h1>
        <p>
          {role === 'donor' ? 'Track your pledges and see the impact.' :
           role === 'ngo'   ? 'Your requests, allocations, and weather alerts.' :
           'Platform-wide supply, demand, and operations.'}
        </p>
      </div>

      {role !== 'donor' && <WeatherBanner />}

      {loading ? (
        <div className="stat-grid">
          {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
        </div>
      ) : (
        <div className="stat-grid">
          {stats.map((s, i) => <StatTile key={i} {...s} />)}
        </div>
      )}

      <div className="row">
        {/* Recent Donations */}
        <Card>
          <div className="card__header">
            <span className="card__title">
              {role === 'donor' ? 'My Recent Pledges' : 'Recent Donations'}
            </span>
          </div>
          {loading ? (
            <>
              <Skeleton width="100%" height="2.5rem" />
              <Skeleton width="100%" height="2.5rem" />
              <Skeleton width="80%"  height="2.5rem" />
            </>
          ) : donations.length === 0 ? (
            <EmptyState
              icon="📭"
              title="No pledges yet"
              message="Submit your first pledge from the Marketplace."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Donor</th>
                    <th>Items</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.slice(0, 5).map(d => (
                    <tr key={d.donationId}>
                      <td>{d.donorName || d.donorId}</td>
                      <td style={{ fontSize: 'var(--text-xs)', color: 'var(--clr-text-muted)' }}>
                        {Object.entries(d.items)
                          .map(([k, v]) => `${v} ${RESOURCE_LABELS[k] || k}`)
                          .join(', ')}
                      </td>
                      <td><StatusChip status={d.status} /></td>
                      <td style={{ color: 'var(--clr-text-muted)' }}>
                        {new Date(d.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Impact panel — donors */}
        {role === 'donor' && impact && (
          <Card className="impact-panel">
            <div className="card__header">
              <span className="card__title">Platform Impact</span>
            </div>
            <div>
              {[
                { label: 'People Reached',           value: impact.peopleReached.toLocaleString() },
                { label: 'NGOs Served',              value: impact.ngosServed },
                { label: 'Blankets Distributed',     value: impact.totalBlankets },
                { label: 'Warm Clothes Distributed', value: impact.totalWarmClothes },
                { label: 'Tarpaulins Distributed',   value: impact.totalTarpaulin },
                { label: 'Deliveries Completed',     value: impact.deliveriesCompleted },
              ].map(r => (
                <div key={r.label} className="impact-row">
                  <span className="impact-row__label">{r.label}</span>
                  <span className="impact-row__value">{r.value}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Requests panel — ngo / admin */}
        {(role === 'ngo' || role === 'admin') && requests && (
          <Card>
            <div className="card__header">
              <span className="card__title">Recent Requests</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NGO</th>
                    <th>Resource</th>
                    <th>Needed</th>
                    <th>Urgency</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.slice(0, 5).map(r => (
                    <tr key={r.requestId}>
                      <td>{r.ngoName}</td>
                      <td>{RESOURCE_LABELS[r.resource] || r.resource}</td>
                      <td>{r.required}</td>
                      <td><StatusChip status={r.urgency} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
