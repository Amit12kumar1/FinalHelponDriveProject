/**
 * Help on Drive — Compact Atomic JSON Store (./data/store.json)
 */
const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function createSeed() {
  const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
  const uPwd = hashPassword('password123'), pPwd = hashPassword('password123'), aPwd = hashPassword('admin123');
  return {
    services: [
      { id: 'flat-tyre', name: 'Flat Tyre Repair', shortDesc: 'On-spot tubeless puncture plugging or spare wheel swap.', basePrice: 199, eta: '12–18 min', icon: 'disc-3' },
      { id: 'battery-jumpstart', name: 'Battery Jumpstart', shortDesc: 'Heavy-duty 12V jumpstart & alternator health check.', basePrice: 349, eta: '15–20 min', icon: 'battery-charging' },
      { id: 'flatbed-towing', name: 'Flatbed Towing', shortDesc: 'Zero-damage hydraulic flatbed carrier to garage.', basePrice: 799, eta: '20–30 min', icon: 'truck' },
      { id: 'key-lockout', name: 'Key Lockout', shortDesc: 'Scratch-free door unlocking & key retrieval.', basePrice: 449, eta: '15–25 min', icon: 'key-round' },
      { id: 'minor-engine-repair', name: 'Minor Engine Repair', shortDesc: 'Coolant, fuse, belt & clutch roadside fix.', basePrice: 499, eta: '18–25 min', icon: 'wrench' }
    ],
    users: [
      { id: 'usr_001', name: 'Demo Customer', email: 'user@helpondrive.com', phone: 'Demo phone', role: 'user', city: 'New Delhi', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100', passwordSalt: uPwd.salt, passwordHash: uPwd.hash, createdAt: ago(2400) },
      { id: 'prv_001', name: 'Demo Mechanic', email: 'provider@helpondrive.com', phone: 'Demo phone', role: 'provider', city: 'Demo region', company: 'SpeedFix Express Garage', rating: 4.9, avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100', passwordSalt: pPwd.salt, passwordHash: pPwd.hash, createdAt: ago(4800) },
      { id: 'adm_001', name: 'Help on Drive SuperAdmin', email: 'admin@helpondrive.com', phone: 'Demo phone', role: 'admin', city: 'Demo region', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100', passwordSalt: aPwd.salt, passwordHash: aPwd.hash, createdAt: ago(9000) }
    ],
    sessions: {},
    garages: [
      { id: 'gar_01', name: 'SpeedFix Express Garage', leadMechanic: 'Demo Mechanic', phone: 'Demo phone', city: 'Demo region', area: 'Demo service area', lat: 0, lng: 0, rating: 4.9, completedJobs: 412, avgEta: '14 min', active: true, kycVerified: true, isFlatbedAvailable: true, specialties: ['flat-tyre', 'battery-jumpstart', 'minor-engine-repair'] },
      { id: 'gar_02', name: 'HighwayShield Recovery & Tow', leadMechanic: 'Demo Mechanic Two', phone: 'Demo phone', city: 'Demo region', area: 'Demo service area', lat: 0, lng: 0, rating: 4.8, completedJobs: 289, avgEta: '17 min', active: true, kycVerified: true, isFlatbedAvailable: true, specialties: ['flatbed-towing', 'flat-tyre', 'minor-engine-repair'] },
      { id: 'gar_03', name: 'MetroKey & Auto Assist', leadMechanic: 'Demo Mechanic Three', phone: 'Demo phone', city: 'Noida', area: 'Sector 18 & Expressway', lat: 0, lng: 0, rating: 4.9, completedJobs: 196, avgEta: '15 min', active: true, kycVerified: true, isFlatbedAvailable: false, specialties: ['key-lockout', 'battery-jumpstart', 'flat-tyre'] }
    ],
    vehicles: [
      { id: 'veh_01', brand: 'Hyundai', model: 'i20 Asta', number: 'DEMO-VEHICLE-01', type: 'Hatchback', fuel: 'Petrol', color: 'Polar White', isDefault: true },
      { id: 'veh_02', brand: 'Tata', model: 'Nexon EV', number: 'DEMO-VEHICLE-02', type: 'SUV', fuel: 'Electric', color: 'Daytona Grey', isDefault: false },
      { id: 'veh_03', brand: 'Honda', model: 'City ZX', number: 'DEMO-VEHICLE-03', type: 'Sedan', fuel: 'Petrol', color: 'Platinum White', isDefault: false }
    ],
    bookings: [
      {
        id: 'HOD-RSA-8821', serviceId: 'flat-tyre', serviceName: 'Flat Tyre Repair', customerName: 'Demo Customer', customerPhone: 'Demo phone',
        vehicle: { brand: 'Hyundai', model: 'i20 Asta', number: 'DEMO-VEHICLE-01', fuel: 'Petrol' },
        location: { address: 'Demo service area, Outer Ring Road, New Delhi', lat: 0, lng: 0 },
        notes: 'Rear-left tyre punctured near metro pillar 42.',
        mechanic: { id: 'gar_01', name: 'Demo Mechanic', garageName: 'SpeedFix Express Garage', phone: 'Demo phone', rating: 4.9, vehicleCode: 'VAN-DL-04', lat: 0, lng: 0 },
        status: 'en_route', etaMinutes: 9, distanceKm: 2.8,
        charges: { base: 199, transit: 105, platform: 50, subtotal: 354, cgst: 32, sgst: 32, gst: 64, total: 418 },
        paymentStatus: 'pending', paymentMethod: null, createdAt: ago(14), updatedAt: ago(3),
        statusHistory: [{ status: 'pending', at: ago(14), note: 'Request placed' }, { status: 'en_route', at: ago(3), note: 'Van dispatched' }]
      },
      {
        id: 'HOD-RSA-8715', serviceId: 'key-lockout', serviceName: 'Key Lockout', customerName: 'Demo Customer Two', customerPhone: 'Demo phone',
        vehicle: { brand: 'Honda', model: 'City ZX', number: 'DEMO-VEHICLE-03', fuel: 'Petrol' },
        location: { address: 'Demo service area', lat: 0, lng: 0 },
        notes: 'Keys locked inside trunk.',
        mechanic: { id: 'gar_03', name: 'Demo Mechanic Three', garageName: 'MetroKey & Auto Assist', phone: 'Demo phone', rating: 4.9, vehicleCode: 'KEY-UP-09', lat: 0, lng: 0 },
        status: 'completed', etaMinutes: 0, distanceKm: 2.2,
        charges: { base: 449, transit: 105, platform: 50, subtotal: 604, cgst: 54, sgst: 54, gst: 108, total: 712 },
        paymentStatus: 'paid', paymentMethod: 'UPI', createdAt: ago(190), updatedAt: ago(148),
        statusHistory: [{ status: 'completed', at: ago(148), note: 'Unlocked with zero damage' }]
      }
    ],
    sosAlerts: [{ id: 'SOS-4910', callerName: 'Demo Caller', callerPhone: 'Demo phone', address: 'Demo service area', lat: 0, lng: 0, accuracy: 18, status: 'dispatched', createdAt: ago(26) }],
    reviews: [{ id: 'rev_seed_1', bookingId: 'HOD-RSA-8715', rating: 5, comment: 'Zero-scratch unlocking in under 20 min.', createdAt: ago(140) }],
    subscribers: []
  };
}

function writeAtomic(content) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, STORE_PATH);
}

let store;
try {
  if (fs.existsSync(STORE_PATH)) {
    const seed = createSeed();
    const loaded = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    store = { ...seed, ...loaded };
    store.garages = (store.garages || []).map((g) => ({ active: g.active !== false, kycVerified: g.kycVerified !== false, ...g }));
  } else {
    store = createSeed();
    writeAtomic(JSON.stringify(store, null, 2));
  }
} catch {
  store = createSeed();
}

const getStore = () => store;
const saveStore = () => { try { writeAtomic(JSON.stringify(store, null, 2)); } catch (e) { console.error('[DB]', e.message); } };

module.exports = { getStore, saveStore, STORE_PATH };
