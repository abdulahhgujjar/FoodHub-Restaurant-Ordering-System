/**
 * FoodHub – Data Layer
 * Menu, categories, coupons, settings, reviews, accounts and orders now live
 * in MongoDB behind the Node.js REST API (/api). This file loads them into
 * memory so the pages can keep reading them with the same simple functions
 * (FoodHubData.getMenu() etc.), and sends every change to the API.
 * A WebSocket (/ws) keeps the data up to date while a page is open.
 *
 * Only things that belong to this browser stay in LocalStorage: the cart,
 * the chosen coupon, favourites, recently viewed dishes, the theme, the login
 * token and the keys for orders placed from this browser.
 */
(function (global) {
  'use strict';

  const KEYS = {
    CART: 'foodhub_cart_v1',
    CURRENT_USER: 'foodhub_current_user_v1',
    TOKEN: 'foodhub_token_v1',
    ADMIN_SESSION: 'foodhub_admin_session_v2',
    APPLIED_COUPON: 'foodhub_applied_coupon_v1',
    FAVOURITES: 'foodhub_favourites_v1',
    RECENT: 'foodhub_recent_v1',
    ORDER_KEYS: 'foodhub_order_keys_v1',
    THEME: 'foodhub_theme_v1'
  };

  // Shown until the real settings arrive from the server
  const DEFAULT_SETTINGS = {
    restaurantName: 'FoodHub',
    tagline: 'Delicious Food, Delivered to Your Door.',
    address: '',
    phone: '',
    whatsappNumber: '',
    email: '',
    deliveryFee: 150,
    freeDeliveryAbove: 2500,
    openingHours: { weekdays: '', friday: '', weekend: '' }
  };

  const cache = {
    categories: [],
    menu: [],
    coupons: [], // active coupons (everyone)
    allCoupons: [], // admin only
    settings: DEFAULT_SETTINGS,
    reviews: {},
    orders: [], // admin: all orders; customer: their own orders
    customers: [], // admin only
    messages: [] // admin only
  };

  const isAdminPage = /admin\.html$/.test(global.location.pathname);

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return JSON.parse(JSON.stringify(fallback));
      return JSON.parse(raw);
    } catch (e) {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function writeStorage(key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------------- REST API ---------------- */

  const customerToken = () => readStorage(KEYS.TOKEN, null);
  const adminSession = () => readStorage(KEYS.ADMIN_SESSION, null);
  const adminToken = () => (adminSession() ? adminSession().token : null);
  // The admin page acts as the admin; every other page as the customer
  const pageToken = () => (isAdminPage ? adminToken() : customerToken());

  async function request(method, path, body, options = {}) {
    const token = options.token === undefined ? pageToken() : options.token;
    const headers = { ...(options.headers || {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      throw new Error('Cannot reach the FoodHub server. Please check your connection and try again.');
    }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // The login has expired or the account was removed
      if (res.status === 401 && token) forgetToken(token);
      const err = new Error(data.message || 'Something went wrong. Please try again.');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function forgetToken(token) {
    if (token === customerToken()) {
      writeStorage(KEYS.TOKEN, null);
      writeStorage(KEYS.CURRENT_USER, null);
    }
    if (token === adminToken()) writeStorage(KEYS.ADMIN_SESSION, null);
  }

  /* ---------------- Loading ---------------- */

  const loaders = {
    categories: async () => (cache.categories = await request('GET', '/categories')),
    menu: async () => (cache.menu = await request('GET', '/menu')),
    coupons: async () => {
      cache.coupons = await request('GET', '/coupons');
      if (isAdminPage && adminToken()) cache.allCoupons = await request('GET', '/coupons/all');
    },
    settings: async () => (cache.settings = await request('GET', '/settings')),
    reviews: async () => (cache.reviews = await request('GET', '/menu/reviews'))
  };

  async function loadPublicData() {
    await Promise.all([loaders.categories(), loaders.menu(), loaders.coupons(), loaders.settings(), loaders.reviews()]);
    dropMissingCartItems();
  }

  // Carts saved before a dish was deleted (or by the old LocalStorage version)
  function dropMissingCartItems() {
    const ids = new Set(cache.menu.map((m) => m.id));
    const cart = readStorage(KEYS.CART, []);
    const kept = cart.filter((line) => ids.has(line.itemId));
    if (kept.length !== cart.length) writeStorage(KEYS.CART, kept);
    writeStorage(KEYS.FAVOURITES, readStorage(KEYS.FAVOURITES, []).filter((id) => ids.has(id)));
    writeStorage(KEYS.RECENT, readStorage(KEYS.RECENT, []).filter((id) => ids.has(id)));
  }

  let loadError = null;
  const ready = loadPublicData().catch((err) => {
    loadError = err;
  });

  /**
   * Runs fn once the page has loaded AND the data has arrived from the API
   * (used instead of DOMContentLoaded). Callbacks run in the order given.
   */
  const domReady = new Promise((resolve) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resolve);
    else resolve();
  });
  const allReady = Promise.all([domReady, ready]);
  let errorShown = false;
  function onReady(fn) {
    allReady.then(() => {
      if (loadError && !errorShown) {
        errorShown = true;
        if (global.FoodHubUI) global.FoodHubUI.showToast(loadError.message, 'error');
      }
      fn();
    });
  }

  /* ---------------- Live updates (WebSocket) ---------------- */

  let socket = null;
  let retryMs = 1000;
  const tracked = new Map(); // orderId -> key, sent again after reconnecting

  function connectRealtime() {
    const token = pageToken();
    const proto = global.location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${proto}://${global.location.host}/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`);
    socket.onmessage = (e) => handleRealtime(JSON.parse(e.data));
    socket.onclose = (e) => {
      socket = null;
      if (e.code === 4401) forgetToken(token); // login no longer valid
      setTimeout(connectRealtime, retryMs);
      retryMs = Math.min(retryMs * 2, 15000);
    };
  }

  function sendTrack(orderId, key) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'track', orderId, key: key || '' }));
    }
  }

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
  }

  async function handleRealtime({ type, payload }) {
    if (type === 'connection:ready') {
      retryMs = 1000;
      tracked.forEach((key, orderId) => sendTrack(orderId, key));
      emit('foodhub:live', {});
      return;
    }
    if (type === 'store:updated') {
      const reload = loaders[payload.part];
      if (reload) await reload().catch(() => {});
      // A renamed category also renames its dishes; a review changes a dish's rating
      if (payload.part === 'categories' || payload.part === 'reviews') await loaders.menu().catch(() => {});
      dropMissingCartItems();
      if (global.FoodHubUI) global.FoodHubUI.refreshShell();
      if (typeof global.onFoodHubMenuUpdated === 'function') global.onFoodHubMenuUpdated();
      if (typeof global.onFoodHubCartChanged === 'function') global.onFoodHubCartChanged();
      emit('foodhub:store-updated', payload);
      return;
    }
    if (type === 'order:created' || type === 'order:updated') {
      upsertOrder(payload);
      if (typeof global.onFoodHubOrdersUpdated === 'function') global.onFoodHubOrdersUpdated(payload);
      emit(type === 'order:created' ? 'foodhub:order-created' : 'foodhub:order-updated', payload);
      return;
    }
    if (type === 'contact:created') {
      cache.messages.unshift(payload);
      emit('foodhub:contact-created', payload);
    }
  }

  function upsertOrder(order) {
    const idx = cache.orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) cache.orders[idx] = order;
    else cache.orders.unshift(order);
  }

  ready.then(() => {
    if (!loadError) connectRealtime();
  });

  /* ---------------- Customer accounts ---------------- */

  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role });

  function startSession({ token, user }) {
    writeStorage(KEYS.TOKEN, token);
    writeStorage(KEYS.CURRENT_USER, publicUser(user));
    return user;
  }

  /* ---------------- Orders placed from this browser ---------------- */

  const orderKeys = () => readStorage(KEYS.ORDER_KEYS, {});
  function rememberOrderKey(orderId, key) {
    const keys = orderKeys();
    keys[orderId] = key;
    // Keep the 20 most recent
    writeStorage(KEYS.ORDER_KEYS, Object.fromEntries(Object.entries(keys).slice(-20)));
  }
  const keyHeader = (id) => (orderKeys()[id] ? { 'X-Order-Key': orderKeys()[id] } : {});
  const cleanOrderId = (id) => String(id || '').trim().toUpperCase();

  global.FoodHubData = {
    KEYS,
    readStorage,
    writeStorage,
    onReady,
    ready,
    request,

    // ---- Data loaded from the API ----
    getCategories: () => cache.categories,
    getMenu: () => cache.menu,
    getCoupons: () => cache.coupons,
    getAllCoupons: () => cache.allCoupons,
    getSettings: () => cache.settings,
    getReviews: () => cache.reviews,
    getOrders: () => cache.orders,
    getUsers: () => cache.customers,
    getContactMessages: () => cache.messages,

    // ---- Kept in this browser ----
    getCart: () => readStorage(KEYS.CART, []),
    saveCart: (cart) => writeStorage(KEYS.CART, cart),
    getAppliedCoupon: () => readStorage(KEYS.APPLIED_COUPON, null),
    setAppliedCoupon: (code) => writeStorage(KEYS.APPLIED_COUPON, code),
    getFavourites: () => readStorage(KEYS.FAVOURITES, []),
    saveFavourites: (favs) => writeStorage(KEYS.FAVOURITES, favs),
    getRecent: () => readStorage(KEYS.RECENT, []),
    saveRecent: (ids) => writeStorage(KEYS.RECENT, ids),
    getCurrentUser: () => readStorage(KEYS.CURRENT_USER, null),

    // ---- Customer accounts ----
    async login(email, password) {
      return startSession(await request('POST', '/auth/login', { email, password }, { token: null }));
    },
    async register(details) {
      return startSession(await request('POST', '/auth/register', details, { token: null }));
    },
    logout() {
      writeStorage(KEYS.TOKEN, null);
      writeStorage(KEYS.CURRENT_USER, null);
    },
    async updateProfile(name, phone) {
      const user = await request('PATCH', '/auth/me', { name, phone }, { token: customerToken() });
      writeStorage(KEYS.CURRENT_USER, publicUser(user));
      return user;
    },
    async fetchMyOrders() {
      cache.orders = await request('GET', '/orders/mine', undefined, { token: customerToken() });
      return cache.orders;
    },

    // ---- Orders ----
    async placeOrder(order) {
      const placed = await request('POST', '/orders', order, { token: customerToken() });
      rememberOrderKey(placed.id, placed.accessKey);
      delete placed.accessKey;
      upsertOrder(placed);
      return placed;
    },
    async fetchOrder(orderId) {
      const id = cleanOrderId(orderId);
      const order = await request('GET', `/orders/${encodeURIComponent(id)}`, undefined, { headers: keyHeader(id) });
      upsertOrder(order);
      return order;
    },
    async cancelOrder(orderId) {
      const id = cleanOrderId(orderId);
      const order = await request('PATCH', `/orders/${encodeURIComponent(id)}/cancel`, undefined, { headers: keyHeader(id) });
      upsertOrder(order);
      return order;
    },
    /** Orders placed from this browser (newest first) */
    getKnownOrderIds: () => Object.keys(orderKeys()).reverse(),
    /** Ask the server to send live status changes for this order */
    trackOrder(orderId) {
      const id = cleanOrderId(orderId);
      const key = orderKeys()[id] || '';
      tracked.set(id, key);
      sendTrack(id, key);
    },

    // ---- Reviews & contact form ----
    async addReview(itemId, rating, text) {
      await request('POST', `/menu/${encodeURIComponent(itemId)}/reviews`, { rating, text }, { token: customerToken() });
      await Promise.all([loaders.reviews(), loaders.menu()]);
    },
    async sendContactMessage(message) {
      return request('POST', '/contact', message, { token: null });
    },

    // ---- Admin dashboard ----
    isAdminSignedIn: () => Boolean(adminToken()),
    getAdminUser: () => (adminSession() ? adminSession().user : null),
    async adminLogin(email, password) {
      const session = await request('POST', '/auth/login', { email, password }, { token: null });
      if (session.user.role !== 'admin') throw new Error('This account is not an admin account');
      writeStorage(KEYS.ADMIN_SESSION, { token: session.token, user: publicUser(session.user) });
      // Reconnect the live updates as the admin
      if (socket) socket.close();
      return session.user;
    },
    adminLogout() {
      writeStorage(KEYS.ADMIN_SESSION, null);
      if (socket) socket.close();
    },
    async loadAdminData() {
      const [orders, allCoupons, customers, messages] = await Promise.all([
        request('GET', '/orders'),
        request('GET', '/coupons/all'),
        request('GET', '/users/customers'),
        request('GET', '/contact')
      ]);
      Object.assign(cache, { orders, allCoupons, customers, messages });
    },
    async updateOrderStatus(orderId, status) {
      const order = await request('PATCH', `/orders/${encodeURIComponent(orderId)}/status`, { status });
      upsertOrder(order);
      return order;
    },
    async saveDish(id, dish) {
      const saved = id ? await request('PUT', `/menu/${encodeURIComponent(id)}`, dish) : await request('POST', '/menu', dish);
      await loaders.menu();
      return saved;
    },
    async setDishAvailability(id, available) {
      await request('PATCH', `/menu/${encodeURIComponent(id)}/availability`, { available });
      await loaders.menu();
    },
    async deleteDish(id) {
      await request('DELETE', `/menu/${encodeURIComponent(id)}`);
      await loaders.menu();
    },
    async createCategory(name, icon) {
      await request('POST', '/categories', { name, icon });
      await loaders.categories();
    },
    async deleteCategory(id) {
      await request('DELETE', `/categories/${encodeURIComponent(id)}`);
      await loaders.categories();
    },
    async createCoupon(coupon) {
      await request('POST', '/coupons', coupon);
      await loaders.coupons();
    },
    async setCouponActive(code, active) {
      await request('PATCH', `/coupons/${encodeURIComponent(code)}/active`, { active });
      await loaders.coupons();
    },
    async deleteCoupon(code) {
      await request('DELETE', `/coupons/${encodeURIComponent(code)}`);
      await loaders.coupons();
    },
    async saveSettings(settings) {
      cache.settings = await request('PUT', '/settings', settings);
      return cache.settings;
    }
  };
})(window);
