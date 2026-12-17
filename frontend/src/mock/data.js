// NGOs across Northeast India
export const mockNGOs = [
  { ngoId: 'n1', name: 'Guwahati Relief Trust',         lat: 26.14, lng: 91.74, district: 'Kamrup',         state: 'Assam' },
  { ngoId: 'n2', name: 'Assam Flood Aid Society',       lat: 26.72, lng: 94.21, district: 'Jorhat',          state: 'Assam' },
  { ngoId: 'n3', name: 'Meghalaya Winter Care',         lat: 25.57, lng: 91.89, district: 'East Khasi Hills',state: 'Meghalaya' },
  { ngoId: 'n4', name: 'Silchar Support Network',       lat: 24.83, lng: 92.80, district: 'Cachar',          state: 'Assam' },
  { ngoId: 'n5', name: 'Dibrugarh Community Aid',       lat: 27.48, lng: 94.91, district: 'Dibrugarh',       state: 'Assam' },
  { ngoId: 'n6', name: 'Arunachal Relief Corps',        lat: 27.10, lng: 93.62, district: 'West Siang',      state: 'Arunachal Pradesh' },
  { ngoId: 'n7', name: 'Brahmaputra Valley Foundation', lat: 26.37, lng: 90.63, district: 'Bongaigaon',      state: 'Assam' },
  { ngoId: 'n8', name: 'Manipur Cold Wave Relief',      lat: 24.66, lng: 93.92, district: 'Imphal West',     state: 'Manipur' },
];

export const mockDonations = [
  { donationId: 'don_1', donorId: 'd1', donorName: 'Rahul Sharma',  items: { blankets: 50, warmClothes: 30, tarpaulin: 10 }, location: { lat: 26.14, lng: 91.74 }, status: 'pledged',   createdAt: '2026-12-17T08:00:00Z' },
  { donationId: 'don_2', donorId: 'd2', donorName: 'Priya Gogoi',   items: { blankets: 20, warmClothes: 60                }, location: { lat: 26.72, lng: 94.21 }, status: 'confirmed', createdAt: '2026-12-16T14:30:00Z' },
  { donationId: 'don_3', donorId: 'd3', donorName: 'Amit Das',      items: { blankets: 100                               }, location: { lat: 25.57, lng: 91.89 }, status: 'received',  createdAt: '2026-12-15T10:00:00Z' },
  { donationId: 'don_4', donorId: 'd1', donorName: 'Rahul Sharma',  items: { tarpaulin: 25, warmClothes: 15              }, location: { lat: 24.83, lng: 92.80 }, status: 'allocated', createdAt: '2026-12-14T09:00:00Z' },
  { donationId: 'don_5', donorId: 'd4', donorName: 'Nisha Kalita',  items: { blankets: 30, warmClothes: 20, tarpaulin: 5 }, location: { lat: 27.48, lng: 94.91 }, status: 'delivered', createdAt: '2026-12-13T11:00:00Z' },
];

export const mockRequests = [
  { requestId: 'req_1', ngoId: 'n1', ngoName: 'Guwahati Relief Trust',      resource: 'blankets',    required: 120, currentStock: 10, urgency: 'high',   peopleAffected: 300, createdAt: '2026-12-17T07:00:00Z', status: 'open' },
  { requestId: 'req_2', ngoId: 'n2', ngoName: 'Assam Flood Aid Society',    resource: 'warmClothes', required: 80,  currentStock: 20, urgency: 'medium', peopleAffected: 150, createdAt: '2026-12-16T10:00:00Z', status: 'open' },
  { requestId: 'req_3', ngoId: 'n3', ngoName: 'Meghalaya Winter Care',      resource: 'tarpaulin',   required: 60,  currentStock: 5,  urgency: 'high',   peopleAffected: 200, createdAt: '2026-12-16T08:00:00Z', status: 'open' },
  { requestId: 'req_4', ngoId: 'n4', ngoName: 'Silchar Support Network',    resource: 'blankets',    required: 90,  currentStock: 0,  urgency: 'high',   peopleAffected: 400, createdAt: '2026-12-15T12:00:00Z', status: 'open' },
  { requestId: 'req_5', ngoId: 'n5', ngoName: 'Dibrugarh Community Aid',    resource: 'warmClothes', required: 50,  currentStock: 30, urgency: 'low',    peopleAffected: 90,  createdAt: '2026-12-15T09:00:00Z', status: 'open' },
  { requestId: 'req_6', ngoId: 'n6', ngoName: 'Arunachal Relief Corps',     resource: 'blankets',    required: 70,  currentStock: 15, urgency: 'medium', peopleAffected: 180, createdAt: '2026-12-14T14:00:00Z', status: 'open' },
];

export const mockAllocation = {
  batchId: 'b1',
  status: 'proposed',
  createdAt: '2026-12-17T10:00:00Z',
  allocations: [
    { ngoId: 'n1', ngoName: 'Guwahati Relief Trust',  resource: 'blankets',    quantity: 60, unmetDemand: 60, priority: 'high'   },
    { ngoId: 'n4', ngoName: 'Silchar Support Network', resource: 'blankets',    quantity: 50, unmetDemand: 40, priority: 'high'   },
    { ngoId: 'n2', ngoName: 'Assam Flood Aid Society', resource: 'warmClothes', quantity: 55, unmetDemand: 25, priority: 'medium' },
    { ngoId: 'n3', ngoName: 'Meghalaya Winter Care',   resource: 'tarpaulin',   quantity: 30, unmetDemand: 30, priority: 'high'   },
    { ngoId: 'n6', ngoName: 'Arunachal Relief Corps',  resource: 'blankets',    quantity: 40, unmetDemand: 30, priority: 'medium' },
  ],
};

export const mockDeliveries = [
  { deliveryId: 'del_1', ngoId: 'n1', ngoName: 'Guwahati Relief Trust',   resource: 'blankets',    quantity: 60, volunteerId: 'v1', volunteerName: 'Bikash Nath',     status: 'in-transit', assignedAt: '2026-12-17T11:00:00Z' },
  { deliveryId: 'del_2', ngoId: 'n2', ngoName: 'Assam Flood Aid Society', resource: 'warmClothes', quantity: 55, volunteerId: 'v2', volunteerName: 'Minu Devi',       status: 'collected',  assignedAt: '2026-12-17T10:30:00Z' },
  { deliveryId: 'del_3', ngoId: 'n3', ngoName: 'Meghalaya Winter Care',   resource: 'tarpaulin',   quantity: 30, volunteerId: 'v3', volunteerName: 'Raju Khongsdier', status: 'assigned',   assignedAt: '2026-12-17T12:00:00Z' },
  { deliveryId: 'del_4', ngoId: 'n4', ngoName: 'Silchar Support Network', resource: 'blankets',    quantity: 50, volunteerId: 'v4', volunteerName: 'Fatima Begum',    status: 'delivered',  assignedAt: '2026-12-16T09:00:00Z' },
  { deliveryId: 'del_5', ngoId: 'n5', ngoName: 'Dibrugarh Community Aid', resource: 'warmClothes', quantity: 20, volunteerId: 'v5', volunteerName: 'Deepak Phukan',   status: 'assigned',   assignedAt: '2026-12-17T13:00:00Z' },
];

export const mockWeather = {
  updatedAt: '2026-12-17T06:00:00Z',
  alerts: [
    { type: 'cold', message: 'Cold wave advisory — prioritise blankets and warm clothes in Assam & Meghalaya', regions: ['Assam', 'Meghalaya'] },
    { type: 'rain', message: 'Heavy rainfall alert — prioritise tarpaulin sheets in West Siang & Cachar',       regions: ['Arunachal Pradesh', 'Assam'] },
  ],
  zones: [
    { ngoId: 'n1', condition: 'cold' },
    { ngoId: 'n2', condition: 'cold' },
    { ngoId: 'n3', condition: 'rain' },
    { ngoId: 'n4', condition: 'rain' },
    { ngoId: 'n5', condition: 'cold' },
    { ngoId: 'n6', condition: 'rain' },
    { ngoId: 'n7', condition: 'cold' },
    { ngoId: 'n8', condition: 'cold' },
  ],
};

export const mockImpact = {
  totalBlankets: 220,
  totalWarmClothes: 125,
  totalTarpaulin: 70,
  ngosServed: 6,
  peopleReached: 1420,
  deliveriesCompleted: 1,
};
