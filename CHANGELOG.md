# Changelog

What each version of LA Consolacion Jewelry added or fixed, newest first.
Versions follow `major.minor.patch`: a new feature raises the middle number, fixes only raise the last one.
When a version needs a database change, its **Database** line names the file to run
(see "Updating an existing database" in the README).

## v1.11.2 (2026-12-02)

### Fixed
- Home and Shop: the page scrollbar starts under the header instead of running up beside it
  (with a mouse or touchpad the area under the header scrolls; phones are unchanged)

## v1.11.1 (2026-12-02)

### Fixed
- Walk-In: stock turns amber at 3 or fewer, the same low-stock limit as Overview and Inventory
- Customer Order details: "Cancel order" no longer breaks onto two lines on phones with large text
- Shop: no stray "·" before "Clear search" when the line wraps on phones

## v1.11.0 (2026-11-30)

### New
- Admins can print the same Order Receipt customers get, from Order details
  (walk-in sales show "Walk-in customer"; not shown on cancelled or unpaid orders)
- Inventory search: a ✕ button to clear it, and words match in any order ("ring gold")

### Fixed
- Scrolling outside an admin pop-up no longer moves the page behind it

## v1.10.0 (2026-11-30)

### New
- Emails to the customer and the shop when an order or a balance payment comes in
- Change password from My Account (with an email when it changes)
- Search on the Shop page, with category tabs restyled as pills and the search kept in the address (`?q=`)
- Low-stock warning: a Low Stock card on Overview and a Low stock filter and "Only N left" badges on Inventory
- Printable Order Receipt for customers, from Order details (print or save as PDF)

## v1.9.0 (2026-11-28)

### Changed
- Online payments use the shop's InstaPay QR instead of choosing GCash, PayMaya or GoTyme
- MariBank logo added to the InstaPay apps

**Database:** `2026-11-28-instapay.sql`

## v1.8.0 (2026-11-28)

### New
- Admin Orders: search, filters and pages
- Admin Orders: a Pickup tag, every product with its quantity, and the product type

### Fixed
- Admin Orders table columns stay in the same place for every filter

## v1.7.1 (2026-11-26)

### Fixed
- Security: 5 wrong passwords lock the login for 15 minutes, a new session id at login, and password reset links saved as a hash

**Database:** `2026-11-26-login-security.sql`

## v1.7.0 (2026-11-26)

### New
- Step-by-step "how to pay" guide and field hints on the payment step

## v1.6.1 (2026-11-25)

### Fixed
- The shipping fee is only saved when it changes
- The Confirm payment button no longer runs off the card on phones with large text

**Database:** `2026-11-25-admin-signed-out-datetime.sql`

## v1.6.0 (2026-11-25)

### New
- Courier delivery: shipping fee, paying the balance and fee online, courier and tracking number
- Shipping panel in admin Order details (fee, payment check, courier, tracking number)
- Delivery emails with the amount to pay, a pay link and the tracking number
- Database and uploads backup and restore guide in the README

### Changed
- The saved delivery address moved into its own `user_addresses` table

### Fixed
- The header no longer scrolls sideways on small phones with large text

**Database:** `2026-11-25-user-addresses-table.sql` (back up first), then `2026-11-25-delivery-tracking.sql`

## v1.5.0 (2026-11-25)

### New
- Store pickup or courier delivery at checkout, with a saved address
- My Account page with Personal info, Delivery address and Order history
- Order details as a receipt with progress steps (a sheet on phones)
- Orders are named by their item with an LCJ reference number

### Changed
- Customers can only cancel Pending orders; otherwise they contact the shop

**Database:** `2026-11-23-delivery-address.sql`

## v1.4.0 (2026-11-23)

### New
- Sales summary on the admin Overview: money received, balances to collect and best sellers

### Changed
- After-order texts and the ready email cover pickup or courier delivery (LBC)

## v1.3.2 (2026-11-21)

### Fixed
- Items go back into stock when the shop cancels an order; only finished or unpaid orders can be deleted

## v1.3.1 (2026-11-21)

### Changed
- The shop's Gmail is the admin email

### Fixed
- A warning when an order email could not be sent; reworded cancelled email

## v1.3.0 (2026-11-21)

### Changed
- Customer cart, order history, custom order preview and profile in the site navy
- Clearer checkout amounts and cart prices, prefilled mobile number, bigger tap areas

### Fixed
- Custom order phone number shown to customers and in order details
- Keyboard support for the remaining admin pop-ups

## v1.2.0 (2026-11-21)

### New
- Recording the balance paid at pickup, shown in emails and orders
- Logs as a timeline by day, with a details pop-up and a type filter
- Admin bottom bar on phones and tablets; loading placeholders on admin pages
- Login shows a "verify your email" message with a resend button

### Changed
- Redesigned admin pages: Overview, Orders, Inventory, Users, Walk-In, add and edit product
- Redesigned login and account pages, product pop-up, checkout and payment pages
- Hover effects only change color or shadow

### Fixed
- Unverified and deleted accounts can no longer log in
- Database error details go to the server log, not to customers
- Site-styled pop-ups replace browser alerts

**Database:** `2026-11-21-order-balance-payment.sql`

## v1.1.0 (2026-11-19)

### New
- Phone and tablet layouts for the home page, with a working menu and best sellers slider
- Custom site scrollbar

### Fixed
- Shop, cart, orders, profile and pop-ups fit every screen size
- Product details show the material and the real stock status

## v1.0.0 (2026-11-19)

First release: the online shop with cart and checkout (30% downpayment), custom orders, customer accounts
with email verification and password reset, and the admin pages for orders, inventory, users, walk-in sales and logs.
