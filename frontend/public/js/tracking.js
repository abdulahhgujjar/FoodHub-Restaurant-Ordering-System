/**
 * FoodHub – Order Tracking, Receipt Printing & Order Confirmation Controller
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, showConfirm } = global.FoodHubUI;

  function getStagesForOrderType(orderType) {
    if (orderType === 'Takeaway') {
      return [
        { key: 'Order Placed', label: 'Order Placed', icon: 'fa-receipt' },
        { key: 'Order Confirmed', label: 'Order Confirmed', icon: 'fa-clipboard-check' },
        { key: 'Preparing Your Food', label: 'Preparing Your Food', icon: 'fa-fire-burner' },
        { key: 'Out for Delivery', label: 'Ready for Pickup', icon: 'fa-bag-shopping' },
        { key: 'Delivered', label: 'Picked Up', icon: 'fa-circle-check' }
      ];
    }
    if (orderType === 'Dine-in') {
      return [
        { key: 'Order Placed', label: 'Order Placed', icon: 'fa-receipt' },
        { key: 'Order Confirmed', label: 'Order Confirmed', icon: 'fa-clipboard-check' },
        { key: 'Preparing Your Food', label: 'Preparing Your Food', icon: 'fa-fire-burner' },
        { key: 'Out for Delivery', label: 'Plating & Serving', icon: 'fa-bell-concierge' },
        { key: 'Delivered', label: 'Served at Table', icon: 'fa-circle-check' }
      ];
    }
    return [
      { key: 'Order Placed', label: 'Order Placed', icon: 'fa-receipt' },
      { key: 'Order Confirmed', label: 'Order Confirmed', icon: 'fa-clipboard-check' },
      { key: 'Preparing Your Food', label: 'Preparing Your Food', icon: 'fa-fire-burner' },
      { key: 'Out for Delivery', label: 'Out for Delivery', icon: 'fa-motorcycle' },
      { key: 'Delivered', label: 'Delivered', icon: 'fa-house-circle-check' }
    ];
  }

  function getDisplayStatusLabel(order) {
    if (order.status === 'Cancelled') return 'Cancelled';
    const stages = getStagesForOrderType(order.orderType);
    const match = stages.find((s) => s.key === order.status);
    return match ? match.label : order.status;
  }

  function renderOrderReceiptHTML(order) {
    const settings = FoodHubData.getSettings();
    return `
      <div class="panel-card" id="printableReceipt">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;border-bottom:1px dashed var(--border-strong);padding-bottom:16px;margin-bottom:16px;">
          <div>
            <h2 style="font-size:1.3rem;font-weight:800;">${escapeHTML(settings.restaurantName)} Receipt</h2>
            <p style="font-size:0.84rem;color:var(--text-muted);">${escapeHTML(settings.address)} &bull; ${escapeHTML(settings.phone)}</p>
          </div>
          <div style="text-align:right;">
            <span class="badge badge-primary" style="font-size:0.85rem;">Order ID: ${escapeHTML(order.id)}</span>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">${new Date(order.createdAt).toLocaleString()}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:18px;font-size:0.88rem;">
          <div><strong>Customer:</strong><br>${escapeHTML(order.customerName)} (${escapeHTML(order.phone)})</div>
          <div><strong>Order Type:</strong><br>${escapeHTML(order.orderType)}${order.tableNumber ? ` (Table ${escapeHTML(order.tableNumber)})` : ''}</div>
          <div><strong>Payment:</strong><br>${escapeHTML(order.paymentMethod)}</div>
          <div><strong>Destination:</strong><br>${escapeHTML(order.address)}, ${escapeHTML(order.city)}</div>
        </div>

        <div style="border-top:1px solid var(--border-color);padding-top:12px;">
          ${order.items
            .map(
              (item) => `
            <div class="summary-row">
              <span>${item.qty}x ${escapeHTML(item.name)} ${item.size ? `(${escapeHTML(item.size)})` : ''}</span>
              <strong>${formatPKR(item.price * item.qty)}</strong>
            </div>`
            )
            .join('')}
        </div>

        <div style="border-top:1px solid var(--border-color);margin-top:10px;padding-top:10px;">
          <div class="summary-row"><span>Subtotal</span><span>${formatPKR(order.subtotal)}</span></div>
          <div class="summary-row"><span>Delivery Charges</span><span>${order.deliveryFee === 0 ? 'Free' : formatPKR(order.deliveryFee)}</span></div>
          ${order.discount > 0 ? `<div class="summary-row" style="color:var(--success);"><span>Discount (${escapeHTML(order.couponCode)})</span><span>-${formatPKR(order.discount)}</span></div>` : ''}
          <div class="summary-row total"><span>Total Paid / Payable</span><span style="color:var(--primary);">${formatPKR(order.total)}</span></div>
        </div>
      </div>
    `;
  }

  function downloadReceiptText(order) {
    const lines = [
      '========================================',
      '        FOODHUB ORDER RECEIPT',
      '========================================',
      `Order ID: ${order.id}`,
      `Date: ${new Date(order.createdAt).toLocaleString()}`,
      `Customer: ${order.customerName} (${order.phone})`,
      `Order Type: ${order.orderType}${order.tableNumber ? ' | Table ' + order.tableNumber : ''}`,
      `Payment: ${order.paymentMethod}`,
      `Status: ${getDisplayStatusLabel(order)}`,
      '----------------------------------------',
      ...order.items.map((i) => `${i.qty}x ${i.name} - ${formatPKR(i.price * i.qty)}`),
      '----------------------------------------',
      `Subtotal: ${formatPKR(order.subtotal)}`,
      `Delivery: ${formatPKR(order.deliveryFee)}`,
      `Discount: -${formatPKR(order.discount || 0)}`,
      `Total: ${formatPKR(order.total)}`,
      '========================================'
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.id}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /** Confirmation Page */
  async function initConfirmationPage() {
    const root = document.getElementById('confirmationRoot');
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('orderId') || FoodHubData.getKnownOrderIds()[0];
    let order = null;
    try {
      if (orderId) order = await FoodHubData.fetchOrder(orderId);
    } catch (err) {
      order = null;
    }

    if (!order) {
      root.innerHTML = `
        <div class="panel-card empty-state">
          <i class="fa-solid fa-receipt"></i>
          <h2>No Order Found</h2>
          <a href="menu.html" class="btn btn-primary" style="margin-top:14px;">Order Food Now</a>
        </div>`;
      return;
    }

    root.innerHTML = `
      <div class="panel-card no-print" style="text-align:center;margin-bottom:24px;border-color:var(--success);">
        <div style="width:68px;height:68px;margin:0 auto 14px;border-radius:50%;background:var(--success-soft);color:var(--success);display:grid;place-items:center;font-size:2rem;">
          <i class="fa-solid fa-check"></i>
        </div>
        <h2 style="font-size:1.7rem;font-weight:800;margin-bottom:6px;">Order Placed Successfully!</h2>
        <p style="color:var(--text-muted);margin-bottom:18px;">
          Thank you, <strong>${escapeHTML(order.customerName)}</strong>. Your order ID is <strong style="color:var(--primary);">${escapeHTML(order.id)}</strong>.
        </p>
        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
          <a href="tracking.html?orderId=${encodeURIComponent(order.id)}" class="btn btn-primary"><i class="fa-solid fa-location-dot"></i> Track Live Status</a>
          <button type="button" class="btn btn-outline" id="printReceiptBtn"><i class="fa-solid fa-print"></i> Print Receipt</button>
          <button type="button" class="btn btn-outline" id="downloadReceiptBtn"><i class="fa-solid fa-download"></i> Download Receipt</button>
        </div>
      </div>
      ${renderOrderReceiptHTML(order)}
    `;

    document.getElementById('printReceiptBtn').onclick = () => window.print();
    document.getElementById('downloadReceiptBtn').onclick = () => downloadReceiptText(order);
  }

  /** Tracking Page */
  async function initTrackingPage() {
    const form = document.getElementById('trackingSearchForm');
    const resultRoot = document.getElementById('trackingResultRoot');
    if (!form || !resultRoot) return;

    const input = document.getElementById('trackingOrderInput');
    const params = new URLSearchParams(window.location.search);
    const initialId = params.get('orderId');

    let currentId = '';

    // Orders hold personal details, so the server only shows an order to the
    // browser that placed it, the customer's account, or an admin.
    async function renderTrackedOrder(orderId) {
      const cleanId = (orderId || '').trim().toUpperCase();
      currentId = cleanId;
      let order;
      try {
        order = await FoodHubData.fetchOrder(cleanId);
      } catch (err) {
        if (currentId !== cleanId) return;
        resultRoot.innerHTML = `
          <div class="panel-card empty-state">
            <i class="fa-solid fa-circle-question"></i>
            <h3 style="color:var(--text-main);">Order "${escapeHTML(cleanId)}" Not Found</h3>
            <p>${err.status === 404
              ? 'Check your Order ID and try again. You can track orders placed from this browser, or log in to track the orders on your account.'
              : escapeHTML(err.message)}</p>
          </div>
        `;
        return;
      }
      if (currentId !== cleanId) return;
      // Status changes made in the kitchen now arrive live over the WebSocket
      FoodHubData.trackOrder(order.id);
      drawOrder(order);
    }

    function drawOrder(order) {
      const stages = getStagesForOrderType(order.orderType);
      const isCancelled = order.status === 'Cancelled';
      const activeIdx = Math.max(0, stages.findIndex((s) => s.key === order.status));
      const progressPct = isCancelled ? 0 : Math.round(((activeIdx + 1) / stages.length) * 100);
      const canCancel = !isCancelled && (order.status === 'Order Placed' || order.status === 'Order Confirmed');

      const etaMap = {
        'Order Placed': '35 – 45 mins',
        'Order Confirmed': '30 – 40 mins',
        'Preparing Your Food': '20 – 25 mins',
        'Out for Delivery': order.orderType === 'Delivery' ? '8 – 12 mins' : 'Ready now',
        'Delivered': 'Completed',
        'Cancelled': 'Cancelled'
      };

      resultRoot.innerHTML = `
        <div class="panel-card" style="margin-bottom:24px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
            <div>
              <span class="badge badge-primary">${escapeHTML(order.orderType)}</span>
              <h2 style="font-size:1.45rem;font-weight:800;margin-top:6px;">Order ${escapeHTML(order.id)}</h2>
              <p style="font-size:0.88rem;color:var(--text-muted);">Placed on ${new Date(order.createdAt).toLocaleString()}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-size:0.82rem;color:var(--text-muted);">Current Status</div>
              <strong style="font-size:1.15rem;color:${isCancelled ? 'var(--danger)' : 'var(--primary)'};">
                ${escapeHTML(getDisplayStatusLabel(order))}
              </strong>
              <div style="font-size:0.82rem;color:var(--text-muted);">Estimated Time: <strong>${etaMap[order.status] || '30 mins'}</strong></div>
            </div>
          </div>

          ${
            isCancelled
              ? `<div class="demo-notice" style="margin-top:18px;background:var(--danger-soft);border-color:var(--danger);">
                   <i class="fa-solid fa-ban" style="color:var(--danger);"></i>
                   <span>This order has been cancelled.</span>
                 </div>`
              : `<div class="progress-bar-track" aria-label="Order progress">
                   <div class="progress-bar-fill" style="width:${progressPct}%;"></div>
                 </div>
                 <div class="tracking-stepper">
                   ${stages
                     .map((st, idx) => {
                       const cls = idx < activeIdx ? 'completed' : idx === activeIdx ? 'active' : '';
                       return `
                         <div class="track-step ${cls}">
                           <div class="track-dot"><i class="fa-solid ${st.icon}"></i></div>
                           <div>
                             <strong style="font-size:0.86rem;display:block;">${escapeHTML(st.label)}</strong>
                             <span style="font-size:0.75rem;color:var(--text-muted);">${idx < activeIdx ? 'Completed' : idx === activeIdx ? 'In Progress' : 'Pending'}</span>
                           </div>
                         </div>`;
                     })
                     .join('')}
                 </div>`
          }

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;" class="no-print">
            <button type="button" class="btn btn-outline btn-sm" id="trackPrintBtn"><i class="fa-solid fa-print"></i> Print Receipt</button>
            <button type="button" class="btn btn-outline btn-sm" id="trackDownloadBtn"><i class="fa-solid fa-download"></i> Download Receipt</button>
            ${
              canCancel
                ? `<button type="button" class="btn btn-danger btn-sm" id="cancelOrderBtn"><i class="fa-solid fa-xmark"></i> Cancel Order</button>`
                : ''
            }
          </div>
        </div>

        ${renderOrderReceiptHTML(order)}
      `;

      document.getElementById('trackPrintBtn').onclick = () => window.print();
      document.getElementById('trackDownloadBtn').onclick = () => downloadReceiptText(order);

      const cancelBtn = document.getElementById('cancelOrderBtn');
      if (cancelBtn) {
        cancelBtn.onclick = async () => {
          const ok = await showConfirm({
            title: 'Cancel This Order?',
            message: `Order ${order.id} has not entered preparation yet. Do you want to cancel it?`,
            confirmText: 'Yes, Cancel Order',
            danger: true
          });
          if (!ok) return;
          try {
            drawOrder(await FoodHubData.cancelOrder(order.id));
            showToast(`Order ${order.id} cancelled`, 'info');
          } catch (err) {
            showToast(err.message, 'error');
            renderTrackedOrder(order.id);
          }
        };
      }
    }

    // Quick buttons: orders placed from this browser, and the account's orders
    const sampleContainer = document.getElementById('recentOrderQuickLinks');
    async function renderQuickLinks() {
      if (!sampleContainer) return;
      let ids = FoodHubData.getKnownOrderIds();
      if (FoodHubData.getCurrentUser()) {
        const mine = await FoodHubData.fetchMyOrders().catch(() => []);
        ids = [...new Set([...ids, ...mine.map((o) => o.id)])];
      }
      ids = ids.slice(0, 4);
      sampleContainer.innerHTML = ids.length
        ? ids.map((id) => `<button type="button" class="category-pill" data-quick-order="${escapeHTML(id)}">${escapeHTML(id)}</button>`).join('')
        : '<span style="font-size:0.82rem;color:var(--text-muted);">Orders you place will appear here.</span>';
      sampleContainer.querySelectorAll('[data-quick-order]').forEach((btn) => {
        btn.addEventListener('click', () => {
          input.value = btn.dataset.quickOrder;
          renderTrackedOrder(input.value);
        });
      });
      return ids;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!input.value.trim()) {
        showToast('Please enter an Order ID', 'warning');
        return;
      }
      renderTrackedOrder(input.value);
    });

    const quickIds = await renderQuickLinks();
    const firstId = initialId || (quickIds && quickIds[0]);
    if (firstId) {
      input.value = firstId;
      renderTrackedOrder(firstId);
    }

    // Live: the admin changed this order's status
    global.onFoodHubOrdersUpdated = (order) => {
      if (order && order.id === currentId) drawOrder(order);
    };
  }

  FoodHubData.onReady(() => {
    initConfirmationPage();
    initTrackingPage();
  });

  global.FoodHubTracking = { getDisplayStatusLabel };
})(window);
