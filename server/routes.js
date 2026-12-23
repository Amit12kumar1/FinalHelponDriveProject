/**
 * Help on Drive — Compact Modular REST API Router
 */
const express = require('express');
const { getStore, saveStore } = require('./db');
const { hashPassword, verifyPassword, createToken, extractBearerToken } = require('./auth');
const { VALID_STATUSES, generateId, normalizeStatus, resolveServiceId, calculateCharges, isValidEmail, sanitizeUser, assignMechanic } = require('./utils');

const router = express.Router();
const now = () => new Date().toISOString();
const uid = (p) => `${p}_${Date.now().toString(36)}`;

// Health
router.get('/health', (_req, res) => {
  const s = getStore();
  res.json({ status: 'ok', service: 'Help on Drive API', uptimeSec: Math.round(process.uptime()), counts: { services: s.services.length, bookings: s.bookings.length, vehicles: s.vehicles.length, garages: s.garages.length, users: s.users.length }, timestamp: now() });
});

// Auth & Users
router.post('/auth/register', (req, res) => {
  const s = getStore(), b = req.body || {};
  const role = b.role === 'provider' ? 'provider' : 'user';
  const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase(), phone = String(b.phone || '').trim(), password = String(b.password || 'password123');
  if (!name || !isValidEmail(email) || !phone) return res.status(400).json({ error: 'Name, valid email & phone required.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (s.users.some((u) => u.email.toLowerCase() === email)) return res.status(409).json({ error: 'Email already registered.' });

  const { salt, hash } = hashPassword(password);
  const user = {
    id: uid(role === 'provider' ? 'prv' : 'usr'), name, email, phone, role, city: String(b.city || 'New Delhi').trim(),
    company: role === 'provider' ? String(b.businessName || `${name}'s Garage`).trim() : undefined,
    rating: role === 'provider' ? 5.0 : undefined,
    avatar: role === 'provider' ? 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100' : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100',
    passwordSalt: salt, passwordHash: hash, createdAt: now()
  };
  s.users.unshift(user);

  let vehicle = null, garage = null;
  if (role === 'user' && b.vehicleBrand && b.vehicleNumber) {
    vehicle = { id: uid('veh'), brand: String(b.vehicleBrand).trim(), model: String(b.vehicleModel || 'Standard').trim(), number: String(b.vehicleNumber).trim().toUpperCase(), type: b.vehicleType || 'Hatchback', fuel: b.fuelType || 'Petrol', color: b.vehicleColor || 'Standard', isDefault: true };
    s.vehicles.unshift(vehicle);
  }
  if (role === 'provider') {
    garage = { id: uid('gar'), name: user.company, leadMechanic: name, phone, city: user.city, area: user.city, lat: 0, lng: 0, rating: 5.0, completedJobs: 0, avgEta: '15 min', active: true, kycVerified: false, isFlatbedAvailable: Boolean(b.hasTowing), specialties: ['flat-tyre', 'battery-jumpstart', 'minor-engine-repair'] };
    s.garages.unshift(garage);
  }

  const token = createToken();
  s.sessions[token] = { userId: user.id, createdAt: now() };
  saveStore();
  res.status(201).json({ token, user: sanitizeUser(user), vehicle, garage });
});

router.post('/auth/login', (req, res) => {
  const s = getStore(), email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
  const user = s.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password.' });
  const token = createToken();
  s.sessions[token] = { userId: user.id, createdAt: now() };
  saveStore();
  res.json({ token, user: sanitizeUser(user) });
});

router.get('/auth/me', (req, res) => {
  const s = getStore(), token = extractBearerToken(req);
  const sess = token && s.sessions[token];
  const user = sess && s.users.find((u) => u.id === sess.userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated.' });
  res.json({ user: sanitizeUser(user) });
});

router.post('/auth/logout', (req, res) => {
  const s = getStore(), token = extractBearerToken(req);
  if (token && s.sessions[token]) { delete s.sessions[token]; saveStore(); }
  res.json({ ok: true });
});

router.get('/users', (_req, res) => res.json({ users: getStore().users.map(sanitizeUser) }));
router.get('/services', (_req, res) => res.json({ services: getStore().services }));

// Garages
router.get('/garages', (_req, res) => res.json({ garages: getStore().garages }));
router.patch('/garages/:id/status', (req, res) => {
  const g = getStore().garages.find((x) => x.id === req.params.id);
  if (!g) return res.status(404).json({ error: 'Garage not found.' });
  g.active = typeof req.body?.active === 'boolean' ? req.body.active : !g.active;
  saveStore(); res.json({ garage: g });
});
router.patch('/garages/:id/kyc', (req, res) => {
  const g = getStore().garages.find((x) => x.id === req.params.id);
  if (!g) return res.status(404).json({ error: 'Garage not found.' });
  g.kycVerified = typeof req.body?.kycVerified === 'boolean' ? req.body.kycVerified : !g.kycVerified;
  saveStore(); res.json({ garage: g });
});

// Vehicles CRUD
router.get('/vehicles', (_req, res) => res.json({ vehicles: getStore().vehicles }));
router.post('/vehicles', (req, res) => {
  const s = getStore(), { brand, model, number, type = 'Hatchback', fuel = 'Petrol', color = 'Standard', isDefault = false } = req.body || {};
  if (!brand || !model || !number) return res.status(400).json({ error: 'Brand, model & registration number required.' });
  const vehicle = { id: uid('veh'), brand: String(brand).trim(), model: String(model).trim(), number: String(number).trim().toUpperCase(), type, fuel, color, isDefault: Boolean(isDefault) };
  if (vehicle.isDefault) s.vehicles.forEach((v) => { v.isDefault = false; });
  s.vehicles.unshift(vehicle); saveStore(); res.status(201).json({ vehicle });
});
router.patch('/vehicles/:id', (req, res) => {
  const s = getStore(), v = s.vehicles.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ error: 'Vehicle not found.' });
  ['brand', 'model', 'type', 'fuel', 'color'].forEach((k) => { if (req.body?.[k] !== undefined) v[k] = String(req.body[k]).trim(); });
  if (req.body?.number !== undefined) v.number = String(req.body.number).trim().toUpperCase();
  if (req.body?.isDefault === true) { s.vehicles.forEach((x) => { x.isDefault = false; }); v.isDefault = true; }
  saveStore(); res.json({ vehicle: v });
});
router.delete('/vehicles/:id', (req, res) => {
  const s = getStore(), i = s.vehicles.findIndex((x) => x.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Vehicle not found.' });
  s.vehicles.splice(i, 1); saveStore(); res.json({ ok: true });
});

// Bookings & Invoices
router.get('/bookings', (req, res) => {
  const role = String(req.query.role || 'admin').toLowerCase(), sf = normalizeStatus(req.query.status);
  let list = [...getStore().bookings];
  if (role === 'mechanic' || role === 'provider') list = list.filter((b) => b.status !== 'rejected');
  else if (role === 'customer' || role === 'user') list = list.filter((b) => b.status !== 'rejected');
  if (sf) list = list.filter((b) => b.status === sf);
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ role, count: list.length, bookings: list });
});
router.get('/bookings/:id', (req, res) => {
  const b = getStore().bookings.find((x) => x.id === req.params.id);
  return b ? res.json({ booking: b }) : res.status(404).json({ error: 'Booking not found.' });
});
router.get('/bookings/:id/invoice', (req, res) => {
  const b = getStore().bookings.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  res.json({ invoice: { invoiceNumber: `INV-${b.id.replace(/\D/g, '') || '1001'}`, bookingId: b.id, issuedAt: b.paidAt || b.updatedAt || b.createdAt, supplier: { legalName: 'Help on Drive Technologies Pvt. Ltd.', gstin: '07AAAAH0000A1Z5', hq: 'Demo service area', sacCode: '998714' }, customer: { name: b.customerName, phone: b.customerPhone, vehicle: b.vehicle, location: b.location.address }, partner: b.mechanic, serviceName: b.serviceName, charges: b.charges, paymentStatus: b.paymentStatus, paymentMethod: b.paymentMethod } });
});
router.post('/bookings', (req, res) => {
  const s = getStore(), { serviceId, customerName = 'Demo Customer', customerPhone = 'Demo phone', vehicle, location, notes = '' } = req.body || {};
  const svc = s.services.find((x) => x.id === resolveServiceId(serviceId));
  if (!svc) return res.status(400).json({ error: 'Valid serviceId required.' });
  if (!vehicle?.brand || !vehicle?.number || !location?.address) return res.status(400).json({ error: 'Vehicle and location required.' });

  const dist = Number((2.2 + Math.random() * 2.4).toFixed(1)), mechanic = assignMechanic(s.garages, svc.id), ts = now();
  const booking = {
    id: generateId('HOD-RSA'), serviceId: svc.id, serviceName: svc.name, customerName: String(customerName).trim(), customerPhone: String(customerPhone).trim(),
    vehicle: { brand: String(vehicle.brand).trim(), model: String(vehicle.model || '').trim(), number: String(vehicle.number).trim().toUpperCase(), fuel: vehicle.fuel || 'Petrol' },
    location: { address: String(location.address).trim(), lat: Number.isFinite(+location.lat) ? +location.lat : 0, lng: Number.isFinite(+location.lng) ? +location.lng : 0 },
    notes: String(notes).trim(), mechanic, status: 'pending', etaMinutes: Math.max(8, Math.round(dist * 4.5)), distanceKm: dist,
    charges: calculateCharges(svc.basePrice, dist), paymentStatus: 'pending', paymentMethod: null, createdAt: ts, updatedAt: ts,
    statusHistory: [{ status: 'pending', at: ts, note: `Assigned to ${mechanic.garageName}` }]
  };
  s.bookings.unshift(booking); saveStore(); res.status(201).json({ booking });
});
router.patch('/bookings/:id/status', (req, res) => {
  const s = getStore(), b = s.bookings.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const next = normalizeStatus(req.body?.status);
  if (!next) return res.status(400).json({ error: `Invalid status. Allowed: ${VALID_STATUSES.join(', ')}` });
  const prev = b.status;
  b.status = next; b.updatedAt = now();
  b.etaMinutes = { pending: 14, accepted: 12, en_route: 6, arrived: 0, completed: 0, rejected: 0 }[next];
  if (next === 'en_route') { b.mechanic.lat = +((b.mechanic.lat + b.location.lat) / 2).toFixed(5); b.mechanic.lng = +((b.mechanic.lng + b.location.lng) / 2).toFixed(5); }
  else if (next === 'arrived' || next === 'completed') { b.mechanic.lat = b.location.lat; b.mechanic.lng = b.location.lng; }
  if (next === 'completed' && prev !== 'completed') { const g = s.garages.find((x) => x.id === b.mechanic.id); if (g) g.completedJobs++; }
  (b.statusHistory = b.statusHistory || []).push({ status: next, at: b.updatedAt, note: req.body?.note || `Status changed to ${next}` });
  saveStore(); res.json({ booking: b });
});
router.patch('/bookings/:id/pay', (req, res) => {
  const b = getStore().bookings.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  b.paymentStatus = 'paid'; b.paymentMethod = ['UPI', 'Card', 'Cash'].includes(req.body?.method) ? req.body.method : 'UPI'; b.paidAt = b.updatedAt = now();
  saveStore(); res.json({ booking: b });
});
router.delete('/bookings/:id', (req, res) => {
  const s = getStore(), i = s.bookings.findIndex((x) => x.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Booking not found.' });
  s.bookings.splice(i, 1); saveStore(); res.json({ ok: true });
});

// SOS, Reviews, Stats & Newsletter
router.get('/sos', (_req, res) => res.json({ alerts: getStore().sosAlerts }));
router.post('/sos', (req, res) => {
  const s = getStore(), { callerName = 'Motorist', callerPhone = 'Demo phone', address = 'Live GPS Alert', lat, lng, accuracy = 15 } = req.body || {};
  const alert = { id: generateId('SOS'), callerName: String(callerName).trim(), callerPhone: String(callerPhone).trim(), address: String(address).trim(), lat: Number.isFinite(+lat) ? +(+lat).toFixed(6) : 0, lng: Number.isFinite(+lng) ? +(+lng).toFixed(6) : 0, accuracy: +accuracy || 15, status: 'dispatched', createdAt: now() };
  s.sosAlerts.unshift(alert); saveStore(); res.status(201).json({ alert });
});
router.patch('/sos/:id/resolve', (req, res) => {
  const a = getStore().sosAlerts.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json({ error: 'SOS alert not found.' });
  a.status = 'resolved'; a.resolvedAt = now(); saveStore(); res.json({ alert: a });
});

router.get('/reviews', (_req, res) => res.json({ reviews: getStore().reviews || [] }));
router.post('/reviews', (req, res) => {
  const s = getStore(), review = { id: uid('rev'), bookingId: String(req.body?.bookingId || ''), rating: Math.min(5, Math.max(1, +req.body?.rating || 5)), comment: String(req.body?.comment || 'Great service!').trim(), createdAt: now() };
  s.reviews.unshift(review); saveStore(); res.status(201).json({ review });
});

router.get('/stats', (_req, res) => {
  const s = getStore(), valid = s.bookings.filter((b) => b.status !== 'rejected');
  const ratings = s.reviews.map((r) => +r.rating || 5);
  res.json({
    totalRescues: valid.length,
    completedRescues: valid.filter((b) => b.status === 'completed').length,
    activeRescues: valid.filter((b) => ['accepted', 'en_route', 'arrived'].includes(b.status)).length,
    pendingRescues: valid.filter((b) => b.status === 'pending').length,
    totalPartners: s.garages.length,
    activeMechanics: s.garages.filter((g) => g.active).length,
    verifiedPartners: s.garages.filter((g) => g.kycVerified !== false).length,
    registeredUsers: s.users.length,
    revenue: valid.reduce((t, b) => t + (+b.charges?.total || 0), 0),
    settledRevenue: valid.filter((b) => b.paymentStatus === 'paid').reduce((t, b) => t + (+b.charges?.total || 0), 0),
    totalSosAlerts: s.sosAlerts.length,
    activeSosCount: s.sosAlerts.filter((a) => a.status !== 'resolved').length,
    avgEtaMinutes: 15,
    avgRating: ratings.length ? +(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : 4.9,
    updatedAt: now()
  });
});

router.post('/newsletter', (req, res) => {
  const s = getStore(), email = String(req.body?.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required.' });
  if (!s.subscribers.includes(email)) { s.subscribers.push(email); saveStore(); }
  res.status(201).json({ ok: true, message: 'Subscribed to updates.' });
});

module.exports = router;
