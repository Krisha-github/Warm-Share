import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { buildDonationBody, buildRequestBody } from '../services/adapters';
import { useToast } from '../components/Toast';
import Card from '../components/Card';
import Button from '../components/Button';
import FormField from '../components/FormField';
import StatusChip from '../components/StatusChip';
import EmptyState from '../components/EmptyState';

const RESOURCE_LABEL = {
  blankets:'Blankets', warm_clothes:'Warm Clothes', warmClothes:'Warm Clothes',
  tarpaulin_sheets:'Tarpaulin Sheets', tarpaulin:'Tarpaulin Sheets',
};

// ── Quantity stepper ────────────────────────────────────────────────────────
function Stepper({ value, onChange, label }) {
  return (
    <div className="qty-stepper" role="group" aria-label={`${label} quantity`}>
      <button type="button" className="qty-stepper__btn" aria-label="Decrease" onClick={() => onChange(Math.max(0, value - 10))}>−</button>
      <span className="qty-stepper__val" aria-live="polite">{value}</span>
      <button type="button" className="qty-stepper__btn" aria-label="Increase" onClick={() => onChange(value + 10)}>+</button>
    </div>
  );
}

// ── Resource SVG icons (no emoji, accessibility-safe) ─────────────────────
const ResourceIcon = ({ type }) => {
  if (type === 'blankets')
    return <svg className="resource-card__icon" viewBox="0 0 56 56" fill="none" aria-hidden="true"><rect x="8" y="14" width="40" height="28" rx="4" fill="#E4E2FB"/><path d="M8 24h40M8 32h40" stroke="#6C63E6" strokeWidth="2"/><rect x="8" y="14" width="40" height="28" rx="4" stroke="#6C63E6" strokeWidth="1.5"/></svg>;
  if (type === 'warmClothes' || type === 'warm_clothes')
    return <svg className="resource-card__icon" viewBox="0 0 56 56" fill="none" aria-hidden="true"><path d="M20 10l-12 8v8h8v20h24V26h8V18l-12-8-8 4-8-4z" fill="#FCEFB4" stroke="#E9BE2E" strokeWidth="1.5"/></svg>;
  return <svg className="resource-card__icon" viewBox="0 0 56 56" fill="none" aria-hidden="true"><rect x="8" y="20" width="40" height="22" rx="3" fill="#E4E2FB" stroke="#6C63E6" strokeWidth="1.5"/><path d="M8 20l8-10h24l8 10" stroke="#6C63E6" strokeWidth="1.5"/><line x1="28" y1="20" x2="28" y2="42" stroke="#6C63E6" strokeWidth="1" strokeDasharray="3 2"/></svg>;
};

const RESOURCES = [
  { key:'blankets',    label:'Blankets',       desc:'Warm blankets for cold nights' },
  { key:'warmClothes', label:'Warm Clothes',   desc:'General sizing — no size inventory' },
  { key:'tarpaulin',   label:'Tarpaulin Sheets', desc:'Shelter cover for heavy rain areas' },
];

// ═══ Donor view ═══════════════════════════════════════════════════════════
function DonorView() {
  const toast = useToast();
  const [qty, setQty]       = useState({ blankets:0, warmClothes:0, tarpaulin:0 });
  const [form, setForm]     = useState({ name:'', phone:'', street:'', locality:'', city:'', district:'', state:'', pincode:'', collectionMode:'DROP_OFF' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted]   = useState(0);
  const [donations, setDonations]   = useState(null);

  useEffect(() => { api.getDonationsMine().then(setDonations).catch(()=>setDonations([])); }, [submitted]);

  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.name.trim() || form.name.trim().length < 2)  e.name     = 'Full name is required (2+ characters).';
    const ph = form.phone.replace(/\s/g,'').replace(/^\+?91/,'');
    if (!/^[6-9]\d{9}$/.test(ph))                          e.phone    = 'Enter a valid 10-digit Indian mobile number.';
    if (!form.street.trim())    e.street   = 'Street is required.';
    if (!form.city.trim())      e.city     = 'City is required.';
    if (!form.district.trim())  e.district = 'District is required.';
    if (!form.state.trim())     e.state    = 'State is required.';
    if (!form.pincode.trim())   e.pincode  = 'Pincode is required.';
    if (Object.values(qty).every(v=>v===0)) e.qty = 'Please add at least one item.';
    return e;
  };

  const handleSubmit = async ev => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSubmitting(true);
    try {
      await api.createDonation(buildDonationBody({ ...form, ...qty }));
      toast('Pledge submitted — thank you! 🧣', 'success');
      setQty({ blankets:0, warmClothes:0, tarpaulin:0 });
      setForm({ name:'', phone:'', street:'', locality:'', city:'', district:'', state:'', pincode:'', collectionMode:'DROP_OFF' });
      setErrors({});
      setSubmitted(s => s+1);
    } catch (err) {
      toast(err.message || 'Submission failed. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{duration:0.3}}>
      <div className="page-header">
        <h1>Donation Marketplace</h1>
        <p>Pledge winter relief items to NGOs across Northeast India.</p>
      </div>
      <div className="row">
        <Card style={{ maxWidth:580 }}>
          <div className="pledge-disclaimer">
            <span>⚠️</span>
            <span><strong>Note:</strong> A pledge is <em>not</em> the same as physically delivering items. After pledging, our team contacts you to arrange collection. Items count as available only once confirmed at the warehouse.</span>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <h3 style={{ marginBottom:'var(--space-4)', fontFamily:'var(--font-display)' }}>What can you donate?</h3>
            {errors.qty && <p style={{ color:'var(--danger)', fontSize:'var(--text-sm)', marginBottom:'var(--space-3)' }} role="alert">{errors.qty}</p>}

            <div className="resource-cards">
              {RESOURCES.map(r => (
                <div key={r.key} className={`resource-card ${qty[r.key]>0?'resource-card--active':''}`}>
                  <ResourceIcon type={r.key}/>
                  <span className="resource-card__label">{r.label}</span>
                  <span className="resource-card__desc">{r.desc}</span>
                  <Stepper label={r.label} value={qty[r.key]} onChange={v=>setQty(q=>({...q,[r.key]:v}))}/>
                </div>
              ))}
            </div>

            <h3 style={{ margin:'var(--space-5) 0 var(--space-4)', fontFamily:'var(--font-display)' }}>Your details</h3>
            <div className="row" style={{ gap:'var(--space-3)' }}>
              <FormField label="Full Name" required error={errors.name}><input type="text" value={form.name} onChange={f('name')} placeholder="e.g. Rahul Sharma"/></FormField>
              <FormField label="Mobile Number" required error={errors.phone}><input type="tel" value={form.phone} onChange={f('phone')} placeholder="10-digit number"/></FormField>
            </div>
            <FormField label="Street Address" required error={errors.street}><input type="text" value={form.street} onChange={f('street')} placeholder="House/Flat no., Street"/></FormField>
            <div className="row" style={{ gap:'var(--space-3)' }}>
              <FormField label="Locality / Area"><input type="text" value={form.locality} onChange={f('locality')} placeholder="Locality or area"/></FormField>
              <FormField label="City" required error={errors.city}><input type="text" value={form.city} onChange={f('city')} placeholder="City"/></FormField>
            </div>
            <div className="row" style={{ gap:'var(--space-3)' }}>
              <FormField label="District" required error={errors.district}><input type="text" value={form.district} onChange={f('district')} placeholder="District"/></FormField>
              <FormField label="State" required error={errors.state}><input type="text" value={form.state} onChange={f('state')} placeholder="State"/></FormField>
              <FormField label="Pincode" required error={errors.pincode}><input type="text" value={form.pincode} onChange={f('pincode')} placeholder="6-digit pincode"/></FormField>
            </div>
            <FormField label="Collection Mode" required>
              <select value={form.collectionMode} onChange={f('collectionMode')}>
                <option value="DROP_OFF">I will drop off at the nearest collection centre</option>
                <option value="PICKUP">Please arrange a pickup from my address</option>
              </select>
            </FormField>

            <Button type="submit" variant="primary" size="lg" loading={submitting} style={{ width:'100%', marginTop:'var(--space-2)' }}>
              Submit Pledge
            </Button>
          </form>
        </Card>

        <Card>
          <div className="card__header"><span className="card__title">My Pledges</span></div>
          {!donations ? <p className="text-muted">Loading…</p> :
          donations.length===0 ? <EmptyState icon="📭" title="No pledges yet" message="Submit your first pledge above."/> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Resource</th><th>Qty</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {donations.map(d=>(
                    <tr key={d.donationId}>
                      <td>{RESOURCE_LABEL[d.resource]||d.resource||Object.keys(d.items||{}).filter(k=>(d.items[k]??0)>0).map(k=>RESOURCE_LABEL[k]).join(', ')}</td>
                      <td style={{fontWeight:700}}>{d.pledgedQty || Object.values(d.items||{}).reduce((s,v)=>s+v,0)}</td>
                      <td><StatusChip status={d.status}/></td>
                      <td className="text-muted text-sm">{new Date(d.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Outcomes — where your goods went */}
          {donations?.some(d=>(d.outcomes??[]).length>0) && (
            <div style={{ marginTop:'var(--space-6)', paddingTop:'var(--space-5)', borderTop:'1px solid var(--border)' }}>
              <div className="card__title" style={{ marginBottom:'var(--space-4)' }}>Where your items went</div>
              <div className="timeline">
                {donations.flatMap(d=>d.outcomes??[]).map((o,i)=>(
                  <div key={i} className="timeline-item">
                    <div className="timeline-item__dot timeline-item__dot--done">✓</div>
                    <div className="timeline-item__content">
                      <div className="timeline-item__label">{o.ngoName} · {o.district}</div>
                      <div className="timeline-item__sub">{o.quantity} {RESOURCE_LABEL[o.resource]||o.resource} delivered</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}

// ═══ NGO view ══════════════════════════════════════════════════════════════
function NGOView() {
  const toast = useToast();
  const [qty,  setQty]      = useState({ blankets:0, warmClothes:0, tarpaulin:0 });
  const [stock,setStock]    = useState({ blankets:0, warmClothes:0, tarpaulin:0 });
  const [people,setPeople]  = useState(0);
  const [errors,setErrors]  = useState({});
  const [submitting,setSub] = useState(false);
  const [submitted,setDone] = useState(0);
  const [requests,setReqs]  = useState(null);

  useEffect(()=>{ api.getRequests().then(setReqs).catch(()=>setReqs([])); },[submitted]);

  const validate=()=>{
    const e={};
    if(Object.values(qty).every(v=>v===0)) e.qty='Add at least one resource quantity.';
    return e;
  };

  const handleSubmit = async ev => {
    ev.preventDefault();
    const e=validate();
    if(Object.keys(e).length){setErrors(e);return;}
    setSub(true);
    try {
      await api.createRequest(buildRequestBody({
        blankets: qty.blankets, blanketsStock: stock.blankets,
        warmClothes: qty.warmClothes, warmClothesStock: stock.warmClothes,
        tarpaulin: qty.tarpaulin, tarpaulinStock: stock.tarpaulin,
        peopleAffected: people,
      }));
      toast('Request submitted!', 'success');
      setQty({blankets:0,warmClothes:0,tarpaulin:0});
      setStock({blankets:0,warmClothes:0,tarpaulin:0});
      setPeople(0); setErrors({}); setDone(s=>s+1);
    } catch(err){
      toast(err.message||'Submission failed.','error');
    } finally { setSub(false); }
  };

  const RESOURCE_LABEL_SHORT = { blankets:'Blankets', warm_clothes:'Warm Clothes', tarpaulin_sheets:'Tarpaulin', warmClothes:'Warm Clothes', tarpaulin:'Tarpaulin' };

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}}>
      <div className="page-header"><h1>Resource Requests</h1><p>Submit and track your resource requests.</p></div>
      <div className="row">
        <Card style={{ maxWidth:520 }}>
          <div className="card__header"><span className="card__title">New Request</span></div>
          <form onSubmit={handleSubmit} noValidate>
            {errors.qty && <p style={{ color:'var(--danger)', fontSize:'var(--text-sm)', marginBottom:'var(--space-3)' }} role="alert">{errors.qty}</p>}
            {RESOURCES.map(r=>(
              <div key={r.key} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'var(--space-3) 0', borderBottom:'1px solid var(--border)' }}>
                <div>
                  <div style={{ fontWeight:600 }}>{r.label}</div>
                  <div className="text-sm text-muted">Stock on hand: <Stepper label={`${r.label} stock`} value={stock[r.key]} onChange={v=>setStock(p=>({...p,[r.key]:v}))}/></div>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div className="text-sm text-muted" style={{ marginBottom:'var(--space-2)' }}>Quantity needed:</div>
                  <Stepper label={r.label} value={qty[r.key]} onChange={v=>setQty(p=>({...p,[r.key]:v}))}/>
                </div>
              </div>
            ))}
            <FormField label="People Affected" style={{ marginTop:'var(--space-5)' }}>
              <input type="number" min="0" value={people} onChange={e=>setPeople(+e.target.value)} placeholder="Estimated people affected"/>
            </FormField>
            <Button type="submit" variant="primary" size="md" loading={submitting} style={{ width:'100%' }}>Submit Request</Button>
          </form>
        </Card>
        <Card>
          <div className="card__header"><span className="card__title">My Requests</span></div>
          {!requests ? <p className="text-muted">Loading…</p> : requests.length===0 ? <EmptyState icon="📋" title="No requests yet"/> : (
            <div className="table-wrap"><table>
              <thead><tr><th>Resource</th><th>Needed</th><th>Stock</th><th>Status</th></tr></thead>
              <tbody>
                {requests.map(r=>(
                  <tr key={r.requestId}>
                    <td>{RESOURCE_LABEL_SHORT[r.resource]||r.resource}</td>
                    <td style={{fontWeight:700}}>{r.required}</td>
                    <td>{r.currentStock}</td>
                    <td><StatusChip status={r.status}/></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}

// ═══ Admin view ═════════════════════════════════════════════════════════════
function AdminView() {
  const [donations,setDonations]=useState(null);
  const [requests,setRequests]  =useState(null);
  useEffect(()=>{
    api.getDonations().then(setDonations).catch(()=>setDonations([]));
    api.getRequests().then(setRequests).catch(()=>setRequests([]));
  },[]);

  const RESOURCE_LABEL_SHORT = { blankets:'Blankets', warm_clothes:'Warm Clothes', tarpaulin_sheets:'Tarpaulin', warmClothes:'Warm Clothes', tarpaulin:'Tarpaulin' };

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}}>
      <div className="page-header"><h1>Marketplace Overview</h1><p>All donations and requests across the platform.</p></div>
      <div className="section-gap">
        <Card className="card--flush">
          <div style={{ padding:'var(--space-5) var(--space-6)', borderBottom:'1px solid var(--border)' }}>
            <span className="card__title">All Donations ({donations?.length ?? '…'})</span>
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>Donor</th><th>Resource</th><th>Pledged</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {!donations
                ? <tr><td colSpan="5" style={{textAlign:'center',padding:'2rem',color:'var(--text-muted)'}}>Loading…</td></tr>
                : donations.map(d=>(
                  <tr key={d.donationId}>
                    <td style={{fontWeight:500}}>{d.donorName||d.donorId}</td>
                    <td>{RESOURCE_LABEL_SHORT[d.resource]||d.resource}</td>
                    <td style={{fontWeight:700}}>{d.pledgedQty||Object.values(d.items||{}).reduce((s,v)=>s+v,0)}</td>
                    <td><StatusChip status={d.status}/></td>
                    <td className="text-muted text-sm">{new Date(d.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))
              }
            </tbody>
          </table></div>
        </Card>
      </div>
      <Card className="card--flush">
        <div style={{ padding:'var(--space-5) var(--space-6)', borderBottom:'1px solid var(--border)' }}>
          <span className="card__title">All Requests ({requests?.length ?? '…'})</span>
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th>NGO</th><th>Resource</th><th>Required</th><th>Stock</th><th>People</th><th>Status</th></tr></thead>
          <tbody>
            {!requests
              ? <tr><td colSpan="6" style={{textAlign:'center',padding:'2rem',color:'var(--text-muted)'}}>Loading…</td></tr>
              : requests.map(r=>(
                <tr key={r.requestId}>
                  <td style={{fontWeight:500}}>{r.ngoName}</td>
                  <td>{RESOURCE_LABEL_SHORT[r.resource]||r.resource}</td>
                  <td style={{fontWeight:700}}>{r.required}</td>
                  <td>{r.currentStock}</td>
                  <td>{r.peopleAffected}</td>
                  <td><StatusChip status={r.status}/></td>
                </tr>
              ))
            }
          </tbody>
        </table></div>
      </Card>
    </motion.div>
  );
}

export default function Marketplace() {
  const { role } = useAuth();
  if (role==='donor') return <DonorView/>;
  if (role==='ngo')   return <NGOView/>;
  return <AdminView/>;
}
