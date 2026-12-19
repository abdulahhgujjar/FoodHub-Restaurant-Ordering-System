# FoodHub REST API

All addresses start with `/api`. Request and response bodies are JSON, and errors look like `{ "message": "..." }`.

Logged-in calls send `Authorization: Bearer <token>`. The token comes from login or registration.

## Who can call what

| Mark | Who |
|---|---|
| public | anyone, logged in or not |
| optional | anyone; a logged-in user is recognised |
| customer | logged-in customer |
| admin | logged-in admin |

## Accounts

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, phone, password }`. Always creates a customer. Returns `{ token, user }`. |
| POST | `/auth/login` | public | `{ email, password }`. Returns `{ token, user }`. Limited to 20 failed tries per 15 minutes. |
| GET | `/auth/me` | logged in | The current user. |
| PATCH | `/auth/me` | logged in | `{ name, phone }`. |
| GET | `/users/customers` | admin | Customers with their order count and total spent. |

## Menu

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/categories` | public | |
| POST | `/categories` | admin | `{ name, icon }` (icon such as `fa-fish`) |
| PUT | `/categories/:id` | admin | Renaming a category also moves its dishes. |
| DELETE | `/categories/:id` | admin | Its dishes stay on the menu. |
| GET | `/menu` | public | All dishes |
| GET | `/menu/:id` | public | |
| POST | `/menu` | admin | `{ name, category, price, description, image, ingredients[], allergens[], available, isVeg, isBestSeller, sizes?, addons? }` |
| PUT | `/menu/:id` | admin | Same fields |
| PATCH | `/menu/:id/availability` | admin | `{ available: true/false }` |
| DELETE | `/menu/:id` | admin | Also deletes the dish's reviews |
| GET | `/menu/reviews` | public | `{ "<dish id>": [reviews…] }` |
| POST | `/menu/:id/reviews` | optional | `{ rating: 1–5, text }`. Updates the dish's rating. |

## Coupons and settings

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/coupons` | public | Active coupons only |
| GET | `/coupons/all` | admin | Including disabled ones |
| POST | `/coupons` | admin | `{ code, type: "percent"/"flat", value, minOrder, label }` |
| PUT | `/coupons/:code` | admin | |
| PATCH | `/coupons/:code/active` | admin | `{ active }` |
| DELETE | `/coupons/:code` | admin | |
| GET | `/settings` | public | Restaurant name, address, hours, delivery fee |
| PUT | `/settings` | admin | |

## Orders

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/orders` | optional | Body described below. Returns the order **and** its `accessKey`. |
| GET | `/orders` | admin | All orders, newest first |
| GET | `/orders/mine` | customer | |
| GET | `/orders/:orderId` | optional | Order numbers look like `FH-123456`. Only for an admin, the order's customer, or a request with `X-Order-Key: <accessKey>`. Anyone else gets 404. |
| PATCH | `/orders/:orderId/status` | admin | `{ status }`: one of `Order Placed`, `Order Confirmed`, `Preparing Your Food`, `Out for Delivery`, `Delivered`, `Cancelled` |
| PATCH | `/orders/:orderId/cancel` | optional | Same access rule as above. Customers can only cancel before cooking starts. |

The body for placing an order is:

```json
{
  "customerName": "Ayesha Khan", "phone": "0300-1234567", "email": "a@x.pk", "city": "Karachi",
  "orderType": "Delivery", "address": "House 1, Street 2",
  "tableNumber": "", "instructions": "",
  "paymentMethod": "Cash on Delivery", "couponCode": "FOOD10",
  "items": [{ "itemId": "<dish id>", "qty": 2, "size": "Medium (12\")", "addons": ["extra-cheese"], "instructions": "" }]
}
```

The body contains no prices. The server works out each line's price, the subtotal, the coupon discount, the delivery fee and the total from the database.

## Contact

| Method | Path | Who |
|---|---|---|
| POST | `/contact` | public |
| GET | `/contact` | admin |
| DELETE | `/contact/:id` | admin |

## WebSocket `/ws`

Connect to `/ws?token=<token>` when logged in, or to `/ws` as a guest. The server sends `{ "type": ..., "payload": ... }`:

| type | Sent to |
|---|---|
| `connection:ready` | the browser that just connected |
| `store:updated` `{ part }` | everyone (menu, categories, coupons, settings or reviews changed) |
| `order:created`, `order:updated` | admins, the order's customer, and browsers tracking that order |
| `contact:created` | admins |

A guest browser can ask to follow an order:

```json
{ "type": "track", "orderId": "FH-123456", "key": "<accessKey>" }
```

The server checks the key, then sends `track:ready`.
