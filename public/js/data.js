/**
 * Help on Drive — Compact API-Synced Data Layer (Express REST + localStorage fallback)
 */
(function () {
  const USERS = {
    user: { id: 'usr_001', name: 'Demo Customer', email: 'user@helpondrive.com', role: 'user', phone: 'Demo phone', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100' },
    provider: { id: 'prv_001', name: 'Demo Mechanic', email: 'provider@helpondrive.com', role: 'provider', phone: 'Demo phone', company: 'SpeedFix Express Garage', rating: 4.9, avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100' },
    admin: { id: 'adm_001', name: 'Help on Drive SuperAdmin', email: 'admin@helpondrive.com', role: 'admin', phone: 'Demo phone', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100' }
  };

  const SVC_META = {
    'flat-tyre': ['puncture', '🛞', 'https://images.unsplash.com/photo-1578844251758-2f71da64c96f?w=400&q=80'],
    'battery-jumpstart': ['battery', '⚡', 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=400&q=80'],
    'flatbed-towing': ['towing', '🚛', 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=400&q=80'],
    'key-lockout': ['lockout', '🔑', 'https://images.unsplash.com/photo-1582139329536-e7284fece509?w=400&q=80'],
    'minor-engine-repair': ['repair', '🔧', 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=400&q=80']
  };
  const UI_TO_API = Object.fromEntries(Object.entries(SVC_META).flatMap(([k, [ui]]) => [[ui, k], [k, k]]));

  const DEFAULT_SERVICES = [
    { id: 'puncture', apiId: 'flat-tyre', name: 'Flat Tyre Repair', icon: '🛞', basePrice: 199, image: SVC_META['flat-tyre'][2], desc: 'Tubeless puncture plugging or spare wheel mounting' },
    { id: 'battery', apiId: 'battery-jumpstart', name: 'Battery Jumpstart', icon: '⚡', basePrice: 349, image: SVC_META['battery-jumpstart'][2], desc: 'Heavy-duty 12V jumpstart & alternator check' },
    { id: 'towing', apiId: 'flatbed-towing', name: 'Flatbed Tow Truck', icon: '🚛', basePrice: 799, image: SVC_META['flatbed-towing'][2], desc: 'Hydraulic flatbed towing to certified garage' },
    { id: 'lockout', apiId: 'key-lockout', name: 'Key Lockout', icon: '🔑', basePrice: 449, image: SVC_META['key-lockout'][2], desc: 'Non-damaging car door entry & key retrieval' },
    { id: 'repair', apiId: 'minor-engine-repair', name: 'Minor On-Spot Repair', icon: '🔧', basePrice: 499, image: SVC_META['minor-engine-repair'][2], desc: 'Coolant, fuse, belt & brake emergency fix' }
  ];

  const DEFAULT_VEHICLES = [
    { id: 'veh_01', brand: 'Hyundai', model: 'i20 Asta', number: 'DEMO-VEHICLE-01', type: 'Hatchback', fuel: 'Petrol', color: 'Polar White', isDefault: true },
    { id: 'veh_02', brand: 'Tata', model: 'Nexon EV', number: 'DEMO-VEHICLE-02', type: 'SUV', fuel: 'Electric', color: 'Daytona Grey', isDefault: false }
  ];

  const DEFAULT_BOOKINGS = [{
    id: 'HOD-RSA-8821', type: 'assistance', serviceType: 'Flat Tyre Repair',
    vehicle: { brand: 'Hyundai', model: 'i20 Asta', number: 'DEMO-VEHICLE-01' },
    provider: { ...USERS.provider, lat: 0, lng: 0 },
    location: { address: 'Demo service area, Outer Ring Road, New Delhi', lat: 0, lng: 0 },
    status: 'on_the_way', charges: { base: 199, distance: 105, platform: 50, gst: 64, total: 418 },
    paymentStatus: 'pending', paymentMethod: 'Pending Settlement', createdAt: 'Today, 10:45 AM'
  }];

  const getLS = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
  const setLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const fmtTime = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? String(iso || 'Just now') : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  // Init local cache & clean deprecated keys
  ['hod_user_driver', 'hod_stations'].forEach(k => localStorage.removeItem(k));
  if (!localStorage.getItem('hod_current_role') || localStorage.getItem('hod_current_role') === 'driver') localStorage.setItem('hod_current_role', 'user');
  if (!localStorage.getItem('hod_vehicles')) setLS('hod_vehicles', DEFAULT_VEHICLES);
  if (!localStorage.getItem('hod_bookings')) setLS('hod_bookings', DEFAULT_BOOKINGS);
  if (!localStorage.getItem('hod_sos_alerts')) setLS('hod_sos_alerts', []);
  if (!localStorage.getItem('hod_reviews')) setLS('hod_reviews', []);
  ['user', 'provider'].forEach(r => { const s = getLS('hod_user_' + r, null); if (s) USERS[r] = s; });

  // Auto-detect Express API origin (supports both :3000 & VS Code Live Server :5500)
  const { protocol, hostname, port } = window.location;
  const API_BASE = protocol !== 'file:' && ['localhost', '127.0.0.1'].includes(hostname) && port && port !== '3000'
    ? `http://${hostname}:3000` : '';

  async function api(url, opts = {}) {
    if (protocol === 'file:') throw new Error('Offline mode');
    const res = await fetch(`${API_BASE}${url}`, { headers: { 'Content-Type': 'application/json' }, ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  const normSvc = (s) => {
    const [id, icon, image] = SVC_META[s.id] || [s.id, '🔧', SVC_META['minor-engine-repair'][2]];
    return { id, apiId: s.id, name: s.name, icon, basePrice: s.basePrice, image, desc: s.shortDesc || s.desc || '' };
  };

  const normBook = (b) => {
    const m = b.mechanic || b.provider || USERS.provider;
    return {
      id: b.id, type: 'assistance', serviceId: b.serviceId,
      serviceType: b.serviceName || b.serviceType || 'Roadside Assistance',
      customerName: b.customerName || USERS.user.name, customerPhone: b.customerPhone || USERS.user.phone,
      vehicle: b.vehicle || { brand: 'Car', model: '', number: '' },
      provider: { id: m.id || 'prv_001', name: m.name || USERS.provider.name, phone: m.phone || USERS.provider.phone, company: m.garageName || m.company || USERS.provider.company, rating: m.rating || 4.9, avatar: m.avatar || USERS.provider.avatar, lat: m.lat ?? 0, lng: m.lng ?? 0 },
      location: b.location || { address: 'New Delhi', lat: 0, lng: 0 },
      status: b.status === 'en_route' ? 'on_the_way' : b.status,
      charges: { base: b.charges?.base ?? 199, distance: b.charges?.transit ?? b.charges?.distance ?? 105, platform: b.charges?.platform ?? 50, gst: b.charges?.gst ?? 64, total: b.charges?.total ?? 418 },
      paymentStatus: b.paymentStatus || 'pending',
      paymentMethod: b.paymentStatus === 'paid' ? `${b.paymentMethod || 'UPI'} (Paid)` : (b.paymentMethod || 'Pending Settlement'),
      createdAt: fmtTime(b.createdAt)
    };
  };

  const normSOS = (a) => ({
    id: a.id, userName: a.callerName || a.userName || 'Motorist', phone: a.callerPhone || a.phone || '',
    location: a.address || a.location || 'Highway GPS', lat: a.lat ?? 0, lng: a.lng ?? 0,
    time: a.time || fmtTime(a.createdAt), status: a.status || 'dispatched'
  });

  const HOD = {
    USERS, SERVICES: [...DEFAULT_SERVICES], GARAGES: [], stats: null, apiConnected: false,
    getGarages: () => (HOD.GARAGES.length ? HOD.GARAGES : getLS('hod_garages', [])),
    getCurrentRole: () => localStorage.getItem('hod_current_role') || 'user',
    getCurrentUser: () => USERS[HOD.getCurrentRole()] || USERS.user,
    switchRole: (r) => { if (USERS[r]) { localStorage.setItem('hod_current_role', r); location.reload(); } },
    getVehicles: () => getLS('hod_vehicles', []),
    getBookings: () => getLS('hod_bookings', []),
    getSOSAlerts: () => getLS('hod_sos_alerts', []),
    getActiveBooking: () => { const b = HOD.getBookings(); return b.find(x => x.status !== 'completed' && x.status !== 'rejected') || b[0] || null; },

    addVehicle(v) {
      const item = { id: 'veh_' + Date.now().toString().slice(-4), ...v };
      setLS('hod_vehicles', [item, ...HOD.getVehicles()]);
      api('/api/vehicles', { method: 'POST', body: JSON.stringify(v) })
        .then(d => setLS('hod_vehicles', HOD.getVehicles().map(x => (x.id === item.id ? d.vehicle : x)))).catch(() => {});
      return item;
    },
    async addVehicleAsync(v) {
      try {
        const { vehicle } = await api('/api/vehicles', { method: 'POST', body: JSON.stringify(v) });
        setLS('hod_vehicles', [vehicle, ...HOD.getVehicles()]);
        return vehicle;
      } catch { return HOD.addVehicle(v); }
    },
    deleteVehicle(id) {
      setLS('hod_vehicles', HOD.getVehicles().filter(v => v.id !== id));
      api(`/api/vehicles/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    },

    async createBookingAsync(b) {
      const apiServiceId = b.apiServiceId || UI_TO_API[b.serviceId] || 'flat-tyre';
      const u = HOD.getCurrentUser();
      try {
        const { booking } = await api('/api/bookings', {
          method: 'POST',
          body: JSON.stringify({ serviceId: apiServiceId, customerName: u.name, customerPhone: u.phone, vehicle: b.vehicle, location: b.location, notes: b.problemDescription || '' })
        });
        const norm = normBook(booking);
        setLS('hod_bookings', [norm, ...HOD.getBookings()]);
        return norm;
      } catch {
        const local = { id: 'HOD-RSA-' + Math.floor(1000 + Math.random() * 8999), status: 'pending', createdAt: 'Just now', paymentStatus: 'pending', paymentMethod: 'Pending Settlement', ...b };
        setLS('hod_bookings', [local, ...HOD.getBookings()]);
        return local;
      }
    },
    createBooking: (b) => { HOD.createBookingAsync(b); return b; },

    updateBookingStatus(id, status) {
      const list = HOD.getBookings();
      const b = list.find(x => x.id === id);
      if (b) { b.status = status; setLS('hod_bookings', list); }
      api(`/api/bookings/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: status === 'on_the_way' ? 'en_route' : status }) })
        .then(d => d.booking && setLS('hod_bookings', HOD.getBookings().map(x => (x.id === id ? normBook(d.booking) : x)))).catch(() => {});
      return b;
    },

    updatePaymentStatus(id, status, method = 'UPI') {
      const list = HOD.getBookings();
      const b = list.find(x => x.id === id);
      if (b) { b.paymentStatus = status; b.paymentMethod = status === 'paid' ? `${method} (Paid)` : b.paymentMethod; setLS('hod_bookings', list); }
      if (status === 'paid') api(`/api/bookings/${encodeURIComponent(id)}/pay`, { method: 'PATCH', body: JSON.stringify({ method }) }).catch(() => {});
      return b;
    },

    async triggerSOSAsync(lat, lng, address) {
      const u = HOD.getCurrentUser();
      try {
        const { alert } = await api('/api/sos', { method: 'POST', body: JSON.stringify({ callerName: u.name, callerPhone: u.phone, address: address || 'Highway GPS Alert', lat: lat || 0, lng: lng || 0 }) });
        const norm = normSOS(alert);
        setLS('hod_sos_alerts', [norm, ...HOD.getSOSAlerts()]);
        return norm;
      } catch {
        const local = { id: 'SOS-' + Math.floor(1000 + Math.random() * 8999), userName: u.name, phone: u.phone, location: address || 'Highway GPS Alert', lat: lat || 0, lng: lng || 0, time: 'Just now', status: 'dispatched' };
        setLS('hod_sos_alerts', [local, ...HOD.getSOSAlerts()]);
        return local;
      }
    },
    triggerSOS: (lat, lng, addr) => HOD.triggerSOSAsync(lat, lng, addr),

    async resolveSOSAsync(id) {
      try {
        const { alert } = await api(`/api/sos/${encodeURIComponent(id)}/resolve`, { method: 'PATCH' });
        setLS('hod_sos_alerts', HOD.getSOSAlerts().map(a => (a.id === id ? normSOS(alert) : a)));
      } catch { setLS('hod_sos_alerts', HOD.getSOSAlerts().map(a => (a.id === id ? { ...a, status: 'resolved' } : a))); }
    },

    addReview(review) {
      setLS('hod_reviews', [{ id: 'rev_' + Date.now(), date: new Date().toLocaleDateString(), ...review }, ...getLS('hod_reviews', [])]);
      api('/api/reviews', { method: 'POST', body: JSON.stringify(review) }).catch(() => {});
    },

    async toggleGarageStatusAsync(id, active) {
      const { garage } = await api(`/api/garages/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ active }) });
      HOD.GARAGES = HOD.getGarages().map(g => (g.id === id ? garage : g));
      setLS('hod_garages', HOD.GARAGES);
      return garage;
    },

    async toggleGarageKYCAsync(id) {
      const { garage } = await api(`/api/garages/${encodeURIComponent(id)}/kyc`, { method: 'PATCH' });
      HOD.GARAGES = HOD.getGarages().map(g => (g.id === id ? garage : g));
      setLS('hod_garages', HOD.GARAGES);
      if (HOD.stats) HOD.stats.verifiedPartners = HOD.GARAGES.filter(g => g.kycVerified !== false).length;
      return garage;
    },

    getInvoiceAsync: async (id) => (await api(`/api/bookings/${encodeURIComponent(id)}/invoice`)).invoice,

    async registerUserAsync(data) {
      try {
        const res = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(data) });
        if (res.token) localStorage.setItem('hod_token', res.token);
        const role = res.user.role === 'provider' ? 'provider' : 'user';
        USERS[role] = res.user;
        setLS('hod_user_' + role, res.user);
        localStorage.setItem('hod_current_role', role);
        if (res.vehicle) setLS('hod_vehicles', [res.vehicle, ...HOD.getVehicles()]);
        if (res.garage) { HOD.GARAGES = [res.garage, ...HOD.getGarages()]; setLS('hod_garages', HOD.GARAGES); }
        return { success: true, user: res.user, token: res.token };
      } catch (err) {
        if (err.message !== 'Offline mode') return { success: false, error: err.message };
        const role = data.role === 'provider' ? 'provider' : 'user';
        const u = { id: (role === 'provider' ? 'prv_' : 'usr_') + Date.now().toString().slice(-4), ...data, role };
        USERS[role] = u; setLS('hod_user_' + role, u); localStorage.setItem('hod_current_role', role);
        return { success: true, user: u };
      }
    },

    async syncFromServer() {
      const role = HOD.getCurrentRole() === 'provider' ? 'mechanic' : HOD.getCurrentRole() === 'admin' ? 'admin' : 'customer';
      try {
        const [s, v, b, a, st, g] = await Promise.all([
          api('/api/services'), api('/api/vehicles'), api(`/api/bookings?role=${role}`),
          api('/api/sos'), api('/api/stats'), api('/api/garages')
        ]);
        if (s.services?.length) HOD.SERVICES = s.services.map(normSvc);
        if (v.vehicles) setLS('hod_vehicles', v.vehicles);
        if (b.bookings) setLS('hod_bookings', b.bookings.map(normBook));
        if (a.alerts) setLS('hod_sos_alerts', a.alerts.map(normSOS));
        if (g.garages) { HOD.GARAGES = g.garages; setLS('hod_garages', g.garages); }
        HOD.stats = st || null;
        HOD.apiConnected = true;
      } catch { HOD.apiConnected = false; }
      return HOD.apiConnected;
    }
  };

  HOD.ready = HOD.syncFromServer();
  window.HOD = HOD;
})();
