export const mockDonations = [
  {
    donationId: "don_1",
    donorId: "d1",
    items: { blankets: 50, warmClothes: 30, tarpaulin: 10 },
    status: "pledged",
    createdAt: "2026-12-17T08:00:00Z",
  },
  {
    donationId: "don_2",
    donorId: "d2",
    items: { blankets: 20, warmClothes: 60 },
    status: "confirmed",
    createdAt: "2026-12-16T14:30:00Z",
  },
];

export const mockRequests = [
  {
    requestId: "req_1",
    ngoId: "n1",
    ngoName: "Guwahati Relief Trust",
    resource: "blankets",
    required: 120,
    urgency: "high",
    peopleAffected: 300,
    createdAt: "2026-12-17T07:00:00Z",
  },
  {
    requestId: "req_2",
    ngoId: "n2",
    ngoName: "Assam Flood Aid",
    resource: "warmClothes",
    required: 80,
    urgency: "medium",
    peopleAffected: 150,
    createdAt: "2026-12-16T10:00:00Z",
  },
];

export const mockAllocation = {
  batchId: "b1",
  status: "proposed",
  allocations: [
    { ngoId: "n1", ngoName: "Guwahati Relief Trust", resource: "blankets", quantity: 40, unmetDemand: 80 },
    { ngoId: "n2", ngoName: "Assam Flood Aid", resource: "warmClothes", quantity: 55, unmetDemand: 25 },
  ],
};
