/**
 * FoodHub – Customer Authentication (Prototype Demo), Registration & Profile Page
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, renderNavbar } = global.FoodHubUI;

  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePassword);
        if (!target) return;
        const isPwd = target.type === 'password';
        target.type = isPwd ? 'text' : 'password';
        btn.innerHTML = isPwd ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
      });
    });
  }

  function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const demoBtn = document.getElementById('fillDemoCustomerBtn');
    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        document.getElementById('loginEmail').value = 'sara@foodhub.com';
        document.getElementById('loginPassword').value = 'Demo1234';
        showToast('Filled demo customer credentials', 'info');
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;

      if (!email || !password) {
        showToast('Please enter both email and password', 'error');
        return;
      }

      const users = FoodHubData.getUsers();
      const matched = users.find((u) => u.email.toLowerCase() === email);
      if (!matched || matched.passHash !== FoodHubData.demoHash(password)) {
        showToast('Invalid demo email or password', 'error');
        return;
      }

      FoodHubData.setCurrentUser({
        id: matched.id,
        name: matched.name,
        email: matched.email,
        phone: matched.phone
      });

      showToast(`Welcome back, ${matched.name}!`, 'success');
      setTimeout(() => {
        window.location.href = 'profile.html';
      }, 400);
    });
  }

  function initRegisterPage() {
    const form = document.getElementById('registerForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim().toLowerCase();
      const phone = document.getElementById('regPhone').value.trim();
      const password = document.getElementById('regPassword').value;
      const confirm = document.getElementById('regConfirmPassword').value;

      if (name.length < 2) return showToast('Enter your full name', 'error');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showToast('Enter a valid email address', 'error');
      if (!/^[0-9+\-\s]{7,16}$/.test(phone)) return showToast('Enter a valid phone number', 'error');
      if (password.length < 6) return showToast('Password must be at least 6 characters', 'error');
      if (password !== confirm) return showToast('Passwords do not match', 'error');

      const users = FoodHubData.getUsers();
      if (users.some((u) => u.email.toLowerCase() === email)) {
        return showToast('An account with this email already exists', 'error');
      }

      const newUser = {
        id: 'usr-' + Date.now(),
        name,
        email,
        phone,
        passHash: FoodHubData.demoHash(password),
        createdAt: new Date().toISOString()
      };
      users.push(newUser);
      FoodHubData.saveUsers(users);
      FoodHubData.setCurrentUser({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone
      });

      showToast('Demo account created! Redirecting to profile...', 'success');
      setTimeout(() => {
        window.location.href = 'profile.html';
      }, 450);
    });
  }

  function initProfilePage() {
    const root = document.getElementById('profilePageRoot');
    if (!root) return;

    const user = FoodHubData.getCurrentUser();
    if (!user) {
      root.innerHTML = `
        <div class="panel-card empty-state" style="max-width:520px;margin:0 auto;">
          <i class="fa-regular fa-user"></i>
          <h2 style="color:var(--text-main);margin-bottom:8px;">Sign In to View Your Profile</h2>
          <p style="margin-bottom:18px;">Access your order history, saved favourites, and quick checkout details.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="login.html" class="btn btn-primary">Login</a>
            <a href="register.html" class="btn btn-outline">Register</a>
          </div>
        </div>
      `;
      return;
    }

    function renderProfile() {
      const current = FoodHubData.getCurrentUser();
      const orders = FoodHubData.getOrders().filter(
        (o) => o.userId === current.id || o.email.toLowerCase() === current.email.toLowerCase()
      );
      const favIds = FoodHubData.getFavourites();
      const menu = FoodHubData.getMenu();
      const favItems = menu.filter((m) => favIds.includes(m.id));

      root.innerHTML = `
        <div class="two-col-layout">
          <div style="display:flex;flex-direction:column;gap:24px;">
            <div class="panel-card">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
                <div style="display:flex;align-items:center;gap:14px;">
                  <div class="author-avatar" style="width:56px;height:56px;font-size:1.3rem;">${escapeHTML(current.name.charAt(0).toUpperCase())}</div>
                  <div>
                    <h2 style="font-size:1.3rem;font-weight:700;">${escapeHTML(current.name)}</h2>
                    <span style="font-size:0.86rem;color:var(--text-muted);">${escapeHTML(current.email)} &bull; ${escapeHTML(current.phone || '')}</span>
                  </div>
                </div>
                <button type="button" class="btn btn-outline btn-sm" id="logoutBtn"><i class="fa-solid fa-right-from-bracket"></i> Logout</button>
              </div>

              <form id="profileUpdateForm" class="form-grid">
                <div class="form-group">
                  <label class="form-label" for="profName">Full Name</label>
                  <input type="text" id="profName" class="form-control" value="${escapeHTML(current.name)}" required>
                </div>
                <div class="form-group">
                  <label class="form-label" for="profPhone">Phone Number</label>
                  <input type="text" id="profPhone" class="form-control" value="${escapeHTML(current.phone || '')}" required>
                </div>
                <div class="form-group full">
                  <button type="submit" class="btn btn-primary btn-sm" style="width:fit-content;">Save Profile Changes</button>
                </div>
              </form>
            </div>

            <div class="panel-card">
              <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:16px;">Your Order History (${orders.length})</h3>
              ${
                orders.length
                  ? `<div style="display:flex;flex-direction:column;gap:12px;">
                       ${orders
                         .map(
                           (o) => `
                         <div style="padding:14px;border:1px solid var(--border-color);border-radius:var(--radius-md);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                           <div>
                             <strong>${escapeHTML(o.id)}</strong>
                             <span class="badge badge-primary" style="margin-left:6px;">${escapeHTML(o.status)}</span>
                             <div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">
                               ${new Date(o.createdAt).toLocaleDateString()} &bull; ${o.items.length} item(s) &bull; ${escapeHTML(o.orderType)}
                             </div>
                           </div>
                           <div style="display:flex;align-items:center;gap:12px;">
                             <strong style="color:var(--primary);">${formatPKR(o.total)}</strong>
                             <a href="tracking.html?orderId=${encodeURIComponent(o.id)}" class="btn btn-outline btn-sm">Track</a>
                           </div>
                         </div>`
                         )
                         .join('')}
                     </div>`
                  : '<p style="color:var(--text-muted);">No orders placed with this demo account yet.</p>'
              }
            </div>
          </div>

          <aside class="panel-card">
            <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:16px;">Saved Favourites (${favItems.length})</h3>
            ${
              favItems.length
                ? `<div style="display:flex;flex-direction:column;gap:12px;">
                     ${favItems
                       .map(
                         (item) => `
                       <div style="display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--border-color);border-radius:var(--radius-md);">
                         <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" style="width:56px;height:56px;border-radius:10px;object-fit:cover;" onerror="this.src='${FoodHubUI.FALLBACK_IMAGE}'">
                         <div style="flex:1;min-width:0;">
                           <strong style="font-size:0.9rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(item.name)}</strong>
                           <span style="font-size:0.84rem;color:var(--primary);font-weight:600;">${formatPKR(item.price)}</span>
                         </div>
                         <button type="button" class="btn btn-primary btn-sm" onclick="FoodHubMenu.quickAdd('${escapeHTML(item.id)}')" aria-label="Add ${escapeHTML(item.name)} to cart">
                           <i class="fa-solid fa-plus"></i>
                         </button>
                       </div>`
                       )
                       .join('')}
                   </div>`
                : '<p style="color:var(--text-muted);">Tap the heart icon on any dish to save it here.</p>'
            }
          </aside>
        </div>
      `;

      document.getElementById('logoutBtn').onclick = () => {
        FoodHubData.setCurrentUser(null);
        renderNavbar();
        showToast('Logged out of demo session', 'info');
        window.location.href = 'login.html';
      };

      document.getElementById('profileUpdateForm').onsubmit = (e) => {
        e.preventDefault();
        const newName = document.getElementById('profName').value.trim();
        const newPhone = document.getElementById('profPhone').value.trim();
        if (!newName || !newPhone) return;

        const updated = { ...current, name: newName, phone: newPhone };
        FoodHubData.setCurrentUser(updated);
        const users = FoodHubData.getUsers().map((u) =>
          u.id === current.id ? { ...u, name: newName, phone: newPhone } : u
        );
        FoodHubData.saveUsers(users);
        renderNavbar();
        showToast('Profile updated!', 'success');
        renderProfile();
      };
    }

    global.onFoodHubFavsChanged = renderProfile;
    renderProfile();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPasswordToggles();
    initLoginPage();
    initRegisterPage();
    initProfilePage();
  });
})(window);
