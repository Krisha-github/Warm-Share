/**
 * Mock data — v0.2 contract shapes (snake_case, matching the backend).
 * Adapters in services/adapters.js convert these to camelCase for the UI.
 */

export const mockNGOs = [
  { ngoId:'n1', name:'Guwahati Relief Trust',         lat:26.14, lng:91.74, district:'Kamrup',          state:'Assam' },
  { ngoId:'n2', name:'Assam Flood Aid Society',       lat:26.72, lng:94.21, district:'Jorhat',           state:'Assam' },
  { ngoId:'n3', name:'Meghalaya Winter Care',         lat:25.57, lng:91.89, district:'East Khasi Hills', state:'Meghalaya' },
  { ngoId:'n4', name:'Silchar Support Network',       lat:24.83, lng:92.80, district:'Cachar',           state:'Assam' },
  { ngoId:'n5', name:'Dibrugarh Community Aid',       lat:27.48, lng:94.91, district:'Dibrugarh',        state:'Assam' },
  { ngoId:'n6', name:'Arunachal Relief Corps',        lat:27.10, lng:93.62, district:'West Siang',       state:'Arunachal Pradesh' },
  { ngoId:'n7', name:'Brahmaputra Valley Foundation', lat:26.37, lng:90.63, district:'Bongaigaon',       state:'Assam' },
  { ngoId:'n8', name:'Manipur Cold Wave Relief',      lat:24.66, lng:93.92, district:'Imphal West',      state:'Manipur' },
];

export const mockWarehouses = [
  { warehouseId:'WH-GUWAHATI', name:'Guwahati Collection Centre', lat:26.18, lng:91.75 },
  { warehouseId:'WH-SILCHAR', name:'Silchar Relief Store', lat:24.82, lng:92.80 },
  { warehouseId:'WH-TEZPUR', name:'Tezpur Distribution Hub', lat:26.63, lng:92.80 },
  { warehouseId:'WH-JORHAT', name:'Jorhat Upper Assam Point', lat:26.75, lng:94.21 },
];

// One record per (donor, resource) — mirrors the real backend
export const mockDonations = [
  { donation_id:'don_1', donor_id:'d1', name:'Rahul Sharma',  resource:'blankets',         pledged_quantity:50, status:'PLEDGED',   created_at:'2026-12-17T08:00:00Z', location:{lat:26.14,lng:91.74}, outcomes:[] },
  { donation_id:'don_2', donor_id:'d1', name:'Rahul Sharma',  resource:'warm_clothes',     pledged_quantity:30, status:'PLEDGED',   created_at:'2026-12-17T08:00:00Z', location:{lat:26.14,lng:91.74}, outcomes:[] },
  { donation_id:'don_3', donor_id:'d2', name:'Priya Gogoi',   resource:'blankets',         pledged_quantity:20, status:'RECEIVED',  created_at:'2026-12-16T14:30:00Z', location:{lat:26.72,lng:94.21}, outcomes:[] },
  { donation_id:'don_4', donor_id:'d2', name:'Priya Gogoi',   resource:'warm_clothes',     pledged_quantity:60, status:'RECEIVED',  created_at:'2026-12-16T14:30:00Z', location:{lat:26.72,lng:94.21}, outcomes:[] },
  { donation_id:'don_5', donor_id:'d3', name:'Amit Das',      resource:'blankets',         pledged_quantity:100,status:'ALLOCATED', created_at:'2026-12-15T10:00:00Z', location:{lat:25.57,lng:91.89},
    outcomes:[{ ngo_name:'Guwahati Relief Trust', district:'Kamrup', resource:'blankets', quantity:60, delivery_id:'del_1' }] },
  { donation_id:'don_6', donor_id:'d4', name:'Nisha Kalita',  resource:'tarpaulin_sheets', pledged_quantity:25, status:'DELIVERED', created_at:'2026-12-14T09:00:00Z', location:{lat:24.83,lng:92.80},
    outcomes:[{ ngo_name:'Silchar Support Network', district:'Cachar', resource:'tarpaulin_sheets', quantity:25, delivery_id:'del_4' }] },
  { donation_id:'don_7', donor_id:'d5', name:'Bibhash Bora',  resource:'warm_clothes',     pledged_quantity:40, status:'DELIVERED', created_at:'2026-12-13T11:00:00Z', location:{lat:27.48,lng:94.91},
    outcomes:[{ ngo_name:'Dibrugarh Community Aid', district:'Dibrugarh', resource:'warm_clothes', quantity:20, delivery_id:'del_5' }] },
];

export const mockRequests = [
  { request_id:'req_1', ngo_id:'n1', ngo_name:'Guwahati Relief Trust',      resource:'blankets',         requested_quantity:120, current_stock:10, people_affected:300, status:'OPEN',                created_at:'2026-12-17T07:00:00Z' },
  { request_id:'req_2', ngo_id:'n2', ngo_name:'Assam Flood Aid Society',    resource:'warm_clothes',     requested_quantity:80,  current_stock:20, people_affected:150, status:'OPEN',                created_at:'2026-12-16T10:00:00Z' },
  { request_id:'req_3', ngo_id:'n3', ngo_name:'Meghalaya Winter Care',      resource:'tarpaulin_sheets', requested_quantity:60,  current_stock:5,  people_affected:200, status:'OPEN',                created_at:'2026-12-16T08:00:00Z' },
  { request_id:'req_4', ngo_id:'n4', ngo_name:'Silchar Support Network',    resource:'blankets',         requested_quantity:90,  current_stock:0,  people_affected:400, status:'OPEN',                created_at:'2026-12-15T12:00:00Z' },
  { request_id:'req_5', ngo_id:'n5', ngo_name:'Dibrugarh Community Aid',    resource:'warm_clothes',     requested_quantity:50,  current_stock:30, people_affected:90,  status:'PARTIALLY_ALLOCATED', created_at:'2026-12-15T09:00:00Z' },
  { request_id:'req_6', ngo_id:'n6', ngo_name:'Arunachal Relief Corps',     resource:'blankets',         requested_quantity:70,  current_stock:15, people_affected:180, status:'OPEN',                created_at:'2026-12-14T14:00:00Z' },
  { request_id:'req_7', ngo_id:'n7', ngo_name:'Brahmaputra Valley Foundation',resource:'tarpaulin_sheets',requested_quantity:40,  current_stock:0,  people_affected:120, status:'OPEN',                created_at:'2026-12-14T10:00:00Z' },
  { request_id:'req_8', ngo_id:'n8', ngo_name:'Manipur Cold Wave Relief',   resource:'blankets',         requested_quantity:80,  current_stock:5,  people_affected:250, status:'OPEN',                created_at:'2026-12-13T09:00:00Z' },
];

export const mockAllocation = {
  batch_id:   'b1',
  status:     'PENDING_ADMIN_APPROVAL',
  created_at: '2026-12-17T10:00:00Z',
  allocations: [
    { warehouse_id:'WH-GUWAHATI', warehouse_name:'Guwahati Collection Centre', ngo_id:'n1', ngo_name:'Guwahati Relief Trust',      resource:'blankets',         allocated_quantity:60, unmet_demand:60, priority_score:0.88, road_distance_meters:12000, estimated:true },
    { warehouse_id:'WH-SILCHAR',  warehouse_name:'Silchar Relief Store',        ngo_id:'n4', ngo_name:'Silchar Support Network',    resource:'blankets',         allocated_quantity:50, unmet_demand:40, priority_score:0.92, road_distance_meters:8000  },
    { warehouse_id:'WH-TEZPUR',   warehouse_name:'Tezpur Distribution Hub',     ngo_id:'n2', ngo_name:'Assam Flood Aid Society',    resource:'warm_clothes',     allocated_quantity:55, unmet_demand:25, priority_score:0.65, road_distance_meters:95000 },
    { warehouse_id:'WH-GUWAHATI', warehouse_name:'Guwahati Collection Centre', ngo_id:'n3', ngo_name:'Meghalaya Winter Care',      resource:'tarpaulin_sheets', allocated_quantity:30, unmet_demand:30, priority_score:0.78, road_distance_meters:52000 },
    { warehouse_id:'WH-JORHAT',   warehouse_name:'Jorhat Upper Assam Point',    ngo_id:'n6', ngo_name:'Arunachal Relief Corps',     resource:'blankets',         allocated_quantity:40, unmet_demand:30, priority_score:0.70, road_distance_meters:130000},
  ],
  unmet_demand: [
    { ngo_id:'n8', resource:'blankets',     quantity:80, manual_review:true },
    { ngo_id:'n7', resource:'tarpaulin_sheets', quantity:40, manual_review:false },
  ],
};

export const mockDeliveries = [
  { delivery_id:'del_1', batch_id:'b1', warehouse_id:'WH-GUWAHATI', warehouse_name:'Guwahati Collection Centre', ngo_id:'n1', ngo_name:'Guwahati Relief Trust',      resource:'blankets',         quantity:60, status:'DISPATCHED',        created_at:'2026-12-17T11:00:00Z', volunteer_name:'Bikash Nath' },
  { delivery_id:'del_2', batch_id:'b1', warehouse_id:'WH-TEZPUR',   warehouse_name:'Tezpur Distribution Hub',    ngo_id:'n2', ngo_name:'Assam Flood Aid Society',    resource:'warm_clothes',     quantity:55, status:'READY_FOR_DISPATCH', created_at:'2026-12-17T10:30:00Z', volunteer_name:'Minu Devi' },
  { delivery_id:'del_3', batch_id:'b1', warehouse_id:'WH-GUWAHATI', warehouse_name:'Guwahati Collection Centre', ngo_id:'n3', ngo_name:'Meghalaya Winter Care',      resource:'tarpaulin_sheets', quantity:30, status:'READY_FOR_DISPATCH', created_at:'2026-12-17T12:00:00Z', volunteer_name:'Raju Khongsdier' },
  { delivery_id:'del_4', batch_id:'b1', warehouse_id:'WH-SILCHAR',  warehouse_name:'Silchar Relief Store',       ngo_id:'n4', ngo_name:'Silchar Support Network',    resource:'blankets',         quantity:50, status:'DELIVERED',          created_at:'2026-12-16T09:00:00Z', delivered_at:'2026-12-17T16:00:00Z', volunteer_name:'Fatima Begum' },
  { delivery_id:'del_5', batch_id:'b1', warehouse_id:'WH-JORHAT',   warehouse_name:'Jorhat Upper Assam Point',   ngo_id:'n5', ngo_name:'Dibrugarh Community Aid',    resource:'warm_clothes',     quantity:20, status:'DISPATCHED',         created_at:'2026-12-17T13:00:00Z', volunteer_name:'Deepak Phukan' },
];

export const mockWeather = {
  updatedAt: '2026-12-17T06:00:00Z',
  alerts: [
    { type:'cold', message:'Cold wave advisory — prioritise blankets and warm clothes in Assam & Meghalaya', regions:['Assam','Meghalaya'] },
    { type:'rain', message:'Heavy rainfall alert — prioritise tarpaulin sheets in West Siang & Cachar',       regions:['Arunachal Pradesh','Assam'] },
  ],
  zones: [
    { ngoId:'n1', condition:'cold', alertLevel:'HIGH' },
    { ngoId:'n2', condition:'cold', alertLevel:'MEDIUM' },
    { ngoId:'n3', condition:'rain', alertLevel:'HIGH' },
    { ngoId:'n4', condition:'rain', alertLevel:'LOW' },
    { ngoId:'n5', condition:'cold', alertLevel:'LOW' },
    { ngoId:'n6', condition:'rain', alertLevel:'MEDIUM' },
    { ngoId:'n7', condition:'cold', alertLevel:'MEDIUM' },
    { ngoId:'n8', condition:'cold', alertLevel:'HIGH' },
  ],
};

export const mockSummary = {
  donors_applied:  12,
  ngos_applied:    8,
  donations_by_resource:    { blankets:170, warm_clothes:130, tarpaulin_sheets:70 },
  warehouse_stock_by_resource: { blankets:220, warm_clothes:155, tarpaulin_sheets:80 },
  demand_by_resource:        { blankets:460, warm_clothes:130, tarpaulin_sheets:100 },
  supplied_by_resource:      { blankets:50, warm_clothes:20, tarpaulin_sheets:25 },
  latest_batch_id: 'b1',
  // legacy keys for backwards compat with adaptSummary
  totalBlankets:   220,
  totalWarmClothes:155,
  totalTarpaulin:  80,
  ngosServed:      6,
  peopleReached:   1420,
  deliveriesCompleted: 1,
};
