import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { mockWeather } from '../mock/data';
import StatTile from '../components/StatTile';
import WeatherBanner from '../components/WeatherBanner';
import StatusChip from '../components/StatusChip';
import Card from '../components/Card';
import { SkeletonCard } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';

const RESOURCE_LABEL = {
  blankets:'🧣 Blankets', warm_clothes:'🧥 Warm Clothes', tarpaulin_sheets:'⛺ Tarpaulin',
  warmClothes:'🧥 Warm Clothes', tarpaulin:'⛺ Tarpaulin',
};

const container = { hidden:{}, show:{ transition:{ staggerChildren:0.07 } } };
const item      = { hidden:{ opacity:0, y:16 }, show:{ opacity:1, y:0, transition:{ duration:0.35 } } };

export default function Dashboard() {
  const { role } = useAuth();
  const [donations, setDonations] = useState(null);
  const [requests,  setRequests]  = useState(null);
  const [summary,   setSummary]   = useState(null);

  useEffect(() => {
    api.getDonations().then(setDonations).catch(() => setDonations([]));
    api.getRequests().then(setRequests).catch(() => setRequests([]));
    api.getSummary().then(setSummary).catch(() => setSummary({}));
  }, []);

  const loading = !donations || !requests || !summary;

  // ── Stat computation ──────────────────────────────────────────────────
  const totalItems = d =>
    d.items ? Object.values(d.items).reduce((s,v)=>s+v,0) : (d.pledgedQty ?? 0);

  const donorStats = donations ? [
    { label:'My Pledges',  value:donations.length,                                           icon:'📦', accent:'var(--butter-400)' },
    { label:'Items Pledged',value:donations.reduce((s,d)=>s+totalItems(d),0),               icon:'🧣', accent:'var(--indigo-300)' },
    { label:'In Progress', value:donations.filter(d=>['confirmed','received','allocated'].includes(d.status)).length, icon:'✅', accent:'#2F9E6B' },
    { label:'Delivered',   value:donations.filter(d=>d.status==='delivered').length,         icon:'🚚', accent:'var(--indigo-500)' },
  ] : [];

  const ngoStats = requests ? [
    { label:'Open Requests', value:requests.filter(r=>r.status==='open').length,                     icon:'📋', accent:'var(--butter-400)' },
    { label:'Items Needed',  value:requests.reduce((s,r)=>s+r.required,0),                           icon:'📦', accent:'var(--indigo-300)' },
    { label:'People Affected',value:requests.reduce((s,r)=>s+(r.peopleAffected??0),0).toLocaleString(),icon:'👥', accent:'var(--danger)' },
    { label:'High Urgency',  value:requests.filter(r=>r.urgency==='high').length,                    icon:'🚨', accent:'var(--danger)' },
  ] : [];

  const adminStats = summary ? [
    { label:'Donors',       value: summary.donorsApplied ?? donations?.length ?? 0,          icon:'🤲', accent:'var(--butter-400)' },
    { label:'NGOs',         value: summary.ngosApplied ?? 0,                                 icon:'🏥', accent:'var(--indigo-300)' },
    { label:'Open Requests',value: requests?.filter(r=>r.status==='open').length ?? 0,       icon:'📋', accent:'var(--danger)' },
    { label:'Blankets Available', value:(summary.stockByResource?.blankets ?? summary.totalBlankets ?? 0), icon:'🧣', accent:'#2F9E6B' },
  ] : [];

  const stats = role==='donor' ? donorStats : role==='ngo' ? ngoStats : adminStats;

  const TITLES = {
    donor:'My Dashboard', ngo:'NGO Dashboard', admin:'Admin Dashboard',
  };
  const SUBTITLES = {
    donor:'Track your pledges and see your impact.',
    ngo:'Your requests, allocations, and weather alerts.',
    admin:'Platform-wide supply, demand, and operations.',
  };

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.3 }}>
      <div className="page-header">
        <h1>{TITLES[role]}</h1>
        <p>{SUBTITLES[role]}</p>
      </div>

      {role !== 'donor' && <WeatherBanner alerts={mockWeather.alerts} />}

      {loading ? (
        <div className="stat-grid">{[1,2,3,4].map(i=><SkeletonCard key={i}/>)}</div>
      ) : (
        <motion.div className="stat-grid" variants={container} initial="hidden" animate="show">
          {stats.map((s,i) => (
            <motion.div key={i} variants={item}>
              <StatTile {...s} />
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="row">
        {/* Recent donations */}
        <Card>
          <div className="card__header">
            <span className="card__title">
              {role==='donor' ? 'My Recent Pledges' : 'Recent Donations'}
            </span>
          </div>
          {!donations ? (
            <><SkeletonCard/><SkeletonCard/></>
          ) : donations.length === 0 ? (
            <EmptyState icon="📭" title="No pledges yet" message="Submit your first pledge from the Marketplace." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th>Donor</th><th>Items</th><th>Status</th><th>Date</th>
                </tr></thead>
                <tbody>
                  {donations.slice(0,6).map(d => (
                    <tr key={d.donationId}>
                      <td style={{fontWeight:500}}>{d.donorName || d.donorId}</td>
                      <td className="text-muted text-sm">
                        {d.items
                          ? Object.entries(d.items)
                              .filter(([,v])=>v>0)
                              .map(([k,v])=>`${v} ${RESOURCE_LABEL[k]||k}`)
                              .join(', ')
                          : `${d.pledgedQty} ${RESOURCE_LABEL[d.resource]||d.resource}`
                        }
                      </td>
                      <td><StatusChip status={d.status}/></td>
                      <td className="text-muted text-sm">{new Date(d.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Impact / requests panel */}
        {role === 'donor' && summary && (
          <Card className="impact-panel">
            <div className="card__header"><span className="card__title">Platform Impact</span></div>
            {[
              { label:'People Reached',          value:(summary.peopleReached ?? 0).toLocaleString() },
              { label:'NGOs Served',              value: summary.ngosServed ?? 0 },
              { label:'Blankets Distributed',     value: summary.totalBlankets ?? 0 },
              { label:'Warm Clothes Distributed', value: summary.totalWarmClothes ?? 0 },
              { label:'Tarpaulins Distributed',   value: summary.totalTarpaulin ?? 0 },
              { label:'Deliveries Completed',     value: summary.deliveriesCompleted ?? 0 },
            ].map(r => (
              <div key={r.label} className="impact-row">
                <span className="impact-row__label">{r.label}</span>
                <span className="impact-row__value">{r.value}</span>
              </div>
            ))}
          </Card>
        )}

        {(role==='ngo' || role==='admin') && requests && (
          <Card>
            <div className="card__header"><span className="card__title">Recent Requests</span></div>
            {requests.length === 0 ? (
              <EmptyState icon="📋" title="No requests yet"/>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>NGO</th><th>Resource</th><th>Needed</th><th>Urgency</th></tr></thead>
                  <tbody>
                    {requests.slice(0,6).map(r=>(
                      <tr key={r.requestId}>
                        <td style={{fontWeight:500}}>{r.ngoName}</td>
                        <td>{RESOURCE_LABEL[r.resource]||r.resource}</td>
                        <td>{r.required}</td>
                        <td><StatusChip status={r.urgency}/></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>
    </motion.div>
  );
}
