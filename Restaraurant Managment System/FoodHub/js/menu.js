/**
 * FoodHub – Menu Rendering, Filtering, Sorting, Favourites,
 * Recently Viewed & Detailed Food Customization Modal
 */
(function (global) {
  'use strict';

  const { escapeHTML, formatPKR, showToast, addToCart, FALLBACK_IMAGE } = global.FoodHubUI;

  function renderSkeletonCards(container, count = 6) {
    if (!container) return;
    container.innerHTML = Array.from({ length: count })
      .map(
        () => `
      <div class="food-card" aria-hidden="true">
        <div class="skeleton" style="height:205px;border-radius:0;"></div>
        <div class="food-card-body">
          <div class="skeleton" style="height:14px;width:40%;margin-bottom:10px;"></div>
          <div class="skeleton" style="height:20px;width:80%;margin-bottom:10px;"></div>
          <div class="skeleton" style="height:36px;width:100%;margin-bottom:16px;"></div>
          <div class="skeleton" style="height:36px;width:100%;"></div>
        </div>
      </div>
    `
      )
      .join('');
  }

  function isFavourite(itemId) {
    return FoodHubData.getFavourites().includes(itemId);
  }

  function toggleFavourite(itemId, btnEl) {
    const favs = FoodHubData.getFavourites();
    const idx = favs.indexOf(itemId);
    let added = false;
    if (idx >= 0) {
      favs.splice(idx, 1);
    } else {
      favs.push(itemId);
      added = true;
    }
    FoodHubData.saveFavourites(favs);

    document.querySelectorAll(`[data-fav-btn="${itemId}"]`).forEach((b) => {
      b.classList.toggle('active', added);
      b.innerHTML = added ? '<i class="fa-solid fa-heart"></i>' : '<i class="fa-regular fa-heart"></i>';
    });

    showToast(added ? 'Saved to your favourites' : 'Removed from favourites', added ? 'success' : 'info');
    if (typeof global.onFoodHubFavsChanged === 'function') global.onFoodHubFavsChanged();
  }

  function recordRecentlyViewed(itemId) {
    let recent = FoodHubData.getRecent().filter((id) => id !== itemId);
    recent.unshift(itemId);
    recent = recent.slice(0, 6);
    FoodHubData.saveRecent(recent);
  }

  function createFoodCardHTML(item) {
    const fav = isFavourite(item.id);
    const available = item.available !== false;
    return `
      <article class="food-card ${available ? '' : 'unavailable'}" data-item-id="${escapeHTML(item.id)}">
        <div class="food-card-media" onclick="FoodHubMenu.openFoodModal('${escapeHTML(item.id)}')">
          <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMAGE}'">
          <div class="food-card-badges">
            ${item.isBestSeller ? '<span class="food-badge-pill bestseller"><i class="fa-solid fa-fire"></i> Best Seller</span>' : ''}
            ${item.isVeg ? '<span class="food-badge-pill veg"><i class="fa-solid fa-leaf"></i> Veg</span>' : ''}
            ${!available ? '<span class="food-badge-pill out">Unavailable</span>' : ''}
          </div>
          <button type="button" class="fav-btn ${fav ? 'active' : ''}" data-fav-btn="${escapeHTML(item.id)}"
            onclick="event.stopPropagation(); FoodHubMenu.toggleFavourite('${escapeHTML(item.id)}', this)"
            aria-label="Toggle favourite for ${escapeHTML(item.name)}">
            <i class="${fav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
          </button>
        </div>

        <div class="food-card-body">
          <div class="food-meta-top">
            <span class="food-category-label">${escapeHTML(item.category)}</span>
            <span class="food-rating"><i class="fa-solid fa-star"></i> ${Number(item.rating || 4.5).toFixed(1)}</span>
          </div>

          <h3 class="food-title" onclick="FoodHubMenu.openFoodModal('${escapeHTML(item.id)}')">${escapeHTML(item.name)}</h3>
          <p class="food-desc">${escapeHTML(item.description)}</p>

          <div class="food-status-row">
            <span class="food-price">${formatPKR(item.price)}</span>
            <span class="badge ${available ? 'badge-success' : 'badge-danger'}">
              ${available ? 'Available' : 'Sold Out'}
            </span>
          </div>

          <div class="food-card-actions">
            <div class="qty-stepper" aria-label="Quantity selector">
              <button type="button" onclick="FoodHubMenu.adjustCardQty('${escapeHTML(item.id)}', -1)" aria-label="Decrease quantity" ${!available ? 'disabled' : ''}>-</button>
              <span id="card-qty-${escapeHTML(item.id)}">1</span>
              <button type="button" onclick="FoodHubMenu.adjustCardQty('${escapeHTML(item.id)}', 1)" aria-label="Increase quantity" ${!available ? 'disabled' : ''}>+</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm add-to-cart-btn"
              onclick="FoodHubMenu.quickAdd('${escapeHTML(item.id)}')" ${!available ? 'disabled' : ''}>
              <i class="fa-solid fa-cart-plus"></i> ${available ? 'Add to Cart' : 'Unavailable'}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderFoodGrid(container, items) {
    if (!container) return;
    if (!items.length) {
      container.innerHTML = `
        <div class="panel-card empty-state" style="grid-column:1/-1;">
          <i class="fa-solid fa-magnifying-glass"></i>
          <h3 style="color:var(--text-main);margin-bottom:6px;">No matching dishes found</h3>
          <p>Try clearing your search or switching food categories.</p>
        </div>
      `;
      return;
    }
    container.innerHTML = items.map(createFoodCardHTML).join('');
  }

  function adjustCardQty(itemId, delta) {
    const el = document.getElementById(`card-qty-${itemId}`);
    if (!el) return;
    const current = parseInt(el.textContent, 10) || 1;
    const next = Math.max(1, Math.min(20, current + delta));
    el.textContent = next;
  }

  function quickAdd(itemId) {
    const item = FoodHubData.getMenu().find((m) => m.id === itemId);
    if (!item || item.available === false) {
      showToast('This dish is currently unavailable', 'error');
      return;
    }
    const qtyEl = document.getElementById(`card-qty-${itemId}`);
    const qty = qtyEl ? parseInt(qtyEl.textContent, 10) || 1 : 1;
    const defaultSize = item.sizes && item.sizes.length ? item.sizes[0].label : '';
    const sizeDelta = item.sizes && item.sizes.length ? item.sizes[0].delta : 0;

    addToCart({
      itemId: item.id,
      name: item.name,
      image: item.image,
      unitPrice: item.price + sizeDelta,
      qty,
      size: defaultSize,
      addons: [],
      instructions: ''
    });

    if (qtyEl) qtyEl.textContent = '1';
  }

  /** Food Details Modal */
  function ensureFoodModal() {
    let backdrop = document.getElementById('foodDetailBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'foodDetailBackdrop';
      backdrop.className = 'modal-backdrop';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    }
    return backdrop;
  }

  function openFoodModal(itemId) {
    const menu = FoodHubData.getMenu();
    const item = menu.find((m) => m.id === itemId);
    if (!item) return;

    recordRecentlyViewed(itemId);
    renderRecentlyViewedStrip();

    const backdrop = ensureFoodModal();
    const available = item.available !== false;
    const sizes = item.sizes || [];
    const addons = item.addons || [];
    const reviewsMap = FoodHubData.getReviews();
    const itemReviews = reviewsMap[itemId] || [];

    let selectedSizeIndex = 0;
    let modalQty = 1;
    let selectedStar = 5;

    backdrop.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="foodModalTitle">
        <button type="button" class="modal-close" id="closeFoodModalBtn" aria-label="Close food details">
          <i class="fa-solid fa-xmark"></i>
        </button>

        <div class="food-modal-grid">
          <div class="food-modal-image">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" onerror="this.src='${FALLBACK_IMAGE}'">
          </div>

          <div class="food-modal-content">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <span class="badge badge-primary">${escapeHTML(item.category)}</span>
              <span class="food-rating"><i class="fa-solid fa-star"></i> <span id="modalItemRating">${Number(item.rating || 4.5).toFixed(1)}</span></span>
            </div>

            <h2 id="foodModalTitle" style="font-size:1.5rem;font-weight:700;margin:8px 0;">${escapeHTML(item.name)}</h2>
            <p style="color:var(--text-muted);font-size:0.92rem;">${escapeHTML(item.description)}</p>

            <div class="option-group">
              <span class="option-group-title">Ingredients</span>
              <div class="tag-list">
                ${(item.ingredients || ['Fresh Chef Selection']).map((ing) => `<span class="info-tag">${escapeHTML(ing)}</span>`).join('')}
              </div>
            </div>

            <div class="option-group">
              <span class="option-group-title">Allergen Information</span>
              <div class="tag-list">
                ${(item.allergens && item.allergens.length ? item.allergens : ['None Listed'])
                  .map((al) => `<span class="badge badge-warning">${escapeHTML(al)}</span>`)
                  .join('')}
              </div>
            </div>

            ${
              sizes.length
                ? `<div class="option-group">
                     <span class="option-group-title">Select Size / Portion</span>
                     <div class="size-options" id="modalSizeOptions">
                       ${sizes
                         .map(
                           (sz, i) => `
                         <button type="button" class="size-chip ${i === 0 ? 'active' : ''}" data-size-idx="${i}">
                           ${escapeHTML(sz.label)} ${sz.delta > 0 ? `(+${formatPKR(sz.delta)})` : sz.delta < 0 ? `(${formatPKR(sz.delta)})` : ''}
                         </button>`
                         )
                         .join('')}
                     </div>
                   </div>`
                : ''
            }

            ${
              addons.length
                ? `<div class="option-group">
                     <span class="option-group-title">Extra Toppings & Add-ons</span>
                     <div class="addons-list" id="modalAddonsList">
                       ${addons
                         .map(
                           (ad) => `
                         <label class="addon-item">
                           <span><input type="checkbox" value="${escapeHTML(ad.id)}" data-price="${ad.price}" data-name="${escapeHTML(ad.name)}"> ${escapeHTML(ad.name)}</span>
                           <strong style="color:var(--primary);">+${formatPKR(ad.price)}</strong>
                         </label>`
                         )
                         .join('')}
                     </div>
                   </div>`
                : ''
            }

            <div class="option-group">
              <label for="modalCookingNotes" class="option-group-title">Special Cooking Instructions</label>
              <textarea id="modalCookingNotes" class="form-control" rows="2" placeholder="e.g., Less spicy, extra crispy, sauce on the side..."></textarea>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:20px;flex-wrap:wrap;padding-top:16px;border-top:1px solid var(--border-color);">
              <div class="qty-stepper">
                <button type="button" id="modalQtyMinus" aria-label="Decrease quantity">-</button>
                <span id="modalQtyValue">1</span>
                <button type="button" id="modalQtyPlus" aria-label="Increase quantity">+</button>
              </div>
              <div style="font-size:1.25rem;font-weight:800;color:var(--primary);" id="modalTotalPrice">${formatPKR(item.price)}</div>
              <button type="button" class="btn btn-primary" id="modalAddToCartBtn" ${!available ? 'disabled' : ''}>
                <i class="fa-solid fa-bag-shopping"></i> ${available ? 'Add to Cart' : 'Unavailable'}
              </button>
            </div>

            <div class="reviews-box">
              <h3 style="font-size:1rem;font-weight:700;margin-bottom:10px;">Customer Reviews (${itemReviews.length})</h3>
              <div id="modalReviewsList" style="display:flex;flex-direction:column;gap:8px;max-height:140px;overflow-y:auto;margin-bottom:14px;">
                ${
                  itemReviews.length
                    ? itemReviews
                        .map(
                          (r) => `
                      <div style="background:var(--bg-page);padding:10px 12px;border-radius:10px;font-size:0.84rem;">
                        <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                          <strong>${escapeHTML(r.author)}</strong>
                          <span style="color:var(--accent-gold);">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                        </div>
                        <p style="color:var(--text-muted);">${escapeHTML(r.text)}</p>
                      </div>`
                        )
                        .join('')
                    : '<p style="font-size:0.84rem;color:var(--text-muted);">No reviews yet. Be the first to rate this dish!</p>'
                }
              </div>

              <form id="modalReviewForm" style="display:grid;gap:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <span style="font-size:0.84rem;font-weight:600;">Leave a Rating:</span>
                  <div class="star-picker" id="modalStarPicker">
                    ${[1, 2, 3, 4, 5].map((s) => `<button type="button" data-star="${s}" class="active" aria-label="Rate ${s} stars"><i class="fa-solid fa-star"></i></button>`).join('')}
                  </div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="text" id="reviewTextInput" class="form-control" placeholder="Share your taste feedback..." required>
                  <button type="submit" class="btn btn-outline btn-sm">Post</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;

    backdrop.classList.add('open');

    const updateModalPrice = () => {
      const sizeDelta = sizes[selectedSizeIndex] ? sizes[selectedSizeIndex].delta : 0;
      let addonsTotal = 0;
      backdrop.querySelectorAll('#modalAddonsList input:checked').forEach((cb) => {
        addonsTotal += Number(cb.dataset.price || 0);
      });
      const unitPrice = Math.max(0, item.price + sizeDelta + addonsTotal);
      document.getElementById('modalTotalPrice').textContent = formatPKR(unitPrice * modalQty);
      return unitPrice;
    };

    updateModalPrice();

    document.getElementById('closeFoodModalBtn').onclick = () => backdrop.classList.remove('open');

    backdrop.querySelectorAll('#modalSizeOptions .size-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        backdrop.querySelectorAll('#modalSizeOptions .size-chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedSizeIndex = Number(btn.dataset.sizeIdx);
        updateModalPrice();
      });
    });

    backdrop.querySelectorAll('#modalAddonsList input').forEach((cb) => {
      cb.addEventListener('change', updateModalPrice);
    });

    document.getElementById('modalQtyMinus').onclick = () => {
      modalQty = Math.max(1, modalQty - 1);
      document.getElementById('modalQtyValue').textContent = modalQty;
      updateModalPrice();
    };
    document.getElementById('modalQtyPlus').onclick = () => {
      modalQty = Math.min(20, modalQty + 1);
      document.getElementById('modalQtyValue').textContent = modalQty;
      updateModalPrice();
    };

    document.getElementById('modalAddToCartBtn').onclick = () => {
      if (!available) return;
      const unitPrice = updateModalPrice();
      const selectedAddons = [];
      backdrop.querySelectorAll('#modalAddonsList input:checked').forEach((cb) => {
        selectedAddons.push({
          id: cb.value,
          name: cb.dataset.name,
          price: Number(cb.dataset.price || 0)
        });
      });

      addToCart({
        itemId: item.id,
        name: item.name,
        image: item.image,
        unitPrice,
        qty: modalQty,
        size: sizes[selectedSizeIndex] ? sizes[selectedSizeIndex].label : '',
        addons: selectedAddons,
        instructions: document.getElementById('modalCookingNotes').value.trim()
      });

      backdrop.classList.remove('open');
    };

    // Interactive Rating
    backdrop.querySelectorAll('#modalStarPicker button').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStar = Number(btn.dataset.star);
        backdrop.querySelectorAll('#modalStarPicker button').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.star) <= selectedStar);
        });
      });
    });

    document.getElementById('modalReviewForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = document.getElementById('reviewTextInput').value.trim();
      if (!txt) return;
      const user = FoodHubData.getCurrentUser();
      const allReviews = FoodHubData.getReviews();
      if (!allReviews[itemId]) allReviews[itemId] = [];
      allReviews[itemId].unshift({
        author: user ? user.name : 'FoodHub Guest',
        rating: selectedStar,
        text: txt,
        date: 'Just now'
      });
      FoodHubData.saveReviews(allReviews);

      // Update average item rating slightly for realism
      const list = allReviews[itemId];
      const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
      const updatedMenu = FoodHubData.getMenu().map((m) =>
        m.id === itemId ? { ...m, rating: Number(((m.rating + avg) / 2).toFixed(1)) } : m
      );
      FoodHubData.saveMenu(updatedMenu);
      showToast('Thank you for your review!', 'success');
      openFoodModal(itemId);
    });
  }

  /** Recently Viewed Strip */
  function renderRecentlyViewedStrip() {
    const container = document.getElementById('recentlyViewedGrid');
    const section = document.getElementById('recentlyViewedSection');
    if (!container || !section) return;
    const recentIds = FoodHubData.getRecent();
    const menu = FoodHubData.getMenu();
    const items = recentIds.map((id) => menu.find((m) => m.id === id)).filter(Boolean).slice(0, 4);
    if (!items.length) {
      section.style.display = 'none';
      return;
    }
    section.style.display = 'block';
    renderFoodGrid(container, items);
  }

  /** Menu Page Controller */
  function initMenuPage() {
    const grid = document.getElementById('menuGrid');
    if (!grid) return;

    const searchInput = document.getElementById('menuSearchInput');
    const vegCheckbox = document.getElementById('vegOnlyCheckbox');
    const sortSelect = document.getElementById('menuSortSelect');
    const categoryContainer = document.getElementById('menuCategoryPills');
    const countLabel = document.getElementById('menuResultCount');

    const params = new URLSearchParams(window.location.search);
    let activeCategory = params.get('category') || 'All';

    function renderCategoryPills() {
      const categories = FoodHubData.getCategories();
      const pills = [{ name: 'All' }, ...categories];
      if (!pills.some((p) => p.name === activeCategory)) activeCategory = 'All';

      categoryContainer.innerHTML = pills
        .map(
          (cat) => `
        <button type="button" class="category-pill ${cat.name === activeCategory ? 'active' : ''}" data-cat="${escapeHTML(cat.name)}">
          ${escapeHTML(cat.name)}
        </button>`
        )
        .join('');

      categoryContainer.querySelectorAll('.category-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = btn.dataset.cat;
          renderCategoryPills();
          applyFilters();
        });
      });
    }

    function applyFilters() {
      const menu = FoodHubData.getMenu();
      const q = (searchInput.value || '').trim().toLowerCase();
      const vegOnly = vegCheckbox.checked;
      const sortBy = sortSelect.value;

      let filtered = menu.filter((item) => {
        const matchesCat = activeCategory === 'All' || item.category === activeCategory;
        const matchesVeg = !vegOnly || item.isVeg === true;
        const matchesQuery =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        return matchesCat && matchesVeg && matchesQuery;
      });

      if (sortBy === 'price-asc') filtered.sort((a, b) => a.price - b.price);
      else if (sortBy === 'price-desc') filtered.sort((a, b) => b.price - a.price);
      else if (sortBy === 'rating') filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      else filtered.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

      if (countLabel) countLabel.textContent = `Showing ${filtered.length} dish${filtered.length === 1 ? '' : 'es'}`;
      renderFoodGrid(grid, filtered);
    }

    renderSkeletonCards(grid, 6);
    setTimeout(() => {
      renderCategoryPills();
      applyFilters();
      renderRecentlyViewedStrip();
    }, 220);

    searchInput.addEventListener('input', applyFilters);
    vegCheckbox.addEventListener('change', applyFilters);
    sortSelect.addEventListener('change', applyFilters);

    global.onFoodHubMenuUpdated = () => {
      renderCategoryPills();
      applyFilters();
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMenuPage();
  });

  global.FoodHubMenu = {
    renderSkeletonCards,
    createFoodCardHTML,
    renderFoodGrid,
    toggleFavourite,
    adjustCardQty,
    quickAdd,
    openFoodModal,
    renderRecentlyViewedStrip
  };
})(window);
