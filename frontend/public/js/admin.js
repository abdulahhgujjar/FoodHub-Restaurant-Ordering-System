/**
 * FoodHub – Admin Dashboard Controller
 * Admin Login (via the API), KPI Overview, Canvas Sales Charts, Order Management,
 * Menu & Category CRUD, Coupons, Customers & Restaurant Settings.
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, showConfirm, FALLBACK_IMAGE } = global.FoodHubUI;

  const DEMO_ADMIN_EMAIL = 'admin@foodhub.com';
  const DEMO_ADMIN_PASS = 'Admin123';
  const ORDER_STATUSES = [
    'Order Placed',
    'Order Confirmed',
    'Preparing Your Food',
    'Out for Delivery',
    'Delivered',
    'Cancelled'
  ];

  let activeTab = 'overview';
  // Kept between re-draws, so live updates do not clear what the admin typed
  const orderFilters = { q: '', status: 'All' };

  function isAdminSignedIn() {
    return FoodHubData.isAdminSignedIn();
  }

  async function showAdminShell(signedIn) {
    if (signedIn) {
      // Orders, all coupons, customers and messages are only sent to admins
      try {
        await FoodHubData.loadAdminData();
      } catch (err) {
        showToast(err.status === 401 ? 'Your admin login has expired. Please sign in again.' : err.message, 'error');
        if (err.status === 401 || err.status === 403) {
          FoodHubData.adminLogout();
          signedIn = false;
        }
      }
    }
    document.getElementById('adminLoginView').style.display = signedIn ? 'none' : 'grid';
    document.getElementById('adminShellView').style.display = signedIn ? 'grid' : 'none';
    if (signedIn) renderActiveTab();
  }

  /** Runs an API call; on failure shows the server's message. Returns true if it worked. */
  async function run(action, successMessage, type = 'success') {
    try {
      await action();
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
    if (successMessage) showToast(successMessage, type);
    renderActiveTab();
    return true;
  }

  function statusBadgeClass(status) {
    if (status === 'Delivered') return 'badge-success';
    if (status === 'Cancelled') return 'badge-danger';
    if (status === 'Preparing Your Food' || status === 'Out for Delivery') return 'badge-warning';
    return 'badge-primary';
  }

  /** Draw Daily Sales Bar Chart on HTML5 Canvas */
  function drawDailySalesChart(canvasId, orders) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth || 500;
    const height = 250;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(dpr, dpr);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const revenue = orders
        .filter((o) => o.status !== 'Cancelled' && (o.createdAt || '').slice(0, 10) === key)
        .reduce((s, o) => s + (o.total || 0), 0);
      days.push({ label, revenue });
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#D5CEC8' : '#4E4742';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';

    ctx.clearRect(0, 0, width, height);
    const pad = { top: 24, right: 16, bottom: 34, left: 54 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;
    const maxVal = Math.max(3000, ...days.map((d) => d.revenue));

    ctx.font = '11px Poppins, sans-serif';
    ctx.fillStyle = textColor;
    ctx.strokeStyle = gridColor;

    // Horizontal grid lines
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (chartH / 4) * i;
      const val = Math.round(maxVal - (maxVal / 4) * i);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      ctx.fillText(val >= 1000 ? Math.round(val / 1000) + 'k' : String(val), 6, y + 4);
    }

    const barSlot = chartW / days.length;
    const barW = Math.min(36, barSlot * 0.56);

    days.forEach((d, idx) => {
      const barH = Math.max(4, (d.revenue / maxVal) * chartH);
      const x = pad.left + idx * barSlot + (barSlot - barW) / 2;
      const y = pad.top + chartH - barH;

      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, '#FF6B35');
      grad.addColorStop(1, '#FF9E64');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]) : ctx.rect(x, y, barW, barH);
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.fillText(d.label, x + barW / 2, height - 10);
      if (d.revenue > 0) {
        ctx.fillText(Math.round(d.revenue / 100) / 10 + 'k', x + barW / 2, y - 6);
      }
    });
  }

  /** Draw Category Revenue Donut/Bar Chart */
  function drawCategoryChart(canvasId, orders, menu) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth || 360;
    const height = 250;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(dpr, dpr);

    const catTotals = {};
    orders
      .filter((o) => o.status !== 'Cancelled')
      .forEach((o) => {
        (o.items || []).forEach((it) => {
          const found = menu.find((m) => m.id === it.itemId || m.name === it.name);
          const cat = found ? found.category : 'Other';
          catTotals[cat] = (catTotals[cat] || 0) + (it.price || 0) * (it.qty || 1);
        });
      });

    const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxVal = Math.max(1000, ...entries.map((e) => e[1]));
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#F7F3EE' : '#1A1A1A';

    ctx.clearRect(0, 0, width, height);
    ctx.font = '12px Poppins, sans-serif';

    if (!entries.length) {
      ctx.fillStyle = textColor;
      ctx.fillText('No sales data yet', 20, 40);
      return;
    }

    const rowH = 42;
    entries.forEach(([cat, val], i) => {
      const y = 18 + i * rowH;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'left';
      ctx.fillText(`${cat} (${formatPKR(val)})`, 8, y);

      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(8, y + 7, width - 24, 12);

      const barW = Math.max(10, ((width - 24) * val) / maxVal);
      ctx.fillStyle = '#FF6B35';
      ctx.fillRect(8, y + 7, barW, 12);
    });
  }

  /** Render Dashboard Overview Tab */
  function renderOverview(root) {
    const orders = FoodHubData.getOrders();
    const menu = FoodHubData.getMenu();
    const users = FoodHubData.getUsers();

    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length;
    const completedOrders = orders.filter((o) => o.status === 'Delivered').length;
    const cancelledOrders = orders.filter((o) => o.status === 'Cancelled').length;
    const totalRevenue = orders
      .filter((o) => o.status === 'Delivered')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    // Popularity tally from orders + menu popularity
    const itemCounts = {};
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        itemCounts[it.name] = (itemCounts[it.name] || 0) + (it.qty || 1);
      });
    });
    const popularItems = [...menu]
      .sort((a, b) => (itemCounts[b.name] || 0) * 10 + (b.popularity || 0) - ((itemCounts[a.name] || 0) * 10 + (a.popularity || 0)))
      .slice(0, 5);

    root.innerHTML = `
      <div class="admin-kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">Total Orders</div><div class="kpi-value">${totalOrders}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-bag-shopping"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Pending Orders</div><div class="kpi-value" style="color:var(--warning);">${pendingOrders}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-clock"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Completed Orders</div><div class="kpi-value" style="color:var(--success);">${completedOrders}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-circle-check"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Cancelled Orders</div><div class="kpi-value" style="color:var(--danger);">${cancelledOrders}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-ban"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Completed Revenue</div><div class="kpi-value" style="color:var(--primary);">${formatPKR(totalRevenue)}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-coins"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Registered Customers</div><div class="kpi-value">${users.length}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-users"></i></div>
        </div>
      </div>

      <div class="admin-charts-grid">
        <div class="panel-card">
          <h3 style="font-size:1.05rem;font-weight:700;margin-bottom:10px;">Daily Sales (Last 7 Days)</h3>
          <div class="chart-canvas-wrap"><canvas id="dailySalesCanvas"></canvas></div>
        </div>
        <div class="panel-card">
          <h3 style="font-size:1.05rem;font-weight:700;margin-bottom:12px;">Most Popular Food Items</h3>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${popularItems
              .map(
                (item) => `
              <div style="display:flex;align-items:center;gap:12px;">
                <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" class="admin-thumb" onerror="this.src='${FALLBACK_IMAGE}'">
                <div style="flex:1;min-width:0;">
                  <strong style="font-size:0.88rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(item.name)}</strong>
                  <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHTML(item.category)} &bull; ${formatPKR(item.price)}</span>
                </div>
                <span class="badge badge-primary">${itemCounts[item.name] || 0} sold</span>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="font-size:1.08rem;font-weight:700;">Recent Orders</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="FoodHubAdmin.switchTab('orders')">View All Orders</button>
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr><th>Order ID</th><th>Customer</th><th>Type</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${orders
                .slice(0, 6)
                .map(
                  (o) => `
                <tr>
                  <td><strong>${escapeHTML(o.id)}</strong></td>
                  <td>${escapeHTML(o.customerName)}<br><small style="color:var(--text-muted);">${escapeHTML(o.phone)}</small></td>
                  <td>${escapeHTML(o.orderType)}</td>
                  <td><strong>${formatPKR(o.total)}</strong></td>
                  <td><span class="badge ${statusBadgeClass(o.status)}">${escapeHTML(o.status)}</span></td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    drawDailySalesChart('dailySalesCanvas', orders);
  }

  /** Render Manage Orders Tab */
  function renderOrdersTab(root) {
    root.innerHTML = `
      <div class="panel-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div class="search-input-wrap" style="flex:1;min-width:220px;">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="search" id="adminOrderSearch" placeholder="Search by Order ID, customer name or phone...">
          </div>
          <select id="adminOrderStatusFilter" class="select-control">
            <option value="All">All Statuses</option>
            ${ORDER_STATUSES.map((s) => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('')}
          </select>
        </div>
        <div class="admin-table-wrap" id="adminOrdersTableWrap"></div>
      </div>
    `;

    const searchEl = document.getElementById('adminOrderSearch');
    const filterEl = document.getElementById('adminOrderStatusFilter');
    searchEl.value = orderFilters.q;
    filterEl.value = orderFilters.status;

    function drawTable() {
      orderFilters.q = searchEl.value;
      orderFilters.status = filterEl.value;
      const q = searchEl.value.trim().toLowerCase();
      const st = filterEl.value;
      const orders = FoodHubData.getOrders().filter((o) => {
        const matchSt = st === 'All' || o.status === st;
        const matchQ =
          !q ||
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q);
        return matchSt && matchQ;
      });

      document.getElementById('adminOrdersTableWrap').innerHTML = orders.length
        ? `
        <table class="admin-table">
          <thead>
            <tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Type / Payment</th><th>Total</th><th>Update Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${orders
              .map(
                (o) => `
              <tr>
                <td><strong>${escapeHTML(o.id)}</strong><br><small style="color:var(--text-muted);">${new Date(o.createdAt).toLocaleDateString()}</small></td>
                <td>${escapeHTML(o.customerName)}<br><small style="color:var(--text-muted);">${escapeHTML(o.phone)}</small></td>
                <td>${(o.items || []).map((i) => `${i.qty}x ${escapeHTML(i.name)}`).join('<br>')}</td>
                <td>${escapeHTML(o.orderType)}${o.tableNumber ? ` (${escapeHTML(o.tableNumber)})` : ''}<br><small style="color:var(--text-muted);">${escapeHTML(o.paymentMethod)}</small></td>
                <td><strong>${formatPKR(o.total)}</strong></td>
                <td>
                  <select class="select-control" style="padding:6px 10px;font-size:0.82rem;" onchange="FoodHubAdmin.updateOrderStatus('${escapeHTML(o.id)}', this.value)">
                    ${ORDER_STATUSES.map((s) => `<option value="${escapeHTML(s)}" ${o.status === s ? 'selected' : ''}>${escapeHTML(s)}</option>`).join('')}
                  </select>
                </td>
                <td>
                  ${
                    o.status !== 'Cancelled' && o.status !== 'Delivered'
                      ? `<button type="button" class="btn btn-danger btn-sm" onclick="FoodHubAdmin.cancelOrder('${escapeHTML(o.id)}')">Cancel</button>`
                      : `<span class="badge ${statusBadgeClass(o.status)}">${escapeHTML(o.status)}</span>`
                  }
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
        : '<p style="color:var(--text-muted);padding:16px 0;">No orders match your filter.</p>';
    }

    searchEl.addEventListener('input', drawTable);
    filterEl.addEventListener('change', drawTable);
    drawTable();
  }

  /** Render Manage Menu Tab */
  function renderMenuTab(root) {
    root.innerHTML = `
      <div class="panel-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div class="search-input-wrap" style="flex:1;min-width:220px;">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="search" id="adminMenuSearch" placeholder="Search food items by name or category...">
          </div>
          <button type="button" class="btn btn-primary" id="adminAddItemBtn"><i class="fa-solid fa-plus"></i> Add Food Item</button>
        </div>
        <div class="admin-table-wrap" id="adminMenuTableWrap"></div>
      </div>
    `;

    const searchEl = document.getElementById('adminMenuSearch');

    function drawMenuTable() {
      const q = searchEl.value.trim().toLowerCase();
      const menu = FoodHubData.getMenu().filter(
        (m) => !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
      );

      document.getElementById('adminMenuTableWrap').innerHTML = `
        <table class="admin-table">
          <thead>
            <tr><th>Dish</th><th>Category</th><th>Price (PKR)</th><th>Availability</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${menu
              .map(
                (item) => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" class="admin-thumb" onerror="this.src='${FALLBACK_IMAGE}'">
                    <div>
                      <strong>${escapeHTML(item.name)}</strong>
                      <div style="font-size:0.78rem;color:var(--text-muted);">${item.isVeg ? 'Vegetarian' : 'Standard'} &bull; ★ ${Number(item.rating || 4.5).toFixed(1)}</div>
                    </div>
                  </div>
                </td>
                <td>${escapeHTML(item.category)}</td>
                <td><strong>${formatPKR(item.price)}</strong></td>
                <td>
                  <button type="button" class="badge ${item.available !== false ? 'badge-success' : 'badge-danger'}" onclick="FoodHubAdmin.toggleItemAvailability('${escapeHTML(item.id)}')" title="Click to toggle availability">
                    ${item.available !== false ? 'Available' : 'Unavailable'}
                  </button>
                </td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-outline btn-sm" onclick="FoodHubAdmin.openItemModal('${escapeHTML(item.id)}')"><i class="fa-solid fa-pen"></i> Edit</button>
                    <button type="button" class="btn btn-danger btn-sm" onclick="FoodHubAdmin.deleteMenuItem('${escapeHTML(item.id)}')"><i class="fa-solid fa-trash"></i></button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    document.getElementById('adminAddItemBtn').onclick = () => openItemModal(null);
    searchEl.addEventListener('input', drawMenuTable);
    drawMenuTable();
  }

  /** Render Manage Categories Tab */
  function renderCategoriesTab(root) {
    const categories = FoodHubData.getCategories();
    const menu = FoodHubData.getMenu();

    root.innerHTML = `
      <div class="two-col-layout">
        <div class="panel-card">
          <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">All Categories (${categories.length})</h3>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Icon</th><th>Category Name</th><th>Dishes</th><th>Action</th></tr></thead>
              <tbody>
                ${categories
                  .map((c) => {
                    const count = menu.filter((m) => m.category === c.name).length;
                    return `
                    <tr>
                      <td><i class="fa-solid ${escapeHTML(c.icon || 'fa-utensils')}" style="color:var(--primary);font-size:1.1rem;"></i></td>
                      <td><strong>${escapeHTML(c.name)}</strong></td>
                      <td>${count}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" onclick="FoodHubAdmin.deleteCategory('${escapeHTML(c.id)}')"><i class="fa-solid fa-trash"></i> Remove</button></td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel-card">
          <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">Add New Category</h3>
          <form id="adminAddCatForm" style="display:flex;flex-direction:column;gap:12px;">
            <div class="form-group">
              <label class="form-label" for="newCatName">Category Name</label>
              <input type="text" id="newCatName" class="form-control" placeholder="e.g. Seafood" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="newCatIcon">Icon</label>
              <select id="newCatIcon" class="form-control">
                <option value="fa-utensils">Utensils</option>
                <option value="fa-fish">Seafood / Fish</option>
                <option value="fa-bowl-food">Bowl / Rice</option>
                <option value="fa-bread-slice">Bakery / Naan</option>
                <option value="fa-mug-saucer">Tea / Coffee</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Add Category</button>
          </form>
        </div>
      </div>
    `;

    document.getElementById('adminAddCatForm').onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('newCatName').value.trim();
      const icon = document.getElementById('newCatIcon').value;
      if (!name) return;
      const cats = FoodHubData.getCategories();
      if (cats.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        return showToast('Category already exists', 'warning');
      }
      run(() => FoodHubData.createCategory(name, icon), `Category "${name}" added`);
    };
  }

  /** Render Customers & Contact Messages Tab */
  function renderCustomersTab(root) {
    // Each customer comes from the server with their order count and total spent
    const users = FoodHubData.getUsers();
    const messages = FoodHubData.getContactMessages();

    root.innerHTML = `
      <div class="panel-card">
        <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">Registered Customers (${users.length})</h3>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Orders</th><th>Total Spent</th></tr></thead>
            <tbody>
              ${users
                .map(
                  (u) => `
                  <tr>
                    <td><strong>${escapeHTML(u.name)}</strong></td>
                    <td>${escapeHTML(u.email)}</td>
                    <td>${escapeHTML(u.phone || '—')}</td>
                    <td>${Number(u.orders) || 0}</td>
                    <td><strong>${formatPKR(u.spent)}</strong></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">Contact Form Submissions (${messages.length})</h3>
        ${
          messages.length
            ? `<div style="display:flex;flex-direction:column;gap:10px;">
                 ${messages
                   .map(
                     (m) => `
                   <div style="padding:14px;border:1px solid var(--border-color);border-radius:var(--radius-md);background:var(--bg-page);">
                     <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                       <strong>${escapeHTML(m.subject)}</strong>
                       <small style="color:var(--text-muted);">${new Date(m.createdAt).toLocaleString()}</small>
                     </div>
                     <div style="font-size:0.84rem;color:var(--primary);margin:4px 0;">${escapeHTML(m.name)} (${escapeHTML(m.email)} &bull; ${escapeHTML(m.phone)})</div>
                     <p style="font-size:0.88rem;color:var(--text-muted);">${escapeHTML(m.message)}</p>
                   </div>`
                   )
                   .join('')}
               </div>`
            : '<p style="color:var(--text-muted);">No contact messages yet.</p>'
        }
      </div>
    `;
  }

  /** Render Sales Reports Tab */
  function renderReportsTab(root) {
    const orders = FoodHubData.getOrders();
    const menu = FoodHubData.getMenu();
    const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
    const delivered = orders.filter((o) => o.status === 'Delivered');
    const gross = nonCancelled.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrder = nonCancelled.length ? Math.round(gross / nonCancelled.length) : 0;

    root.innerHTML = `
      <div class="admin-kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">Gross Order Volume</div><div class="kpi-value">${formatPKR(gross)}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Completed Revenue</div><div class="kpi-value" style="color:var(--success);">${formatPKR(delivered.reduce((s, o) => s + o.total, 0))}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-check-double"></i></div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Average Order Value</div><div class="kpi-value">${formatPKR(avgOrder)}</div></div>
          <div class="kpi-icon"><i class="fa-solid fa-scale-balanced"></i></div>
        </div>
      </div>

      <div class="admin-charts-grid">
        <div class="panel-card">
          <h3 style="font-size:1.05rem;font-weight:700;margin-bottom:10px;">7-Day Revenue Trend</h3>
          <div class="chart-canvas-wrap"><canvas id="reportDailyCanvas"></canvas></div>
        </div>
        <div class="panel-card">
          <h3 style="font-size:1.05rem;font-weight:700;margin-bottom:10px;">Top Categories by Sales</h3>
          <div class="chart-canvas-wrap"><canvas id="reportCatCanvas"></canvas></div>
        </div>
      </div>

      <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h3 style="font-size:1.05rem;font-weight:700;">Export Orders Summary</h3>
          <p style="font-size:0.86rem;color:var(--text-muted);">Download all order records as a CSV spreadsheet.</p>
        </div>
        <button type="button" class="btn btn-primary" id="exportCsvBtn"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
      </div>
    `;

    drawDailySalesChart('reportDailyCanvas', orders);
    drawCategoryChart('reportCatCanvas', orders, menu);

    document.getElementById('exportCsvBtn').onclick = () => {
      const headers = ['OrderID', 'Customer', 'Phone', 'Type', 'Payment', 'Status', 'TotalPKR', 'Date'];
      const rows = orders.map((o) =>
        [o.id, o.customerName, o.phone, o.orderType, o.paymentMethod, o.status, o.total, o.createdAt]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      );
      const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'foodhub-sales-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    };
  }

  /** Render Discount Coupons Tab */
  function renderCouponsTab(root) {
    // Admins also see disabled coupons
    const coupons = FoodHubData.getAllCoupons();
    root.innerHTML = `
      <div class="two-col-layout">
        <div class="panel-card">
          <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">Active &amp; Saved Coupons</h3>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${coupons
                  .map(
                    (c) => `
                  <tr>
                    <td><strong>${escapeHTML(c.code)}</strong><br><small style="color:var(--text-muted);">${escapeHTML(c.label || '')}</small></td>
                    <td>${c.type === 'percent' ? Number(c.value) + '%' : formatPKR(c.value)}</td>
                    <td>${formatPKR(c.minOrder || 0)}</td>
                    <td>
                      <button type="button" class="badge ${c.active ? 'badge-success' : 'badge-danger'}" onclick="FoodHubAdmin.toggleCoupon('${escapeHTML(c.code)}')">
                        ${c.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td><button type="button" class="btn btn-danger btn-sm" onclick="FoodHubAdmin.deleteCoupon('${escapeHTML(c.code)}')"><i class="fa-solid fa-trash"></i></button></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel-card">
          <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:14px;">Create Coupon</h3>
          <form id="adminCouponForm" style="display:flex;flex-direction:column;gap:12px;">
            <div class="form-group">
              <label class="form-label" for="cpCode">Coupon Code *</label>
              <input type="text" id="cpCode" class="form-control" placeholder="e.g. SAVE25" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="cpType">Discount Type</label>
              <select id="cpType" class="form-control">
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (PKR)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="cpValue">Discount Value *</label>
              <input type="number" id="cpValue" class="form-control" min="1" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="cpMin">Minimum Order (PKR)</label>
              <input type="number" id="cpMin" class="form-control" value="500" min="0">
            </div>
            <div class="form-group">
              <label class="form-label" for="cpLabel">Description Label</label>
              <input type="text" id="cpLabel" class="form-control" placeholder="e.g. 25% Flash Offer">
            </div>
            <button type="submit" class="btn btn-primary">Create Coupon</button>
          </form>
        </div>
      </div>
    `;

    document.getElementById('adminCouponForm').onsubmit = (e) => {
      e.preventDefault();
      const code = document.getElementById('cpCode').value.trim().toUpperCase();
      const type = document.getElementById('cpType').value;
      const value = Number(document.getElementById('cpValue').value);
      const minOrder = Number(document.getElementById('cpMin').value) || 0;
      const label = document.getElementById('cpLabel').value.trim() || `${code} Discount`;

      if (!code || value <= 0) return showToast('Enter valid coupon details', 'error');
      const list = FoodHubData.getAllCoupons();
      if (list.some((c) => c.code.toUpperCase() === code)) {
        return showToast('Coupon code already exists', 'warning');
      }
      run(() => FoodHubData.createCoupon({ code, type, value, minOrder, label, active: true }), `Coupon ${code} created!`);
    };
  }

  /** Render Restaurant Settings Tab */
  function renderSettingsTab(root) {
    const s = FoodHubData.getSettings();
    root.innerHTML = `
      <div class="panel-card" style="max-width:760px;">
        <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:16px;">Restaurant Information &amp; Delivery Settings</h3>
        <form id="adminSettingsForm" class="form-grid">
          <div class="form-group">
            <label class="form-label" for="setRestName">Restaurant Name</label>
            <input type="text" id="setRestName" class="form-control" value="${escapeHTML(s.restaurantName)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="setPhone">Contact Phone</label>
            <input type="text" id="setPhone" class="form-control" value="${escapeHTML(s.phone)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="setWhatsapp">WhatsApp Demo Number (digits)</label>
            <input type="text" id="setWhatsapp" class="form-control" value="${escapeHTML(s.whatsappNumber || '923001234567')}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="setEmail">Contact Email</label>
            <input type="email" id="setEmail" class="form-control" value="${escapeHTML(s.email)}" required>
          </div>
          <div class="form-group full">
            <label class="form-label" for="setAddress">Restaurant Address</label>
            <input type="text" id="setAddress" class="form-control" value="${escapeHTML(s.address)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="setDeliveryFee">Delivery Fee (PKR)</label>
            <input type="number" id="setDeliveryFee" class="form-control" value="${Number(s.deliveryFee)}" min="0" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="setFreeAbove">Free Delivery Threshold (PKR)</label>
            <input type="number" id="setFreeAbove" class="form-control" value="${Number(s.freeDeliveryAbove)}" min="0" required>
          </div>
          <div class="form-group full">
            <label class="form-label" for="setHoursWeekdays">Weekday Opening Hours</label>
            <input type="text" id="setHoursWeekdays" class="form-control" value="${escapeHTML(s.openingHours.weekdays)}" required>
          </div>
          <div class="form-group full">
            <button type="submit" class="btn btn-primary">Save Settings</button>
          </div>
        </form>
      </div>
    `;

    document.getElementById('adminSettingsForm').onsubmit = (e) => {
      e.preventDefault();
      const updated = {
        ...s,
        restaurantName: document.getElementById('setRestName').value.trim(),
        phone: document.getElementById('setPhone').value.trim(),
        whatsappNumber: document.getElementById('setWhatsapp').value.trim(),
        email: document.getElementById('setEmail').value.trim(),
        address: document.getElementById('setAddress').value.trim(),
        deliveryFee: Number(document.getElementById('setDeliveryFee').value) || 0,
        freeDeliveryAbove: Number(document.getElementById('setFreeAbove').value) || 0,
        openingHours: {
          ...s.openingHours,
          weekdays: document.getElementById('setHoursWeekdays').value.trim()
        }
      };
      run(() => FoodHubData.saveSettings(updated), 'Restaurant settings saved & synced to storefront!');
    };
  }

  function renderActiveTab() {
    const root = document.getElementById('adminTabContent');
    const titleEl = document.getElementById('adminTopbarTitle');
    if (!root) return;

    const titles = {
      overview: 'Dashboard Overview',
      orders: 'Manage Orders',
      menu: 'Manage Menu Items',
      categories: 'Manage Categories',
      customers: 'Customers & Contact Inbox',
      reports: 'Sales Reports & Analytics',
      coupons: 'Discount Coupons',
      settings: 'Restaurant Settings'
    };
    if (titleEl) titleEl.textContent = titles[activeTab] || 'Dashboard';

    document.querySelectorAll('[data-admin-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.adminTab === activeTab);
    });

    if (activeTab === 'overview') renderOverview(root);
    else if (activeTab === 'orders') renderOrdersTab(root);
    else if (activeTab === 'menu') renderMenuTab(root);
    else if (activeTab === 'categories') renderCategoriesTab(root);
    else if (activeTab === 'customers') renderCustomersTab(root);
    else if (activeTab === 'reports') renderReportsTab(root);
    else if (activeTab === 'coupons') renderCouponsTab(root);
    else if (activeTab === 'settings') renderSettingsTab(root);
  }

  function switchTab(tab) {
    activeTab = tab;
    document.getElementById('adminSidebar')?.classList.remove('open');
    renderActiveTab();
  }

  function openItemModal(itemId) {
    const backdrop = document.getElementById('adminItemModalBackdrop');
    const catSelect = document.getElementById('itemCategorySelect');
    catSelect.innerHTML = FoodHubData.getCategories()
      .map((c) => `<option value="${escapeHTML(c.name)}">${escapeHTML(c.name)}</option>`)
      .join('');

    const item = itemId ? FoodHubData.getMenu().find((m) => m.id === itemId) : null;
    document.getElementById('adminItemModalTitle').textContent = item ? 'Edit Food Item' : 'Add New Food Item';
    document.getElementById('editItemId').value = item ? item.id : '';
    document.getElementById('itemNameInput').value = item ? item.name : '';
    document.getElementById('itemCategorySelect').value = item ? item.category : FoodHubData.getCategories()[0]?.name || 'Burgers';
    document.getElementById('itemPriceInput').value = item ? item.price : '';
    document.getElementById('itemImageInput').value = item ? item.image : 'assets/images/burger-smash.jpg';
    document.getElementById('itemDescInput').value = item ? item.description : '';
    document.getElementById('itemIngredientsInput').value = item ? (item.ingredients || []).join(', ') : '';
    document.getElementById('itemAllergensInput').value = item ? (item.allergens || []).join(', ') : '';
    document.getElementById('itemAvailableChk').checked = item ? item.available !== false : true;
    document.getElementById('itemVegChk').checked = item ? Boolean(item.isVeg) : false;
    document.getElementById('itemBestSellerChk').checked = item ? Boolean(item.isBestSeller) : false;

    backdrop.classList.add('open');
  }

  function initAdminPage() {
    if (!document.getElementById('adminLoginView')) return;

    document.getElementById('fillAdminDemoBtn').onclick = () => {
      document.getElementById('adminEmailInput').value = DEMO_ADMIN_EMAIL;
      document.getElementById('adminPassInput').value = DEMO_ADMIN_PASS;
      showToast('Filled demo admin credentials', 'info');
    };

    document.getElementById('toggleAdminPwdBtn').onclick = () => {
      const inp = document.getElementById('adminPassInput');
      const isPwd = inp.type === 'password';
      inp.type = isPwd ? 'text' : 'password';
      document.getElementById('toggleAdminPwdBtn').innerHTML = isPwd
        ? '<i class="fa-regular fa-eye-slash"></i>'
        : '<i class="fa-regular fa-eye"></i>';
    };

    // The server checks the password and that the account has the admin role
    document.getElementById('adminLoginForm').onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById('adminEmailInput').value.trim().toLowerCase();
      const pass = document.getElementById('adminPassInput').value;
      try {
        await FoodHubData.adminLogin(email, pass);
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
      showToast('Signed in to FoodHub Admin Dashboard', 'success');
      showAdminShell(true);
    };

    document.getElementById('adminLogoutBtn').onclick = () => {
      FoodHubData.adminLogout();
      showToast('Logged out of Admin Dashboard', 'info');
      showAdminShell(false);
    };

    // Live updates from the server (WebSocket): new orders, status changes,
    // menu changes made in another browser and new contact messages
    document.addEventListener('foodhub:order-created', (e) => {
      if (!isAdminSignedIn()) return;
      showToast(`New order ${e.detail.id} from ${e.detail.customerName}`, 'info');
      if (['overview', 'orders', 'reports'].includes(activeTab)) renderActiveTab();
    });
    document.addEventListener('foodhub:order-updated', () => {
      if (isAdminSignedIn() && ['overview', 'orders', 'reports'].includes(activeTab)) renderActiveTab();
    });
    document.addEventListener('foodhub:contact-created', () => {
      if (isAdminSignedIn() && activeTab === 'customers') renderActiveTab();
    });
    document.addEventListener('foodhub:store-updated', () => {
      if (isAdminSignedIn() && ['overview', 'menu', 'categories', 'coupons'].includes(activeTab)) renderActiveTab();
    });

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.adminTab));
    });

    document.getElementById('adminSidebarToggleBtn').onclick = () => {
      document.getElementById('adminSidebar').classList.toggle('open');
    };

    document.getElementById('adminThemeToggleBtn').onclick = () => {
      FoodHubUI.toggleTheme();
      renderActiveTab();
    };

    // Modal close & save handlers
    const itemModal = document.getElementById('adminItemModalBackdrop');
    document.getElementById('closeAdminItemModalBtn').onclick = () => itemModal.classList.remove('open');
    document.getElementById('cancelAdminItemBtn').onclick = () => itemModal.classList.remove('open');

    document.getElementById('adminItemForm').onsubmit = async (e) => {
      e.preventDefault();
      const editId = document.getElementById('editItemId').value;
      const name = document.getElementById('itemNameInput').value.trim();
      const category = document.getElementById('itemCategorySelect').value;
      const price = Number(document.getElementById('itemPriceInput').value);
      const image = document.getElementById('itemImageInput').value.trim() || FALLBACK_IMAGE;
      const description = document.getElementById('itemDescInput').value.trim();
      const ingredients = document.getElementById('itemIngredientsInput').value.split(',').map((s) => s.trim()).filter(Boolean);
      const allergens = document.getElementById('itemAllergensInput').value.split(',').map((s) => s.trim()).filter(Boolean);
      const available = document.getElementById('itemAvailableChk').checked;
      const isVeg = document.getElementById('itemVegChk').checked;
      const isBestSeller = document.getElementById('itemBestSellerChk').checked;

      if (!name || price <= 0 || !description) {
        return showToast('Please fill all required dish fields', 'error');
      }

      // The server fills in the defaults (rating, add-ons, "None" allergens,
      // keeping the old ingredients when the box is left empty)
      const dish = { name, category, price, image, description, ingredients, allergens, available, isVeg, isBestSeller };
      const ok = await run(
        () => FoodHubData.saveDish(editId || null, dish),
        editId ? `Updated "${name}"` : `Added "${name}" to menu`
      );
      if (ok) itemModal.classList.remove('open');
    };

    showAdminShell(isAdminSignedIn());
  }

  FoodHubData.onReady(initAdminPage);

  global.FoodHubAdmin = {
    switchTab,
    openItemModal,
    // The customer's tracking page updates live when this is saved
    updateOrderStatus(orderId, newStatus) {
      return run(() => FoodHubData.updateOrderStatus(orderId, newStatus), `Order ${orderId} updated to "${newStatus}"`);
    },
    async cancelOrder(orderId) {
      const ok = await showConfirm({
        title: `Cancel Order ${orderId}?`,
        message: 'This will mark the customer order as Cancelled.',
        confirmText: 'Cancel Order',
        danger: true
      });
      if (!ok) return;
      this.updateOrderStatus(orderId, 'Cancelled');
    },
    toggleItemAvailability(itemId) {
      const item = FoodHubData.getMenu().find((m) => m.id === itemId);
      if (!item) return;
      run(() => FoodHubData.setDishAvailability(itemId, item.available === false), 'Item availability updated');
    },
    async deleteMenuItem(itemId) {
      const ok = await showConfirm({
        title: 'Delete Food Item?',
        message: 'This item will be permanently removed from the menu.',
        confirmText: 'Delete',
        danger: true
      });
      if (!ok) return;
      run(() => FoodHubData.deleteDish(itemId), 'Food item deleted', 'info');
    },
    async deleteCategory(catId) {
      const ok = await showConfirm({
        title: 'Remove Category?',
        message: 'Existing dishes in this category will remain in the menu list.',
        confirmText: 'Remove',
        danger: true
      });
      if (!ok) return;
      run(() => FoodHubData.deleteCategory(catId), 'Category removed', 'info');
    },
    toggleCoupon(code) {
      const coupon = FoodHubData.getAllCoupons().find((c) => c.code === code);
      if (!coupon) return;
      run(() => FoodHubData.setCouponActive(code, !coupon.active), 'Coupon status updated');
    },
    async deleteCoupon(code) {
      const ok = await showConfirm({
        title: 'Delete Coupon?',
        message: 'Customers will no longer be able to apply this promo code.',
        confirmText: 'Delete',
        danger: true
      });
      if (!ok) return;
      run(() => FoodHubData.deleteCoupon(code), 'Coupon deleted', 'info');
    }
  };
})(window);
