/**
 * adapters.js — the ONLY place that maps backend snake_case <-> UI camelCase.
 *
 * When Devii changes a field name, only this file needs editing.
 * All UI components receive the camelCase shapes defined here.
 */

// ── Donations ──────────────────────────────────────────────────────────────

export function adaptDonation(d) {
  return {
    donationId:    d.donation_id   ?? d.donationId   ?? '',
    pledgeId:      d.pledge_id     ?? d.pledgeId     ?? '',
    donorId:       d.donor_id      ?? d.donorId       ?? '',
    donorName:     d.donor_name    ?? d.name          ?? d.donorName     ?? '',
    resource:      d.resource      ?? '',
    // Flatten items for display (real backend has one record per resource)
    items: d.items ?? {
      blankets:    d.resource === 'blankets'      ? (d.pledged_quantity ?? 0) : 0,
      warmClothes: d.resource === 'warm_clothes'  ? (d.pledged_quantity ?? 0) : 0,
      tarpaulin:   d.resource === 'tarpaulin_sheets' ? (d.pledged_quantity ?? 0) : 0,
    },
    pledgedQty:    d.pledged_quantity  ?? d.pledgedQty   ?? 0,
    receivedQty:   d.received_quantity ?? d.receivedQty  ?? 0,
    status:        _donationStatus(d.status),
    location:      d.location ?? { lat: d.latitude ?? 0, lng: d.longitude ?? 0 },
    createdAt:     d.created_at   ?? d.createdAt   ?? '',
    outcomes:      (d.outcomes ?? []).map(adaptOutcome),
  };
}

function _donationStatus(raw) {
  // Map backend SCREAMING_SNAKE → UI lowercase
  const MAP = {
    PLEDGED: 'pledged', RECEIVED: 'received',
    ALLOCATED: 'allocated', DELIVERED: 'delivered',
  };
  return MAP[raw] ?? (raw ?? 'pledged').toLowerCase();
}

export function adaptOutcome(o) {
  return {
    ngoName:   o.ngo_name  ?? o.ngoName  ?? '',
    district:  o.district  ?? '',
    resource:  o.resource  ?? '',
    quantity:  o.quantity  ?? 0,
    deliveryId: o.delivery_id ?? o.deliveryId ?? '',
    deliveryStatus: (o.delivery_status ?? o.deliveryStatus ?? '').toLowerCase(),
  };
}

// ── Requests ───────────────────────────────────────────────────────────────

export function adaptRequest(r) {
  return {
    requestId:     r.request_id   ?? r.requestId   ?? '',
    ngoId:         r.ngo_id       ?? r.ngoId       ?? '',
    ngoName:       r.ngo_name     ?? r.ngoName     ?? '',
    resource:      r.resource     ?? '',
    required:      r.requested_quantity ?? r.required ?? 0,
    currentStock:  r.current_stock      ?? r.currentStock ?? 0,
    approvedIncoming: r.approved_incoming_quantity ?? 0,
    peopleAffected: r.people_affected  ?? r.peopleAffected ?? 0,
    status:        (r.status ?? 'open').toLowerCase(),
    urgency:       r.urgency      ?? _urgencyFromPriority(r.priority_score),
    createdAt:     r.created_at   ?? r.createdAt   ?? '',
  };
}

function _urgencyFromPriority(score) {
  if (score == null) return 'medium';
  if (score >= 0.7) return 'high';
  if (score >= 0.4) return 'medium';
  return 'low';
}

// ── Allocation ─────────────────────────────────────────────────────────────

export function adaptAllocation(a) {
  return {
    batchId:    a.batch_id  ?? a.batchId  ?? '',
    status:     (a.status ?? 'proposed').toLowerCase().replace(/_/g, '-'),
    createdAt:  a.created_at ?? a.createdAt ?? '',
    allocations: (a.allocations ?? []).map(adaptAllocRow),
    unmetDemand: (a.unmet_demand ?? a.unmetDemand ?? []).map(adaptUnmet),
  };
}

export function adaptAllocRow(r) {
  return {
    warehouseId:   r.warehouse_id   ?? r.warehouseId   ?? '',
    warehouseName: r.warehouse_name ?? r.warehouseName ?? r.warehouse_id ?? '',
    ngoId:         r.ngo_id         ?? r.ngoId         ?? '',
    ngoName:       r.ngo_name       ?? r.ngoName       ?? '',
    resource:      r.resource       ?? '',
    quantity:      r.allocated_quantity ?? r.quantity   ?? 0,
    unmetDemand:   r.unmet_demand   ?? r.unmetDemand   ?? 0,
    priorityScore: r.priority_score ?? 0,
    priority:      r.priority       ?? _urgencyFromPriority(r.priority_score),
    distanceM:     r.road_distance_meters ?? r.distanceM ?? 0,
    estimated:     r.estimated ?? r.estimated_distance ?? r.distance_estimated ?? false,
  };
}

export function adaptUnmet(u) {
  return {
    ngoId:        u.ngo_id   ?? u.ngoId   ?? '',
    ngoName:      u.ngo_name ?? u.ngoName ?? '',
    resource:     u.resource ?? '',
    quantity:     u.quantity ?? 0,
    manualReview: u.manual_review ?? false,
  };
}

// ── Deliveries ─────────────────────────────────────────────────────────────

export function adaptDelivery(d) {
  const warehouse = d.warehouse ?? null;
  const ngo = d.ngo ?? null;
  return {
    deliveryId:    d.delivery_id  ?? d.deliveryId    ?? '',
    batchId:       d.batch_id     ?? d.batchId       ?? '',
    warehouseId:   d.warehouse_id ?? d.warehouseId   ?? warehouse?.id ?? '',
    warehouseName: d.warehouse_name ?? d.warehouseName ?? warehouse?.name ?? '',
    warehouse: warehouse ? {
      id: warehouse.id ?? d.warehouse_id ?? '',
      name: warehouse.name ?? d.warehouse_name ?? '',
      lat: warehouse.lat ?? warehouse.latitude ?? null,
      lng: warehouse.lon ?? warehouse.longitude ?? warehouse.lng ?? null,
    } : null,
    ngoId:         d.ngo_id       ?? d.ngoId       ?? ngo?.id ?? '',
    ngoName:       d.ngo_name     ?? d.ngoName     ?? ngo?.name ?? '',
    ngo: ngo ? {
      id: ngo.id ?? d.ngo_id ?? '',
      name: ngo.name ?? d.ngo_name ?? '',
      lat: ngo.lat ?? ngo.latitude ?? null,
      lng: ngo.lon ?? ngo.longitude ?? ngo.lng ?? null,
    } : null,
    resource:      d.resource     ?? '',
    quantity:      d.quantity     ?? 0,
    status:        _deliveryStatus(d.status),
    volunteerName: d.volunteer_name ?? d.volunteerName ?? '',
    assignedAt:    d.created_at   ?? d.assignedAt    ?? '',
    dispatchedAt:  d.dispatched_at ?? d.dispatchedAt ?? null,
    deliveredAt:   d.delivered_at  ?? d.deliveredAt  ?? null,
    createdAt:     d.created_at    ?? d.createdAt    ?? null,
  };
}

function _deliveryStatus(raw) {
  const MAP = {
    READY_FOR_DISPATCH: 'assigned',
    DISPATCHED: 'in-transit',
    DELIVERED: 'delivered',
    // mock data already uses lowercase hyphen form
    assigned: 'assigned', collected: 'collected',
    'in-transit': 'in-transit', delivered: 'delivered',
  };
  return MAP[raw] ?? (raw ?? 'assigned').toLowerCase();
}

// ── Weather ────────────────────────────────────────────────────────────────

export function adaptWeatherRecord(w) {
  return {
    ngoId:       w.ngo_id      ?? w.ngoId      ?? '',
    ngoName:     w.ngo_name    ?? w.ngoName    ?? '',
    district:    w.district    ?? '',
    lat:         w.latitude    ?? w.lat        ?? 0,
    lng:         w.longitude   ?? w.lng        ?? 0,
    minTempC:    w.min_temp_c  ?? w.minTempC   ?? 20,
    totalRainMm: w.total_rain_mm ?? w.totalRainMm ?? 0,
    alertLevel:  w.alert_level  ?? w.alertLevel ?? 'LOW',
    scores:      w.scores ?? { blankets: 0, warm_clothes: 0, tarpaulin_sheets: 0 },
    fetchedAt:   w.fetched_at  ?? w.fetchedAt  ?? '',
    condition:   w.condition   ?? _conditionFromScores(w.scores),
  };
}

function _conditionFromScores(scores) {
  if (!scores) return 'default';
  const rain = scores.tarpaulin_sheets ?? 0;
  const cold = scores.blankets ?? 0;
  if (rain >= cold && rain > 0.3) return 'rain';
  if (cold > 0.3) return 'cold';
  return 'default';
}

// ── NGOs ───────────────────────────────────────────────────────────────────

export function adaptNGO(n) {
  return {
    ngoId:    n.ngo_id   ?? n.ngoId   ?? '',
    name:     n.name     ?? '',
    lat:      n.latitude ?? n.lat     ?? 0,
    lng:      n.longitude ?? n.lng    ?? 0,
    district: n.district ?? '',
    state:    n.state    ?? '',
    h3Cell:   n.h3_cell  ?? '',
  };
}

// ── Impact / Summary ───────────────────────────────────────────────────────

export function adaptSummary(s) {
  return {
    donorsApplied:  s.donors_applied   ?? s.donorsApplied  ?? 0,
    ngosApplied:    s.ngos_applied     ?? s.ngosApplied    ?? 0,
    byResource:     s.donations_by_resource  ?? {},
    stockByResource: s.warehouse_stock_by_resource ?? {},
    demandByResource: s.demand_by_resource ?? {},
    suppliedByResource: s.supplied_by_resource ?? s.suppliedByResource ?? {},
    latestBatchId: s.latest_batch_id ?? s.latestBatchId ?? '',
    // legacy mock shape
    totalBlankets:  s.totalBlankets   ?? 0,
    totalWarmClothes: s.totalWarmClothes ?? 0,
    totalTarpaulin: s.totalTarpaulin  ?? 0,
    ngosServed:     s.ngosServed      ?? 0,
    peopleReached:  s.peopleReached   ?? 0,
    deliveriesCompleted: s.deliveriesCompleted ?? 0,
  };
}

// ── Donation body for POST /donations ─────────────────────────────────────

export function buildDonationBody(form) {
  return {
    name:   form.name,
    phone:  form.phone,
    address: {
      street:   form.street,
      locality: form.locality,
      city:     form.city,
      district: form.district,
      state:    form.state,
      pincode:  form.pincode,
    },
    items: {
      blankets:          form.blankets,
      warm_clothes:      form.warmClothes,
      tarpaulin_sheets:  form.tarpaulin,
    },
    collection_mode: form.collectionMode ?? 'DROP_OFF',
  };
}

// ── Request body for POST /requests ───────────────────────────────────────

export function buildRequestBody(form) {
  return {
    items: {
      blankets:          { requested_quantity: form.blankets,     current_stock: form.blanketsStock     ?? 0 },
      warm_clothes:      { requested_quantity: form.warmClothes,  current_stock: form.warmClothesStock  ?? 0 },
      tarpaulin_sheets:  { requested_quantity: form.tarpaulin,    current_stock: form.tarpaulinStock    ?? 0 },
    },
    people_affected: form.peopleAffected ?? 0,
  };
}
