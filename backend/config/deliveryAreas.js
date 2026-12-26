/**
 * BACKREY BASES - DELIVERY AREAS & PINCODES
 * Retail (normal) customers: Phagwara & Jalandhar only.
 * Wholesale / Bulk / Factory orders: All Punjab districts/towns + Jammu.
 */

const RETAIL_DELIVERY_AREAS = [
  // Phagwara
  { label: 'Phagwara — Main City / Town', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Model Town', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Urban Estate', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Chahal Nagar', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Hargobind Nagar', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Banga Road', city: 'Phagwara', state: 'Punjab', pincode: '144401', group: 'Phagwara' },
  { label: 'Phagwara — Satnampura', city: 'Phagwara', state: 'Punjab', pincode: '144402', group: 'Phagwara' },
  { label: 'Phagwara — Law Gate / LPU Area', city: 'Phagwara', state: 'Punjab', pincode: '144411', group: 'Phagwara' },
  // Jalandhar
  { label: 'Jalandhar — Main City', city: 'Jalandhar', state: 'Punjab', pincode: '144001', group: 'Jalandhar' },
  { label: 'Jalandhar — Civil Lines / BMC Chowk', city: 'Jalandhar', state: 'Punjab', pincode: '144001', group: 'Jalandhar' },
  { label: 'Jalandhar — Model Town', city: 'Jalandhar', state: 'Punjab', pincode: '144003', group: 'Jalandhar' },
  { label: 'Jalandhar — PPR / Mithapur', city: 'Jalandhar', state: 'Punjab', pincode: '144003', group: 'Jalandhar' },
  { label: 'Jalandhar — Nakodar Road / Wadala Chowk', city: 'Jalandhar', state: 'Punjab', pincode: '144003', group: 'Jalandhar' },
  { label: 'Jalandhar — Urban Estate', city: 'Jalandhar', state: 'Punjab', pincode: '144022', group: 'Jalandhar' },
  { label: 'Jalandhar — Jalandhar Cantt', city: 'Jalandhar', state: 'Punjab', pincode: '144005', group: 'Jalandhar' },
  { label: 'Jalandhar — Rama Mandi', city: 'Jalandhar', state: 'Punjab', pincode: '144007', group: 'Jalandhar' },
  { label: 'Jalandhar — Basti Guzan / Basti Sheikh', city: 'Jalandhar', state: 'Punjab', pincode: '144002', group: 'Jalandhar' },
  { label: 'Jalandhar — Lamba Pind / Focal Point', city: 'Jalandhar', state: 'Punjab', pincode: '144004', group: 'Jalandhar' },
  { label: 'Jalandhar — Pathankot Chowk', city: 'Jalandhar', state: 'Punjab', pincode: '144012', group: 'Jalandhar' }
];

const EXTRA_WHOLESALE_AREAS = [
  // All Punjab Districts & Major Towns
  { label: 'Amritsar', city: 'Amritsar', state: 'Punjab', pincode: '143001', group: 'Punjab' },
  { label: 'Ludhiana', city: 'Ludhiana', state: 'Punjab', pincode: '141001', group: 'Punjab' },
  { label: 'Patiala', city: 'Patiala', state: 'Punjab', pincode: '147001', group: 'Punjab' },
  { label: 'Mohali (SAS Nagar)', city: 'Mohali', state: 'Punjab', pincode: '160055', group: 'Punjab' },
  { label: 'Bathinda', city: 'Bathinda', state: 'Punjab', pincode: '151001', group: 'Punjab' },
  { label: 'Hoshiarpur', city: 'Hoshiarpur', state: 'Punjab', pincode: '146001', group: 'Punjab' },
  { label: 'Kapurthala', city: 'Kapurthala', state: 'Punjab', pincode: '144601', group: 'Punjab' },
  { label: 'Pathankot', city: 'Pathankot', state: 'Punjab', pincode: '145001', group: 'Punjab' },
  { label: 'Gurdaspur', city: 'Gurdaspur', state: 'Punjab', pincode: '143521', group: 'Punjab' },
  { label: 'Batala', city: 'Batala', state: 'Punjab', pincode: '143505', group: 'Punjab' },
  { label: 'Moga', city: 'Moga', state: 'Punjab', pincode: '142001', group: 'Punjab' },
  { label: 'Ferozepur', city: 'Ferozepur', state: 'Punjab', pincode: '152002', group: 'Punjab' },
  { label: 'Sangrur', city: 'Sangrur', state: 'Punjab', pincode: '148001', group: 'Punjab' },
  { label: 'Barnala', city: 'Barnala', state: 'Punjab', pincode: '148101', group: 'Punjab' },
  { label: 'Mansa', city: 'Mansa', state: 'Punjab', pincode: '151505', group: 'Punjab' },
  { label: 'Sri Muktsar Sahib', city: 'Sri Muktsar Sahib', state: 'Punjab', pincode: '152026', group: 'Punjab' },
  { label: 'Faridkot', city: 'Faridkot', state: 'Punjab', pincode: '151203', group: 'Punjab' },
  { label: 'Rupnagar (Ropar)', city: 'Rupnagar', state: 'Punjab', pincode: '140001', group: 'Punjab' },
  { label: 'Fatehgarh Sahib / Sirhind', city: 'Fatehgarh Sahib', state: 'Punjab', pincode: '140406', group: 'Punjab' },
  { label: 'Nawanshahr (SBS Nagar)', city: 'Nawanshahr', state: 'Punjab', pincode: '144514', group: 'Punjab' },
  { label: 'Tarn Taran', city: 'Tarn Taran', state: 'Punjab', pincode: '143401', group: 'Punjab' },
  { label: 'Fazilka', city: 'Fazilka', state: 'Punjab', pincode: '152123', group: 'Punjab' },
  { label: 'Abohar', city: 'Abohar', state: 'Punjab', pincode: '152116', group: 'Punjab' },
  { label: 'Malerkotla', city: 'Malerkotla', state: 'Punjab', pincode: '148023', group: 'Punjab' },
  { label: 'Khanna', city: 'Khanna', state: 'Punjab', pincode: '141401', group: 'Punjab' },
  { label: 'Jagraon', city: 'Jagraon', state: 'Punjab', pincode: '142026', group: 'Punjab' },
  { label: 'Rajpura', city: 'Rajpura', state: 'Punjab', pincode: '140401', group: 'Punjab' },
  { label: 'Zirakpur', city: 'Zirakpur', state: 'Punjab', pincode: '140603', group: 'Punjab' },
  { label: 'Kharar', city: 'Kharar', state: 'Punjab', pincode: '140301', group: 'Punjab' },
  { label: 'Kartarpur', city: 'Kartarpur', state: 'Punjab', pincode: '144801', group: 'Punjab' },
  { label: 'Nakodar', city: 'Nakodar', state: 'Punjab', pincode: '144040', group: 'Punjab' },
  { label: 'Phillaur', city: 'Phillaur', state: 'Punjab', pincode: '144410', group: 'Punjab' },
  { label: 'Banga', city: 'Banga', state: 'Punjab', pincode: '144505', group: 'Punjab' },
  { label: 'Dasuya', city: 'Dasuya', state: 'Punjab', pincode: '144205', group: 'Punjab' },
  { label: 'Mukerian', city: 'Mukerian', state: 'Punjab', pincode: '144211', group: 'Punjab' },
  { label: 'Garhshankar', city: 'Garhshankar', state: 'Punjab', pincode: '144527', group: 'Punjab' },
  { label: 'Sultanpur Lodhi', city: 'Sultanpur Lodhi', state: 'Punjab', pincode: '144626', group: 'Punjab' },
  // Jammu & Surrounding Bulk Route
  { label: 'Jammu City', city: 'Jammu', state: 'Jammu & Kashmir', pincode: '180001', group: 'Jammu' },
  { label: 'Samba (Jammu Route)', city: 'Samba', state: 'Jammu & Kashmir', pincode: '184121', group: 'Jammu' },
  { label: 'Kathua (Jammu Route)', city: 'Kathua', state: 'Jammu & Kashmir', pincode: '184101', group: 'Jammu' }
];

const WHOLESALE_DELIVERY_AREAS = [...RETAIL_DELIVERY_AREAS, ...EXTRA_WHOLESALE_AREAS];

function getDeliveryAreas(isWholesale = false) {
  return isWholesale ? WHOLESALE_DELIVERY_AREAS : RETAIL_DELIVERY_AREAS;
}

function findDeliveryArea(label, isWholesale = false) {
  if (!label) return null;
  const target = String(label).trim().toLowerCase();
  const list = getDeliveryAreas(isWholesale);
  return list.find(a => a.label.toLowerCase() === target) || null;
}

module.exports = {
  RETAIL_DELIVERY_AREAS,
  WHOLESALE_DELIVERY_AREAS,
  getDeliveryAreas,
  findDeliveryArea
};
