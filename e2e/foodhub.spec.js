// System tests: real browsers against the whole running system
// (pages -> Node.js web server -> API -> MongoDB, plus WebSockets).
// Each person gets a separate browser context, like a separate computer.
const { test, expect } = require('@playwright/test');

async function newPage(browser) {
  return (await browser.newContext()).newPage();
}


async function openAdmin(browser) {
  const admin = await newPage(browser);
  await admin.goto('/admin.html');

  await admin.locator('#adminEmailInput').fill('admin@foodhub.com');
  await admin.locator('#adminPassInput').fill('Admin123');

  await admin.evaluate(() => {
    window.__adminLiveReady = false;
    document.addEventListener('foodhub:live', () => {
      window.__adminLiveReady = true;
    });
  });

  await admin.getByRole('button', {
    name: 'Sign In to Dashboard'
  }).click();

  await expect(admin.locator('#adminTopbarTitle'))
    .toHaveText('Dashboard Overview');

  await admin.waitForFunction(
    () => window.__adminLiveReady === true,
    null,
    { timeout: 15000 }
  );

  return admin;
}


async function addToCart(page, dishName) {
  await page.goto('/menu.html');
  const card = page.locator('.food-card', { hasText: dishName }).first();
  await card.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.locator('.toast', { hasText: `Added "${dishName}"` })).toBeVisible();
}

test('a guest orders with a coupon and watches the kitchen update the order live', async ({ browser }) => {
  const admin = await openAdmin(browser);
  await admin.locator('[data-admin-tab="orders"]').click();

  const guest = await newPage(browser);
  await addToCart(guest, 'FoodHub Double Smash Burger');
  await guest.goto('/cart.html');
  await guest.locator('#couponCodeInput').fill('FOOD10');
  await guest.getByRole('button', { name: 'Apply' }).click();
  await expect(guest.getByText('Coupon (FOOD10)')).toBeVisible();

  await guest.goto('/checkout.html');
  const name = `Guest ${Date.now()}`;
  await guest.locator('#coFullName').fill(name);
  await guest.locator('#coPhone').fill('0300-1234567');
  await guest.locator('#coEmail').fill('guest@example.com');
  await guest.locator('#coAddress').fill('House 12, Street 4, Clifton');
  await guest.getByRole('button', { name: 'Place Order Now' }).click();

  // Prices come from the server: 980 - 10% (98) + 150 delivery = 1,032
  await expect(guest.getByRole('heading', { name: 'Order Placed Successfully!' })).toBeVisible();
  await expect(guest.locator('#printableReceipt')).toContainText('Rs. 1,032');
  const orderId = (await guest.locator('#printableReceipt .badge-primary').innerText()).replace('Order ID: ', '').trim();
  expect(orderId).toMatch(/^FH-\d{6}$/);

  // The admin's order list gets the new order without reloading
  const row = admin.locator('tr', { hasText: orderId });
  await expect(row).toContainText(name);

  await guest.getByRole('link', { name: 'Track Live Status' }).click();
  await expect(guest.getByRole('heading', { name: `Order ${orderId}` })).toBeVisible();
  const status = guest.locator('#trackingResultRoot strong', { hasText: /Order Placed|Preparing/ }).first();
  await expect(status).toHaveText('Order Placed');

  // The kitchen starts cooking: the guest's page changes by WebSocket
  await row.locator('select').selectOption('Preparing Your Food');
  await expect(status).toHaveText('Preparing Your Food');
  await expect(guest.getByRole('button', { name: 'Cancel Order' })).toHaveCount(0);
});

test('a customer registers, orders, and the order appears in their profile', async ({ browser }) => {
  const page = await newPage(browser);
  const email = `cust${Date.now()}@example.com`;
  await page.goto('/register.html');
  await page.locator('#regName').fill('Playwright Customer');
  await page.locator('#regEmail').fill(email);
  await page.locator('#regPhone').fill('0311-2223334');
  await page.locator('#regPassword').fill('secret12');
  await page.locator('#regConfirmPassword').fill('secret12');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/profile\.html/);
  await expect(page.getByRole('heading', { name: 'Playwright Customer' })).toBeVisible();

  await addToCart(page, 'Chilled Sindhri Mango Lassi');
  await page.goto('/checkout.html');
  await expect(page.locator('#coEmail')).toHaveValue(email);
  await page.locator('[data-order-type="Takeaway"]').click();
  await page.getByRole('button', { name: 'Place Order Now' }).click();
  await expect(page.getByRole('heading', { name: 'Order Placed Successfully!' })).toBeVisible();

  await page.goto('/profile.html');
  await expect(page.getByRole('heading', { name: 'Your Order History (1)' })).toBeVisible();

  // Logging out and in again works against the server
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/login\.html/);
  await page.locator('#loginEmail').fill(email);
  await page.locator('#loginPassword').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.locator('.toast', { hasText: 'Incorrect email or password' })).toBeVisible();
  await page.locator('#loginPassword').fill('secret12');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/profile\.html/);
});

test("another browser cannot see someone else's order", async ({ browser }) => {
  const stranger = await newPage(browser);
  await stranger.goto('/tracking.html?orderId=FH-102401');
  await expect(stranger.getByRole('heading', { name: 'Order "FH-102401" Not Found' })).toBeVisible();
});

test('menu changes made by the admin appear on an open menu page at once', async ({ browser }) => {
  const visitor = await newPage(browser);
  await visitor.goto('/menu.html');
  await expect(visitor.locator('#menuResultCount')).toHaveText(/Showing \d+ dishes/);

  const admin = await openAdmin(browser);
  await admin.locator('[data-admin-tab="menu"]').click();
  await admin.getByRole('button', { name: 'Add Food Item' }).click();
  const dish = `Test Nihari ${Date.now()}`;
  await admin.locator('#itemNameInput').fill(dish);
  await admin.locator('#itemCategorySelect').selectOption('Pakistani Food');
  await admin.locator('#itemPriceInput').fill('1350');
  await admin.locator('#itemImageInput').fill('assets/images/pak-handi.jpg');
  await admin.locator('#itemDescInput').fill('Slow-cooked beef nihari with fresh naan');
  await admin.getByRole('button', { name: 'Save Food Item' }).click();
  await expect(admin.locator('tr', { hasText: dish })).toBeVisible();

  // No reload: the WebSocket tells the visitor's page to refresh the menu
  const card = visitor.locator('.food-card', { hasText: dish });
  await expect(card).toContainText('Rs. 1,350');

  await admin.locator('tr', { hasText: dish }).locator('.btn-danger').click();
  await admin.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(card).toHaveCount(0);
});

test('contact messages reach the admin inbox', async ({ browser }) => {
  const admin = await openAdmin(browser);
  await admin.locator('[data-admin-tab="customers"]').click();

  const visitor = await newPage(browser);
  await visitor.goto('/contact.html');
  const subject = `Catering ${Date.now()}`;
  await visitor.locator('#ctName').fill('Ali Hassan');
  await visitor.locator('#ctPhone').fill('0300-1234567');
  await visitor.locator('#ctEmail').fill('ali@example.com');
  await visitor.locator('#ctSubject').fill(subject);
  await visitor.locator('#ctMessage').fill('Do you cater for 50 people on Friday?');
  await visitor.getByRole('button', { name: 'Save Message' }).click();
  await expect(visitor.getByText('Message Sent!')).toBeVisible();

await expect(admin.getByText(subject)).toBeVisible({
  timeout: 15000
});
});
