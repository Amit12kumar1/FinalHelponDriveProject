/**
 * Help on Drive — Backend Utility Helpers
 */

const VALID_STATUSES = ['pending', 'accepted', 'en_route', 'arrived', 'completed', 'rejected'];

const SERVICE_ID_ALIASES = {
  puncture: 'flat-tyre',
  battery: 'battery-jumpstart',
  towing: 'flatbed-towing',
  lockout: 'key-lockout',
  repair: 'minor-engine-repair',
  'flat-tyre': 'flat-tyre',
  'battery-jumpstart': 'battery-jumpstart',
  'flatbed-towing': 'flatbed-towing',
  'key-lockout': 'key-lockout',
  'minor-engine-repair': 'minor-engine-repair'
};

function generateId(prefix) {
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function normalizeStatus(input) {
  if (!input || typeof input !== 'string') return null;
  const s = input.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'on_the_way' || s === 'enroute') return 'en_route';
  return VALID_STATUSES.includes(s) ? s : null;
}

function resolveServiceId(input) {
  if (!input || typeof input !== 'string') return null;
  const key = input.trim().toLowerCase();
  return SERVICE_ID_ALIASES[key] || null;
}

function calculateCharges(basePrice, distanceKm = 4.2) {
  const base = Math.max(0, Number(basePrice) || 199);
  const transit = Math.max(75, Math.round(Number(distanceKm || 4.2) * 25));
  const platform = 50;
  const subtotal = base + transit + platform;
  const cgst = Math.round(subtotal * 0.09);
  const sgst = Math.round(subtotal * 0.09);
  const gst = cgst + sgst;
  const total = subtotal + gst;
  return { base, transit, platform, subtotal, cgst, sgst, gst, total };
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, passwordSalt, ...safe } = user;
  return safe;
}

function assignMechanic(garages, serviceId) {
  const pool = garages.filter((g) => g.active && g.kycVerified !== false);
  const active = pool.length ? pool : garages;
  const match =
    active.find((g) => Array.isArray(g.specialties) && g.specialties.includes(serviceId)) ||
    active[0];

  const vehicleCode = match.isFlatbedAvailable
    ? `TOW-${match.id.slice(-2).toUpperCase()}-04`
    : `VAN-${match.id.slice(-2).toUpperCase()}-02`;

  return {
    id: match.id,
    name: match.leadMechanic,
    garageName: match.name,
    phone: match.phone,
    rating: match.rating || 4.9,
    vehicleCode,
    lat: match.lat,
    lng: match.lng
  };
}

module.exports = {
  VALID_STATUSES,
  generateId,
  normalizeStatus,
  resolveServiceId,
  calculateCharges,
  isValidEmail,
  sanitizeUser,
  assignMechanic
};
