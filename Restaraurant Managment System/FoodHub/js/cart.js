/**
 * FoodHub – Full Shopping Cart Page Controller
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, showConfirm, calculateTotals, FALLBACK_IMAGE } = global.FoodHubUI;

  function renderFullCartPage() {
    const container = document.getElementById('fullCartContent');
    if (!container) return;

    const cart = FoodHubData.getCart();
    const totals = calculateTotals();
    const settings = FoodHubData.getSettings();
    const appliedCode = FoodHubData.getAppliedCoupon();

    if (cart.length === 0) {
      container.innerHTML = `
        <div class="panel-card empty-state" style="max-width:620px;margin:0 auto;">
          <i class="fa-solid fa-cart-shopping"></i>
          <h2 style="color:var(--text-main);margin-bottom:8px;">Your Shopping Cart is Empty</h2>
          <p style="margin-bottom:20px;">Looks like you haven't added any delicious dishes yet. Explore our fresh menu to get started.</p>
          <a href="menu.html" class="btn btn-primary btn-lg"><i class="fa-solid fa-utensils"></i> Explore Menu</a>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="two-col-layout">
        <div class="panel-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;flex-wrap:wrap;gap:10px;">
            <h2 style="font-size:1.25rem;font-weight:700;">Cart Items (${totals.itemCount})</h2>
            <button type="button" class="btn btn-outline btn-sm" id="clearCartBtn" style="color:var(--danger);border-color:var(--danger);">
              <i class="fa-solid fa-trash"></i> Clear Entire Cart
            </button>
          </div>

          <div style="display:flex;flex-direction:column;gap:14px;">
            ${cart
              .map(
                (item, idx) => `
              <div style="display:grid;grid-template-columns:84px 1fr auto;gap:16px;align-items:center;padding:14px;border:1px solid var(--border-color);border-radius:var(--radius-md);background:var(--bg-page);">
                <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" style="width:84px;height:84px;border-radius:12px;object-fit:cover;" onerror="this.src='${FALLBACK_IMAGE}'">
                <div>
                  <h3 style="font-size:1rem;font-weight:700;">${escapeHTML(item.name)}</h3>
                  <div style="font-size:0.82rem;color:var(--text-muted);margin:3px 0;">
                    ${item.size ? `Size: ${escapeHTML(item.size)} &bull; ` : ''}
                    Unit: ${formatPKR(item.unitPrice)}
                  </div>
                  ${
                    item.addons && item.addons.length
                      ? `<div style="font-size:0.8rem;color:var(--primary);">Add-ons: ${item.addons.map((a) => escapeHTML(a.name)).join(', ')}</div>`
                      : ''
                  }
                  ${
                    item.instructions
                      ? `<div style="font-size:0.8rem;color:var(--text-muted);font-style:italic;">Note: "${escapeHTML(item.instructions)}"</div>`
                      : ''
                  }
                  <div class="qty-stepper" style="margin-top:8px;">
                    <button type="button" onclick="FoodHubUI.updateCartQty(${idx}, -1)" aria-label="Decrease quantity">-</button>
                    <span>${item.qty}</span>
                    <button type="button" onclick="FoodHubUI.updateCartQty(${idx}, 1)" aria-label="Increase quantity">+</button>
                  </div>
                </div>
                <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:10px;">
                  <strong style="font-size:1.08rem;color:var(--primary);">${formatPKR(item.unitPrice * item.qty)}</strong>
                  <button type="button" class="btn btn-outline btn-sm" onclick="FoodHubUI.removeCartItem(${idx})" aria-label="Remove item" style="color:var(--danger);">
                    <i class="fa-solid fa-xmark"></i> Remove
                  </button>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <aside class="panel-card" style="position:sticky;top:96px;">
          <h2 style="font-size:1.25rem;font-weight:700;margin-bottom:16px;">Order Summary</h2>

          <form id="couponForm" style="display:flex;gap:8px;margin-bottom:16px;">
            <input type="text" id="couponCodeInput" class="form-control" placeholder="Promo code (e.g. FOOD10)" value="${escapeHTML(appliedCode || '')}">
            <button type="submit" class="btn btn-secondary btn-sm">Apply</button>
          </form>

          <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px;">
            Tip: Use demo code <strong>FOOD10</strong> for 10% off, or get free delivery on orders above ${formatPKR(settings.freeDeliveryAbove)}.
          </p>

          <div class="summary-row">
            <span>Items Subtotal</span>
            <strong>${formatPKR(totals.subtotal)}</strong>
          </div>
          <div class="summary-row">
            <span>Delivery Charges</span>
            <strong>${totals.deliveryFee === 0 ? '<span style="color:var(--success);">Free</span>' : formatPKR(totals.deliveryFee)}</strong>
          </div>
          ${
            totals.discount > 0
              ? `<div class="summary-row" style="color:var(--success);">
                   <span>Coupon (${escapeHTML(totals.validCoupon.code)}) <button type="button" id="removeCouponBtn" style="color:var(--danger);font-size:0.78rem;margin-left:6px;text-decoration:underline;">Remove</button></span>
                   <strong>-${formatPKR(totals.discount)}</strong>
                 </div>`
              : ''
          }
          <div class="summary-row total">
            <span>Final Payable</span>
            <span style="color:var(--primary);">${formatPKR(totals.total)}</span>
          </div>

          <a href="checkout.html" class="btn btn-primary btn-lg btn-block" style="margin-top:18px;">
            Proceed to Checkout <i class="fa-solid fa-arrow-right"></i>
          </a>
          <a href="menu.html" class="btn btn-outline btn-block" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Add More Items
          </a>
        </aside>
      </div>
    `;

    document.getElementById('clearCartBtn').addEventListener('click', async () => {
      const ok = await showConfirm({
        title: 'Clear Shopping Cart?',
        message: 'All items in your cart will be removed.',
        confirmText: 'Clear Cart',
        danger: true
      });
      if (ok) {
        FoodHubData.saveCart([]);
        FoodHubData.setAppliedCoupon(null);
        FoodHubUI.updateCartBadge();
        FoodHubUI.renderCartDrawer();
        renderFullCartPage();
        showToast('Cart cleared', 'info');
      }
    });

    document.getElementById('couponForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = document.getElementById('couponCodeInput').value.trim().toUpperCase();
      if (!code) return;
      const coupons = FoodHubData.getCoupons();
      const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
      if (!found) {
        showToast('Invalid or inactive coupon code', 'error');
        return;
      }
      if (totals.subtotal < (found.minOrder || 0)) {
        showToast(`Minimum order of ${formatPKR(found.minOrder)} required for ${found.code}`, 'warning');
        return;
      }
      FoodHubData.setAppliedCoupon(found.code);
      showToast(`Coupon ${found.code} applied!`, 'success');
      renderFullCartPage();
      FoodHubUI.renderCartDrawer();
    });

    const removeBtn = document.getElementById('removeCouponBtn');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        FoodHubData.setAppliedCoupon(null);
        showToast('Coupon removed', 'info');
        renderFullCartPage();
        FoodHubUI.renderCartDrawer();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderFullCartPage();
    global.onFoodHubCartChanged = renderFullCartPage;
  });
})(window);
