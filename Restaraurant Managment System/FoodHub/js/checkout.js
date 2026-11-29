/**
 * FoodHub – Checkout & Order Placement Controller
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, calculateTotals } = global.FoodHubUI;

  function initCheckoutPage() {
    const form = document.getElementById('checkoutForm');
    if (!form) return;

    const cart = FoodHubData.getCart();
    const emptyState = document.getElementById('checkoutEmptyState');
    const layout = document.getElementById('checkoutLayout');

    if (!cart.length) {
      if (emptyState) emptyState.style.display = 'block';
      if (layout) layout.style.display = 'none';
      return;
    }

    // Pre-fill logged-in user details if present
    const user = FoodHubData.getCurrentUser();
    if (user) {
      const nameInput = document.getElementById('coFullName');
      const emailInput = document.getElementById('coEmail');
      const phoneInput = document.getElementById('coPhone');
      if (nameInput && !nameInput.value) nameInput.value = user.name;
      if (emailInput && !emailInput.value) emailInput.value = user.email;
      if (phoneInput && !phoneInput.value) phoneInput.value = user.phone || '';
    }

    let orderType = 'Delivery';
    let paymentMethod = 'Cash on Delivery';

    const tableFieldWrap = document.getElementById('tableNumberGroup');
    const addressGroup = document.getElementById('deliveryAddressGroup');
    const paymentDemoBanner = document.getElementById('paymentDemoBanner');

    function renderSummary() {
      const totals = calculateTotals();
      const settings = FoodHubData.getSettings();
      const effectiveDeliveryFee = orderType === 'Delivery' ? totals.deliveryFee : 0;
      const payable = Math.max(0, totals.subtotal - totals.discount + effectiveDeliveryFee);

      document.getElementById('coItemsList').innerHTML = FoodHubData.getCart()
        .map(
          (item) => `
        <div class="summary-row" style="align-items:flex-start;gap:12px;">
          <div>
            <strong>${item.qty}x ${escapeHTML(item.name)}</strong>
            ${item.size ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHTML(item.size)}</div>` : ''}
          </div>
          <span>${formatPKR(item.unitPrice * item.qty)}</span>
        </div>`
        )
        .join('');

      document.getElementById('coSubtotal').textContent = formatPKR(totals.subtotal);
      document.getElementById('coDelivery').innerHTML =
        orderType !== 'Delivery'
          ? `<span style="color:var(--success);">Rs. 0 (${escapeHTML(orderType)})</span>`
          : effectiveDeliveryFee === 0
          ? '<span style="color:var(--success);">Free</span>'
          : formatPKR(effectiveDeliveryFee);

      const discRow = document.getElementById('coDiscountRow');
      if (totals.discount > 0) {
        discRow.style.display = 'flex';
        document.getElementById('coDiscountLabel').textContent = `Discount (${totals.validCoupon.code})`;
        document.getElementById('coDiscountValue').textContent = `-${formatPKR(totals.discount)}`;
      } else {
        discRow.style.display = 'none';
      }

      document.getElementById('coTotal').textContent = formatPKR(payable);
      return { totals, effectiveDeliveryFee, payable, settings };
    }

    renderSummary();

    // Order Type selection
    document.querySelectorAll('[data-order-type]').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('[data-order-type]').forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        orderType = card.dataset.orderType;
        tableFieldWrap.style.display = orderType === 'Dine-in' ? 'flex' : 'none';
        addressGroup.style.display = orderType === 'Delivery' ? 'flex' : 'none';
        renderSummary();
      });
    });

    // Payment option selection
    document.querySelectorAll('[data-payment-method]').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('[data-payment-method]').forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        paymentMethod = card.dataset.paymentMethod;
        if (paymentDemoBanner) {
          paymentDemoBanner.style.display = paymentMethod === 'Cash on Delivery' ? 'none' : 'flex';
        }
      });
    });

    // Coupon apply on checkout
    document.getElementById('coApplyCouponBtn').addEventListener('click', () => {
      const code = document.getElementById('coCouponInput').value.trim().toUpperCase();
      if (!code) return;
      const coupons = FoodHubData.getCoupons();
      const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
      const { totals } = renderSummary();
      if (!found) {
        showToast('Invalid or inactive coupon code', 'error');
        return;
      }
      if (totals.subtotal < (found.minOrder || 0)) {
        showToast(`Minimum subtotal of ${formatPKR(found.minOrder)} required`, 'warning');
        return;
      }
      FoodHubData.setAppliedCoupon(found.code);
      showToast(`Coupon ${found.code} applied!`, 'success');
      renderSummary();
    });

    function setErr(id, msg) {
      const el = document.getElementById(id);
      if (el) el.textContent = msg;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ['errName', 'errPhone', 'errEmail', 'errAddress', 'errCity', 'errTable'].forEach((id) => setErr(id, ''));

      const fullName = document.getElementById('coFullName').value.trim();
      const phone = document.getElementById('coPhone').value.trim();
      const email = document.getElementById('coEmail').value.trim();
      const address = document.getElementById('coAddress').value.trim();
      const city = document.getElementById('coCity').value.trim();
      const tableNumber = document.getElementById('coTableNumber').value.trim();
      const instructions = document.getElementById('coInstructions').value.trim();

      let valid = true;
      if (fullName.length < 2) {
        setErr('errName', 'Please enter your full name');
        valid = false;
      }
      if (!/^[0-9+\-\s]{7,16}$/.test(phone)) {
        setErr('errPhone', 'Enter a valid Pakistani phone number');
        valid = false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setErr('errEmail', 'Enter a valid email address');
        valid = false;
      }
      if (orderType === 'Delivery' && address.length < 5) {
        setErr('errAddress', 'Please enter your complete delivery address');
        valid = false;
      }
      if (!city) {
        setErr('errCity', 'Please select or enter your city');
        valid = false;
      }
      if (orderType === 'Dine-in' && !tableNumber) {
        setErr('errTable', 'Please enter your dine-in table number');
        valid = false;
      }

      if (!valid) {
        showToast('Please fix the highlighted checkout fields', 'error');
        return;
      }

      const { totals, effectiveDeliveryFee, payable } = renderSummary();
      const uniqueNum = Math.floor(100000 + Math.random() * 899999);
      const orderId = `FH-${uniqueNum}`;

      const newOrder = {
        id: orderId,
        userId: user ? user.id : null,
        customerName: fullName,
        phone,
        email,
        address: orderType === 'Delivery' ? address : orderType === 'Takeaway' ? 'Takeaway Pickup Counter' : `Table ${tableNumber}`,
        city,
        instructions,
        orderType,
        tableNumber: orderType === 'Dine-in' ? tableNumber : '',
        paymentMethod,
        items: FoodHubData.getCart().map((c) => ({
          itemId: c.itemId,
          name: c.name,
          price: c.unitPrice,
          qty: c.qty,
          size: c.size || '',
          addons: c.addons || [],
          instructions: c.instructions || ''
        })),
        subtotal: totals.subtotal,
        deliveryFee: effectiveDeliveryFee,
        discount: totals.discount,
        couponCode: totals.validCoupon ? totals.validCoupon.code : '',
        total: payable,
        status: 'Order Placed',
        createdAt: new Date().toISOString()
      };

      const orders = FoodHubData.getOrders();
      orders.unshift(newOrder);
      FoodHubData.saveOrders(orders);

      FoodHubData.saveCart([]);
      FoodHubData.setAppliedCoupon(null);
      FoodHubUI.updateCartBadge();

      window.location.href = `confirmation.html?orderId=${encodeURIComponent(orderId)}`;
    });
  }

  document.addEventListener('DOMContentLoaded', initCheckoutPage);
})(window);
