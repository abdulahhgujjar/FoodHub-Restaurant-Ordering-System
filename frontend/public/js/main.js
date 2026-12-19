/**
 * FoodHub – Shared UI Shell, Theme Toggle, Toast Notifications,
 * Confirm Dialog, Cart Drawer, Navbar & Footer Injection.
 */
(function (global) {
  'use strict';

  const FALLBACK_IMAGE = 'assets/images/food-fallback.svg';

  /** Escape untrusted user strings before inserting into innerHTML. */
  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Format currency in Pakistani Rupees (PKR). */
  function formatPKR(amount) {
    const num = Number(amount) || 0;
    return 'Rs. ' + Math.round(num).toLocaleString('en-PK');
  }

  /** Apply saved light/dark theme immediately. */
  function initTheme() {
    const saved = localStorage.getItem(FoodHubData.KEYS.THEME) || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcons(saved);
  }

  function updateThemeIcons(theme) {
    document.querySelectorAll('[data-theme-toggle] i').forEach((icon) => {
      icon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(FoodHubData.KEYS.THEME, next);
    updateThemeIcons(next);
    showToast(`Switched to ${next} mode`, 'info');
  }

  /** Toast Notification System */
  function ensureToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'success') {
    const container = ensureToastContainer();
    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-exclamation',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info'
    };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info}"></i>
      <span>${escapeHTML(message)}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = '0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  /** Custom Responsive Confirmation Dialog */
  function showConfirm({ title = 'Confirm Action', message = 'Are you sure?', confirmText = 'Confirm', cancelText = 'Cancel', danger = false } = {}) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('confirmModalBackdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'confirmModalBackdrop';
        backdrop.className = 'modal-backdrop';
        document.body.appendChild(backdrop);
      }

      backdrop.innerHTML = `
        <div class="modal-dialog modal-sm" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
          <h3 id="confirmModalTitle" style="font-size:1.2rem;margin-bottom:10px;">${escapeHTML(title)}</h3>
          <p style="color:var(--text-muted);font-size:0.94rem;margin-bottom:22px;">${escapeHTML(message)}</p>
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" id="confirmCancelBtn">${escapeHTML(cancelText)}</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="confirmOkBtn">${escapeHTML(confirmText)}</button>
          </div>
        </div>
      `;
      backdrop.classList.add('open');

      const cleanup = (result) => {
        backdrop.classList.remove('open');
        resolve(result);
      };

      document.getElementById('confirmCancelBtn').onclick = () => cleanup(false);
      document.getElementById('confirmOkBtn').onclick = () => cleanup(true);
      backdrop.onclick = (e) => {
        if (e.target === backdrop) cleanup(false);
      };
    });
  }

  /** Calculate cart totals including delivery fee and coupon discount */
  function calculateTotals() {
    const cart = FoodHubData.getCart();
    const settings = FoodHubData.getSettings();
    const coupons = FoodHubData.getCoupons();
    const appliedCode = FoodHubData.getAppliedCoupon();

    const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);

    let deliveryFee = 0;
    if (subtotal > 0) {
      deliveryFee = subtotal >= (settings.freeDeliveryAbove || 2500) ? 0 : (settings.deliveryFee ?? 150);
    }

    let discount = 0;
    let validCoupon = null;
    if (appliedCode && subtotal > 0) {
      const found = coupons.find((c) => c.code.toUpperCase() === String(appliedCode).toUpperCase() && c.active);
      if (found && subtotal >= (found.minOrder || 0)) {
        validCoupon = found;
        discount = found.type === 'percent'
          ? Math.round((subtotal * found.value) / 100)
          : Math.min(subtotal, found.value);
      }
    }

    const total = Math.max(0, subtotal - discount + deliveryFee);
    return { itemCount, subtotal, deliveryFee, discount, total, validCoupon };
  }

  /** Update cart badge count across all pages */
  function updateCartBadge() {
    const { itemCount } = calculateTotals();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = itemCount;
      el.style.display = itemCount > 0 ? 'grid' : 'none';
    });
  }

  /** Render Header & Mobile Drawer */
  function renderNavbar() {
    const header = document.getElementById('siteHeader');
    if (!header) return;

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const user = FoodHubData.getCurrentUser();
    const settings = FoodHubData.getSettings();

    const links = [
      { href: 'index.html', label: 'Home', icon: 'fa-house' },
      { href: 'menu.html', label: 'Menu', icon: 'fa-utensils' },
      { href: 'offers.html', label: 'Offers', icon: 'fa-tags' },
      { href: 'about.html', label: 'About Us', icon: 'fa-circle-info' },
      { href: 'contact.html', label: 'Contact Us', icon: 'fa-envelope' },
      { href: 'tracking.html', label: 'Track Order', icon: 'fa-location-dot' }
    ];

    const navLinksHTML = links
      .map((l) => `<a href="${l.href}" class="nav-link ${currentPage === l.href ? 'active' : ''}">${l.label}</a>`)
      .join('');

    const authButtonHTML = user
      ? `<a href="profile.html" class="btn btn-outline btn-sm auth-nav-btn" aria-label="Customer Profile">
           <i class="fa-solid fa-user-check"></i>
           <span class="auth-label">${escapeHTML(user.name.split(' ')[0])}</span>
         </a>`
      : `<a href="login.html" class="btn btn-outline btn-sm auth-nav-btn" aria-label="Login or Register">
           <i class="fa-regular fa-user"></i>
           <span class="auth-label">Login / Register</span>
         </a>`;

    header.className = 'site-header';
    header.innerHTML = `
      <a href="#mainContent" class="skip-link">Skip to main content</a>
      <div class="container nav-wrapper">
        <a href="index.html" class="brand-logo" aria-label="${escapeHTML(settings.restaurantName)} Home">
          <span class="brand-icon"><i class="fa-solid fa-burger"></i></span>
          <span class="brand-text">Food<span>Hub</span></span>
        </a>

        <nav class="nav-links" aria-label="Primary Navigation">
          ${navLinksHTML}
        </nav>

        <div class="nav-actions">
          <button type="button" class="icon-btn" data-theme-toggle aria-label="Toggle dark or light mode" title="Toggle Dark/Light Mode">
            <i class="fa-solid fa-moon"></i>
          </button>
          ${authButtonHTML}
          <button type="button" class="icon-btn" id="openCartDrawerBtn" aria-label="Open shopping cart" title="Shopping Cart">
            <i class="fa-solid fa-bag-shopping"></i>
            <span class="cart-badge" data-cart-count>0</span>
          </button>
          <button type="button" class="hamburger-btn" id="openMobileMenuBtn" aria-label="Open navigation menu" aria-expanded="false">
            <i class="fa-solid fa-bars"></i>
          </button>
        </div>
      </div>
    `;

    // Mobile drawer
    if (!document.getElementById('mobileNavDrawer')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'mobileNavBackdrop';
      backdrop.className = 'mobile-nav-backdrop';

      const drawer = document.createElement('aside');
      drawer.id = 'mobileNavDrawer';
      drawer.className = 'mobile-nav-drawer';
      drawer.setAttribute('aria-label', 'Mobile Navigation');
      drawer.innerHTML = `
        <div class="mobile-nav-header">
          <a href="index.html" class="brand-logo">
            <span class="brand-icon"><i class="fa-solid fa-burger"></i></span>
            <span class="brand-text">Food<span>Hub</span></span>
          </a>
          <button type="button" class="icon-btn" id="closeMobileMenuBtn" aria-label="Close navigation menu">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="mobile-nav-list">
          ${links.map((l) => `<a href="${l.href}" class="nav-link ${currentPage === l.href ? 'active' : ''}"><i class="fa-solid ${l.icon}"></i> ${l.label}</a>`).join('')}
          <a href="cart.html" class="nav-link ${currentPage === 'cart.html' ? 'active' : ''}"><i class="fa-solid fa-cart-shopping"></i> Full Cart Page</a>
          <a href="${user ? 'profile.html' : 'login.html'}" class="nav-link"><i class="fa-solid fa-user"></i> ${user ? 'My Profile' : 'Login / Register'}</a>
          <a href="admin.html" class="nav-link"><i class="fa-solid fa-shield-halved"></i> Admin Dashboard</a>
        </div>
      `;

      document.body.appendChild(backdrop);
      document.body.appendChild(drawer);

      const toggleDrawer = (open) => {
        drawer.classList.toggle('open', open);
        backdrop.classList.toggle('open', open);
        const btn = document.getElementById('openMobileMenuBtn');
        if (btn) btn.setAttribute('aria-expanded', String(open));
      };

      document.getElementById('openMobileMenuBtn').addEventListener('click', () => toggleDrawer(true));
      document.getElementById('closeMobileMenuBtn').addEventListener('click', () => toggleDrawer(false));
      backdrop.addEventListener('click', () => toggleDrawer(false));
    }

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', toggleTheme);
    });

    const cartBtn = document.getElementById('openCartDrawerBtn');
    if (cartBtn) {
      cartBtn.addEventListener('click', openCartDrawer);
    }

    updateThemeIcons(document.documentElement.getAttribute('data-theme') || 'light');
    updateCartBadge();
  }

  /** Render Sliding Cart Sidebar across all customer pages */
  function ensureCartDrawer() {
    if (document.getElementById('cartDrawer')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'cartBackdrop';
    backdrop.className = 'cart-backdrop';

    const drawer = document.createElement('aside');
    drawer.id = 'cartDrawer';
    drawer.className = 'cart-drawer';
    drawer.setAttribute('aria-label', 'Shopping Cart Drawer');
    drawer.innerHTML = `
      <div class="cart-drawer-header">
        <div style="display:flex;align-items:center;gap:10px;">
          <i class="fa-solid fa-bag-shopping" style="color:var(--primary);font-size:1.2rem;"></i>
          <h2 style="font-size:1.15rem;font-weight:700;">Your Cart</h2>
        </div>
        <button type="button" class="icon-btn" id="closeCartDrawerBtn" aria-label="Close shopping cart">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="cart-drawer-body" id="cartDrawerBody"></div>
      <div class="cart-drawer-footer" id="cartDrawerFooter"></div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    backdrop.addEventListener('click', closeCartDrawer);
    document.getElementById('closeCartDrawerBtn').addEventListener('click', closeCartDrawer);
  }

  function openCartDrawer() {
    ensureCartDrawer();
    renderCartDrawer();
    document.getElementById('cartBackdrop').classList.add('open');
    document.getElementById('cartDrawer').classList.add('open');
  }

  function closeCartDrawer() {
    const bd = document.getElementById('cartBackdrop');
    const dr = document.getElementById('cartDrawer');
    if (bd) bd.classList.remove('open');
    if (dr) dr.classList.remove('open');
  }

  function renderCartDrawer() {
    ensureCartDrawer();
    const body = document.getElementById('cartDrawerBody');
    const footer = document.getElementById('cartDrawerFooter');
    const cart = FoodHubData.getCart();
    const totals = calculateTotals();

    if (cart.length === 0) {
      body.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-basket-shopping"></i>
          <h3 style="margin-bottom:6px;color:var(--text-main);">Your cart is empty</h3>
          <p style="font-size:0.9rem;margin-bottom:18px;">Explore our fresh burgers, pizzas, BBQ & Pakistani specialties.</p>
          <a href="menu.html" class="btn btn-primary btn-sm">Browse Menu</a>
        </div>
      `;
      footer.innerHTML = '';
      updateCartBadge();
      return;
    }

    body.innerHTML = cart
      .map(
        (item, idx) => `
      <div class="cart-item-row">
        <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" onerror="this.src='${FALLBACK_IMAGE}'">
        <div>
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
            <strong style="font-size:0.92rem;line-height:1.3;">${escapeHTML(item.name)}</strong>
            <button type="button" onclick="FoodHubUI.removeCartItem(${idx})" aria-label="Remove ${escapeHTML(item.name)}" style="color:var(--danger);font-size:0.9rem;">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
          ${item.size ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHTML(item.size)}</div>` : ''}
          ${item.addons && item.addons.length ? `<div style="font-size:0.76rem;color:var(--text-muted);">+ ${item.addons.map((a) => escapeHTML(a.name)).join(', ')}</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
            <div class="qty-stepper">
              <button type="button" onclick="FoodHubUI.updateCartQty(${idx}, -1)" aria-label="Decrease quantity">-</button>
              <span>${item.qty}</span>
              <button type="button" onclick="FoodHubUI.updateCartQty(${idx}, 1)" aria-label="Increase quantity">+</button>
            </div>
            <strong style="font-size:0.94rem;color:var(--primary);">${formatPKR(item.unitPrice * item.qty)}</strong>
          </div>
        </div>
      </div>
    `
      )
      .join('');

    footer.innerHTML = `
      <div class="summary-row">
        <span>Subtotal</span>
        <strong>${formatPKR(totals.subtotal)}</strong>
      </div>
      <div class="summary-row">
        <span>Delivery Fee</span>
        <strong>${totals.deliveryFee === 0 ? '<span style="color:var(--success);">Free</span>' : formatPKR(totals.deliveryFee)}</strong>
      </div>
      ${
        totals.discount > 0
          ? `<div class="summary-row" style="color:var(--success);">
               <span>Discount (${escapeHTML(totals.validCoupon.code)})</span>
               <strong>-${formatPKR(totals.discount)}</strong>
             </div>`
          : ''
      }
      <div class="summary-row total">
        <span>Payable Total</span>
        <span style="color:var(--primary);">${formatPKR(totals.total)}</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
        <a href="cart.html" class="btn btn-outline btn-sm">View Full Cart</a>
        <a href="checkout.html" class="btn btn-primary btn-sm">Checkout <i class="fa-solid fa-arrow-right"></i></a>
      </div>
    `;
    updateCartBadge();
  }

  function addToCart(entry) {
    const cart = FoodHubData.getCart();
    const addonKey = (entry.addons || []).map((a) => a.id).sort().join(',');
    const existing = cart.find(
      (c) =>
        c.itemId === entry.itemId &&
        (c.size || '') === (entry.size || '') &&
        (c.addons || []).map((a) => a.id).sort().join(',') === addonKey &&
        (c.instructions || '') === (entry.instructions || '')
    );

    if (existing) {
      existing.qty += entry.qty || 1;
    } else {
      cart.push({
        itemId: entry.itemId,
        name: entry.name,
        image: entry.image,
        unitPrice: entry.unitPrice,
        qty: entry.qty || 1,
        size: entry.size || '',
        addons: entry.addons || [],
        instructions: entry.instructions || ''
      });
    }

    FoodHubData.saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
    if (typeof global.onFoodHubCartChanged === 'function') global.onFoodHubCartChanged();
    showToast(`Added "${entry.name}" to your cart`, 'success');
  }

  function updateCartQty(index, delta) {
    const cart = FoodHubData.getCart();
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
      cart.splice(index, 1);
    }
    FoodHubData.saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
    if (typeof global.onFoodHubCartChanged === 'function') global.onFoodHubCartChanged();
  }

  function removeCartItem(index) {
    const cart = FoodHubData.getCart();
    const removed = cart.splice(index, 1)[0];
    FoodHubData.saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
    if (typeof global.onFoodHubCartChanged === 'function') global.onFoodHubCartChanged();
    if (removed) showToast(`Removed "${removed.name}" from cart`, 'info');
  }

  /** Render Site Footer */
  function renderFooter() {
    const footer = document.getElementById('siteFooter');
    if (!footer) return;
    const s = FoodHubData.getSettings();

    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="index.html" class="brand-logo" style="color:#FFFFFF;margin-bottom:14px;">
              <span class="brand-icon"><i class="fa-solid fa-burger"></i></span>
              <span class="brand-text">Food<span>Hub</span></span>
            </a>
            <p style="color:var(--text-muted-on-dark);font-size:0.9rem;max-width:300px;">
              ${escapeHTML(s.tagline)} Fresh ingredients, authentic Pakistani & international flavours, delivered fast.
            </p>
            <div class="social-links">
              <a href="https://facebook.com" target="_blank" rel="noopener" class="social-link" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
              <a href="https://instagram.com" target="_blank" rel="noopener" class="social-link" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
              <a href="https://x.com" target="_blank" rel="noopener" class="social-link" aria-label="X / Twitter"><i class="fa-brands fa-x-twitter"></i></a>
              <a href="https://youtube.com" target="_blank" rel="noopener" class="social-link" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>
            </div>
          </div>

          <div>
            <h3 class="footer-title">Explore</h3>
            <ul class="footer-links">
              <li><a href="index.html">Home</a></li>
              <li><a href="menu.html">Full Menu</a></li>
              <li><a href="offers.html">Special Offers</a></li>
              <li><a href="about.html">About Us</a></li>
              <li><a href="contact.html">Contact Us</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Customer Care</h3>
            <ul class="footer-links">
              <li><a href="cart.html">Shopping Cart</a></li>
              <li><a href="checkout.html">Checkout</a></li>
              <li><a href="tracking.html">Track Your Order</a></li>
              <li><a href="profile.html">My Account</a></li>
              <li><a href="admin.html">Admin Portal (Demo)</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Visit & Hours</h3>
            <ul class="footer-links">
              <li><i class="fa-solid fa-location-dot" style="color:var(--primary);margin-right:6px;"></i> ${escapeHTML(s.address)}</li>
              <li><i class="fa-solid fa-phone" style="color:var(--primary);margin-right:6px;"></i> ${escapeHTML(s.phone)}</li>
              <li><i class="fa-solid fa-envelope" style="color:var(--primary);margin-right:6px;"></i> ${escapeHTML(s.email)}</li>
              <li><i class="fa-regular fa-clock" style="color:var(--primary);margin-right:6px;"></i> Daily: ${escapeHTML(s.openingHours.weekdays)}</li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} ${escapeHTML(s.restaurantName)} Restaurant Ordering System. Prototype Demo Platform.</span>
          <span>Use code <strong style="color:var(--primary);">FOOD10</strong> for 10% off!</span>
        </div>
      </div>
    `;
  }

  /** Back to top button */
  function initBackToTop() {
    if (document.getElementById('backToTopBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'backToTopBtn';
    btn.className = 'back-to-top';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Back to top');
    btn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    document.body.appendChild(btn);

    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 360);
      const header = document.getElementById('siteHeader');
      if (header) header.classList.toggle('scrolled', window.scrollY > 12);
    });
  }

  /** Sync across tabs when admin updates menu/orders in same browser */
  window.addEventListener('storage', (e) => {
    if (e.key === FoodHubData.KEYS.CART || e.key === FoodHubData.KEYS.APPLIED_COUPON) {
      updateCartBadge();
      if (document.getElementById('cartDrawer')?.classList.contains('open')) renderCartDrawer();
      if (typeof global.onFoodHubCartChanged === 'function') global.onFoodHubCartChanged();
    }
    if (e.key === FoodHubData.KEYS.MENU || e.key === FoodHubData.KEYS.CATEGORIES) {
      if (typeof global.onFoodHubMenuUpdated === 'function') global.onFoodHubMenuUpdated();
    }
    if (e.key === FoodHubData.KEYS.ORDERS) {
      if (typeof global.onFoodHubOrdersUpdated === 'function') global.onFoodHubOrdersUpdated();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCartDrawer();
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
    }
  });

  /** Re-draw the header, footer and cart after data arrives or changes on the server */
  function refreshShell() {
    renderNavbar();
    renderFooter();
    if (document.getElementById('cartDrawer')?.classList.contains('open')) renderCartDrawer();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    renderNavbar();
    renderFooter();
    initBackToTop();
  });
  FoodHubData.onReady(refreshShell);

  global.FoodHubUI = {
    FALLBACK_IMAGE,
    escapeHTML,
    formatPKR,
    showToast,
    showConfirm,
    calculateTotals,
    updateCartBadge,
    openCartDrawer,
    closeCartDrawer,
    renderCartDrawer,
    addToCart,
    updateCartQty,
    removeCartItem,
    renderNavbar,
    refreshShell,
    toggleTheme
  };
})(window);
