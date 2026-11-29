# FoodHub – Restaurant Ordering System

A complete, responsive, commercial-grade **Restaurant Ordering System** built purely with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, **LocalStorage**, **Font Awesome**, and **Google Fonts (Poppins)** — with zero external frameworks.

---

## Project Structure

```text
FoodHub/
├── index.html          # Homepage (Hero, Categories, Best Sellers, Offers, Reviews, Hours)
├── menu.html           # Interactive Menu (Search, Filters, Sorting, Food Details Modal)
├── cart.html           # Detailed Shopping Cart & Coupon System
├── checkout.html       # Checkout (Delivery / Takeaway / Dine-in + Demo Payments)
├── confirmation.html   # Order Confirmation & Printable/Downloadable Receipt
├── tracking.html       # Live Order Tracking & Order Cancellation
├── login.html          # Customer Demo Login
├── register.html       # Customer Demo Registration
├── profile.html        # Customer Profile, Order History & Saved Favourites
├── offers.html         # Promotional Deals, Countdowns & Active Coupons
├── about.html          # About Us, Story, Hygiene Standards & Statistics
├── contact.html        # Contact Form (LocalStorage), WhatsApp Link & Location
├── admin.html          # Admin Dashboard (Overview, Charts, Orders, Menu, Settings)
├── css/
│   ├── style.css       # Core design system, themes (Light/Dark), layouts & components
│   ├── responsive.css  # Mobile, tablet & desktop media queries
│   └── admin.css       # Admin sidebar, KPI cards & chart styles
├── js/
│   ├── data.js         # Seeded menu (36 items in PKR), categories, coupons & LocalStorage API
│   ├── main.js         # Navbar, sliding cart drawer, theme toggle, toasts & confirm dialogs
│   ├── menu.js         # Menu rendering, filtering, sorting, favourites & customization modal
│   ├── cart.js         # Full cart page & coupon calculation logic
│   ├── checkout.js     # Form validation, order placement & unique Order ID generation
│   ├── tracking.js     # Order progress stepper, cancellation & receipt print/download
│   ├── auth.js         # Prototype customer login, registration & profile management
│   └── admin.js        # Admin demo login, Canvas charts & full CRUD management
├── assets/
│   ├── images/         # Local food photography + food-fallback.svg
│   └── icons/          # Brand logo & favicon SVGs
└── README.md
```

---

## How to Run the Project

1. **Using Node.js (recommended):**
   Open a terminal in the `FoodHub/` directory and run:
   ```bash
   npx serve . -l 8080
   ```
   Or using built-in Node (no packages needed):
   ```bash
   node -e "const http=require('http'),fs=require('fs'),path=require('path');const m={'.html':'text/html','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};http.createServer((req,res)=>{let p=req.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(process.cwd(),p);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end('Not found');return;}res.writeHead(200,{'Content-Type':m[path.extname(f)]||'application/octet-stream'});res.end(d);});}).listen(8080,()=>console.log('Serving http://localhost:8080'));"
   ```
2. **Using VS Code Live Server:**
   Right-click `index.html` and select **Open with Live Server**.

> **Note:** Serving over `http://localhost` ensures all pages, ES6 scripts, and shared LocalStorage work smoothly under the same origin.

---

## Demonstration Credentials & Coupon Codes

### Demo Admin Access (`admin.html`)
- **Email:** `admin@foodhub.com`
- **Password:** `Admin123`

*(Note: Demonstration access only using browser LocalStorage — not intended as production authentication.)*

### Demo Customer Access (`login.html`)
- **Email:** `sara@foodhub.com`
- **Password:** `Demo1234`
- Or register a new demo account on `register.html`.

### Active Promo Coupons
- `FOOD10` — 10% discount on orders ≥ Rs. 500
- `WEEKEND15` — 15% discount on orders ≥ Rs. 1,500
- `STUDENT20` — 20% discount on orders ≥ Rs. 800
- `FAMILY500` — Rs. 500 flat discount on orders ≥ Rs. 2,500

---

## Feature Testing Checklist

1. **Menu & Customization (`menu.html`):** Search dishes, filter by category or Vegetarian Only, sort by price/rating/popularity, click any dish to select size, extra toppings, and cooking instructions.
2. **Shopping Cart & Coupon (`cart.html` / sliding drawer):** Add/remove items, update quantities, apply `FOOD10`, verify subtotal, delivery charges, and 10% discount persist across page reloads.
3. **Checkout & Confirmation (`checkout.html`, `confirmation.html`):** Test Delivery, Takeaway, and Dine-in (with table number), place an order, print or download the receipt.
4. **Order Tracking & Admin Sync (`tracking.html`, `admin.html`):** Copy your generated Order ID, open `admin.html`, update the order status (e.g., to *Preparing Your Food* or *Out for Delivery*), and verify `tracking.html` reflects the updated stage.
5. **Admin Menu & Settings CRUD (`admin.html`):** Add/edit/delete menu items, toggle availability, add categories, create coupons, and verify changes appear immediately on `menu.html`.
6. **Dark Mode & Responsiveness:** Toggle the moon/sun icon in the navbar and resize across desktop, tablet, and mobile viewports.
