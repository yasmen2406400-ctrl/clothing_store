# Software Design Document (SDD) — THREAD Clothing Management System

**Project:** THREAD — Clothing Management System  
**Phase / Term:** Phase II Design Specification · Fall 2026  
**Team Members:** Nada Hatem (`2024/05897`), Engy Sherif (`2024/05844`), Yasmen Alaa (`2024/06400`), Maya Karim (`2024/07248`), Juline Romany (`2024/05814`)  
**Runtime Stack:** HTML5 / Vanilla CSS3 / ES6+ JavaScript / PHP 8 (`strict_types=1`) / MySQL (`Clothing_store`, InnoDB) on XAMPP Apache  
**Document Version:** 2.0 (Updated to match live audited codebase & `?v=4.0` assets)

---

## Table of Contents

- [1. Introduction](#1-introduction)
- [2. Users and Roles](#2-users-and-roles)
- [3. Functional and Non-Functional Requirements](#3-functional-and-non-functional-requirements)
- [4. System Architecture and Technology Stack](#4-system-architecture-and-technology-stack)
- [5. Use Case Diagram and Use Case Descriptions](#5-use-case-diagram-and-use-case-descriptions)
- [6. Class, Sequence, and Activity Diagrams](#6-class-sequence-and-activity-diagrams)
- [7. Data Design (ERD, Schema, and Data Dictionary)](#7-data-design-erd-schema-and-data-dictionary)
- [8. UI Design and Navigation Flow](#8-ui-design-and-navigation-flow)
- [9. Design Patterns](#9-design-patterns)
- [10. Validation, Authentication, and Authorization Design](#10-validation-authentication-and-authorization-design)
- [11. Test Plan and Test Cases](#11-test-plan-and-test-cases)
- [12. Traceability Matrix & Open TODOs](#12-traceability-matrix--open-todos)

---

## 1. Introduction

### 1.1 Purpose
This Software Design Document (SDD) specifies the software architecture, module interfaces, data models, UI wireframes, security controls, design patterns, and verification traceability for the **THREAD Clothing Management System**. Every diagram, class, file path, API contract, and table documented here reflects the actual implemented system rather than abstract planned scaffolding.

### 1.2 Scope
- **In Scope:**
  - Customer storefront (`index.html`, `shop.html`, `product.html`, `occasions.html`, `touchless.html`, `cart.html`, `wishlist.html`, `checkout.html`, `order-confirmation.html`, `orders.html`, `order.html`, `track-order.html`, `account.html`, `contact.html`, `login.html`, `register.html`, `forgot-password.html`, `reset-password.html`, `about.html`, `regulations.html`, `requirements.html`, `404.html`).
  - Admin Portal (`admin/index.html`, `admin/products.html`, `admin/orders.html`, `admin/customers.html`, `admin/messages.html`).
  - PHP 8 REST API endpoints (`api/*/*.php`) and domain core (`api/Core/*.php`, `api/Core/WeatherRule/*.php`).
  - Normalized 25-table MySQL schema (`Clothing_store`, `database/schema.sql`, `database/seed.sql`).
  - External Open-Meteo Forecast & Geocoding integration, client-side TensorFlow.js MoveNet body scan (`assets/js/product.js`), MediaPipe `GestureRecognizer`, and Web Speech API confirmation (`assets/js/touchless.js`, `assets/js/checkout.js`).
- **Out of Scope / Known Limitations:**
  - Live acquiring payment gateway integration (card numbers undergo Luhn check, future expiry check, CVV check, and declined-test-card simulation `4000000000000002` -> HTTP `402`).
  - Production HTTPS/TLS certificates (`NFR-10`), automated daily database backups (`NFR-23`), SMTP email delivery (`forgot-password.php` logs to `storage/logs/password_resets.log` and returns a local simulated link), and 100-concurrent-user load testing (`NFR-05`).
  - Legacy `InstaPay / mobile wallet` payment method was deprecated for new checkout orders (`HTTP 422`), while existing historical `instapay` rows remain readable in `OrderService::formatPaymentLabel()`.

### 1.3 Project Overview & Task Distribution
THREAD connects shoppers, administrators, and automated recommendation workflows over PHP session-backed REST APIs and MySQL InnoDB storage:

| Work Package / Feature | Assigned Student | Status |
| --- | --- | --- |
| Authentication, sessions, lockout & accounts | Nada Hatem (`2024/05897`) | Implemented |
| Product catalog, images & Smart Size Finder | Engy Sherif (`2024/05844`) | Implemented |
| Shopping cart, wishlist & promo codes | Yasmen Alaa (`2024/06400`) | Implemented |
| Checkout flow, order lifecycle & tracking | Maya Karim (`2024/07248`) | Implemented |
| Admin dashboard, products, customers, size charts & wallpapers | Juline Romany (`2024/05814`) | Implemented |
| Admin Categories CRUD (`api/categories/*`) **[Post-SRS Addition]** | **TODO:** Unassigned | Implemented |
| Support Chat (`api/chat/*`, `ChatService`) **[Post-SRS Addition]** | **TODO:** Unassigned | Implemented |
| Weather-to-Wardrobe (`api/weather/*`, `WeatherRule\*`) **[Post-SRS Addition]** | **TODO:** Unassigned | Implemented |
| Shop by Occasion & Style (`api/occasions/*`, `OccasionService`) **[Post-SRS Addition]** | **TODO:** Unassigned | Implemented |
| Touchless Shopping & Voice/3s Checkout (`touchless.js`) **[Post-SRS Addition]** | **TODO:** Unassigned | Implemented |

### 1.4 Definitions and Abbreviations
| Term | Definition |
| --- | --- |
| **SRS / SDD** | Software Requirements Specification (`Copy of Copy of SRS Template.docx`) / Software Design Document |
| **PDO** | PHP Data Objects using prepared parameterized statements (`ATTR_EMULATE_PREPARES = false`) |
| **ERD** | Entity Relationship Diagram |
| **COD** | Cash on Delivery checkout payment option |
| **WMO** | World Meteorological Organization integer weather condition code returned by Open-Meteo |
| **MoveNet** | TensorFlow.js single-pose lightning keypoint model used by Smart Size Finder camera scan |
| **MediaPipe GestureRecognizer** | Client-side WASM/GPU hand landmark + gesture classifier (`@mediapipe/tasks-vision@0.10.14`) |
| **[Post-SRS Addition]** | Feature built after SRS v1.0; intentionally tracked with `ADD-*` IDs rather than invented SRS IDs |

---

## 2. Users and Roles

| Actor / Role | Identity Source | Key Capabilities | Enforcement Mechanism |
| --- | --- | --- | --- |
| **Guest / Visitor** | Unauthenticated (`sessionState = 'none'`) | Browse active catalog, search/filter shop & occasions, check Weather-to-Wardrobe, run Smart Size Finder, manage PHP session `guest_cart`, track an order by `#id + email/phone`, send standalone guest contact inquiries, log in/register/reset password. | No protected cookies required; `?all=1` on `api/products/list.php`, all `/api/orders/*` (except `track.php`), `/api/account/*`, `/api/chat/*`, `/api/wishlist/toggle.php`, and `/api/admin/*` reject guests (`401`). |
| **Customer** | `users` row (`role = 'customer'`, `status = 'active'`) | All Guest actions plus DB-backed `cart_items`, guest-cart auto-merge on login/register, promo code evaluation, `wishlist_items`, saved `user_addresses`, checkout (`cod`/`card`), order history & details, persistent 1-to-1 support chat (`conversations`/`messages`). | `Auth::requireUser($pdo)`; queries strictly filter `WHERE user_id = $uid`; `restricted` accounts are rejected on login (`403`) and terminated mid-session. |
| **Administrator** | `users` row (`role = 'admin'`, `status = 'active'`) | Admin Dashboard stats/charts, CRUD on products (including weather & occasion/style tags), categories & wallpapers, size charts, view all orders & advance/cancel status (restoring stock on cancel), view/edit/restrict customers (cannot self-restrict), view guest inquiries & reply to customer support chats. | Frontend `data-require="admin"` + CSS visibility lock until `refreshAuth()` succeeds, plus server-side `Auth::requireAdmin($pdo)` returning `403` to non-admins. |
| **Open-Meteo API** | External REST service | Provides current temperature (`°C`), WMO weather codes, and international city geocoding JSON (no API key). | Called server-side by `OpenMeteoClient` with `4s` connect / `6s` request timeout. |

---

## 3. Functional and Non-Functional Requirements

### 3.1 Core SRS Functional Requirements (`5.1`–`5.34`)
| ID | Requirement Summary | Code / Endpoint Realization |
| --- | --- | --- |
| `5.1` | Display active products with names, images, prices, stock status | `api/products/list.php`, `Catalog::listProducts`, `core.js::productCard` |
| `5.2` | Return products matching search, filter, and sorting | `assets/js/shop.js`, `core.js::matchProductSearch` |
| `5.3` | Display product details: description, sizes, colors, availability | `product.html`, `assets/js/product.js` |
| `5.4` | Validate login credentials cleanly (lockout after 5 failures) | `api/auth/login.php`, `Auth::recordFailedLogin` |
| `5.5` | Validate registration fields and prevent duplicate emails | `api/auth/register.php`, `users.uq_users_email` |
| `5.6` | Save valid changes to customer profile and shipping addresses | `api/account/profile.php`, `api/account/addresses.php` |
| `5.7` | Restrict private account/order info to owning logged-in user | `Auth::sessionState`, `api/orders/get.php`, `api/orders/list.php` |
| `5.8` | Validate product options & stock before adding to cart | `CartService::validateLine`, `api/cart/add.php` |
| `5.9` | Update cart subtotal, shipping, and total dynamically | `CartService::getCartSummary`, `api/cart/update.php`, `api/cart/remove.php` |
| `5.10` | Save and retrieve wishlist items per customer | `api/wishlist/index.php`, `api/wishlist/toggle.php` |
| `5.11` | Verify availability before moving wishlist items to cart / checkout | `assets/js/wishlist.js`, `CartService::validateLine` |
| `5.12` | Validate required shipping and payment checkout fields | `assets/js/checkout.js`, `api/orders/create.php` |
| `5.13` | Calculate order total server-side (unit prices, promos, shipping) | `api/orders/create.php`, `CartService::evaluatePromo` |
| `5.14` | Validate supported payment (`cod` or Luhn-checked `card`) before creation | `api/orders/create.php`, `OrderService::luhnValid` (`instapay` rejected `422`) |
| `5.15` | Commit order atomically (`orders`, `order_items`, `order_status_history`), decrement stock, clear cart | `api/orders/create.php` (`BEGIN` / `FOR UPDATE` / `COMMIT` or `ROLLBACK`) |
| `5.16` | Display order confirmation only after server commit | `order-confirmation.html`, `assets/js/orders.js` |
| `5.17` | Retrieve and display only orders belonging to logged-in user | `api/orders/list.php?scope=mine`, `api/orders/get.php` |
| `5.18` | Display order status timeline & tracking info | `orders.html`, `order.html`, `track-order.html`, `api/orders/track.php` |
| `5.19` | Restrict administrative portal & mutations to admin role | `Auth::requireAdmin`, `admin/*.html` |
| `5.20` | Display product, order, revenue, and customer KPIs on dashboard | `admin/index.html`, `assets/js/admin.js` |
| `5.21`–`5.23` | Create, edit, toggle active/inactive, and delete products, colors, sizes, images | `api/products/save.php`, `toggle.php`, `delete.php` |
| `5.24` | Update Smart Size Finder size chart ranges | `api/products/save-charts.php`, `size_charts*` |
| `5.25`–`5.26` | Retrieve all customer orders for admin & advance/cancel status cleanly | `api/orders/list.php?scope=all`, `api/orders/update-status.php` |
| `5.27`–`5.28` | List registered customers & update profile/status (`active`/`restricted`) | `api/admin/users.php`, `api/admin/update-user.php` |
| `5.29` | Maintain referential links between accounts, products, and orders | InnoDB FKs in `database/schema.sql` (`ON DELETE SET NULL` on `order_items.product_id`) |
| `5.30`–`5.31` | Smart Size Finder comparison via manual input or MoveNet camera scan | `assets/js/product.js`, `Catalog::sizeCharts` |
| `5.32`–`5.34` | Complete the Look matching outfits with stock checks & combined price | `assets/js/product.js` |

### 3.2 Post-SRS Added Functional Features (`[Post-SRS Addition]`)
| ID | Feature | Realization |
| --- | --- | --- |
| `ADD-FR-01` | Admin Categories CRUD & DB wallpapers (`Add`/`Rename`/`Delete` guard) | `api/categories/save.php`, `delete.php`, `wallpapers.php`, `admin/products.html` |
| `ADD-FR-02` | Persistent 1-to-1 Customer–Admin Support Chat (5s polling, unread badge, separated from guest form) | `conversations`, `messages`, `ChatService`, `api/chat/*.php`, `contact.html`, `admin/messages.html` |
| `ADD-FR-03` | Weather-to-Wardrobe (Open-Meteo live temp + WMO rain rules, strict disjoint seasons, geocoding city search, `?test_temp`) | `OpenMeteoClient`, `WeatherRecommendationService`, `WeatherRule\*`, `api/weather/*.php`, `index.html#weather` |
| `ADD-FR-04` | Shop by Occasion & Style (9 occasions, 6 styles, URL persistence, multi-facets, sort, quick-add modal) | `OccasionService`, `OccasionRepository`, `api/occasions/browse.php`, `occasions.html` |
| `ADD-FR-05` | Touchless Shopping Experience & Voice / 3s Thumbs-Up Order Confirmation | `assets/js/touchless.js`, `touchless.html`, `assets/js/checkout.js` |

### 3.3 Key Non-Functional Requirements (`NFR-*`)
| ID | Category | Implemented Behavior / Status |
| --- | --- | --- |
| `NFR-01`–`NFR-04` | Performance | Responsive single-request JSON APIs (`~30ms–100ms` local), MoveNet lightning model, `32 ms` capped gesture inference interval |
| `NFR-05` | Concurrency | **TODO:** Support for 100 concurrent users under 3s has not been load-tested |
| `NFR-06`–`NFR-09` | Security | Server session cookies (`HttpOnly`, `SameSite=Lax`), `Auth::requireAdmin`, `PASSWORD_BCRYPT`, PDO prepared statements & server validation |
| `NFR-10` | Transport Security | **TODO:** Local XAMPP deployment uses HTTP (`http://localhost/thread/`); HTTPS not configured locally |
| `NFR-11`–`NFR-12` | Access & Session Control | Owner filtering `user_id = ?`; 30-min inactivity expiry; cookie expiration on logout |
| `NFR-13`–`NFR-18`, `NFR-29`–`NFR-31` | Usability & Compatibility | Unified sticky header + side drawer, inline `.field .err` feedback, responsive grid CSS down to `360px` |
| `NFR-19`–`NFR-22` | Reliability | `BEGIN` + `FOR UPDATE` row locking prevents overselling; friendly weather/API fallback messages |
| `NFR-23` | Backup | **TODO:** Automated daily MySQL backups are not configured |
| `NFR-34`–`NFR-41` | Smart Size Finder & Look | On-device MoveNet scan privacy (`getUserMedia` never uploaded), camera fallback to manual inputs, live price sync |

---

## 4. System Architecture and Technology Stack

THREAD uses a **three-tier web architecture** deployed under XAMPP Apache + PHP 8 + MySQL 8/MariaDB:

1. **Presentation Tier (Browser):** Static semantic `.html` pages paired with modular page scripts (`assets/js/*.js?v=4.0`), shared client state/fetch layer (`core.js`), MediaPipe `GestureRecognizer` + Web Speech API (`touchless.js`, `checkout.js`), and TensorFlow.js MoveNet (`product.js`).
2. **Application & API Tier (PHP 8 REST Endpoints + Domain Core):** Procedural endpoint controllers (`api/*/*.php`) handle HTTP method checks, JSON parsing (`Response::readJsonBody`), and auth enforcement (`Auth::requireUser`/`requireAdmin`), delegating business rules to classes under `api/Core/`.
3. **Data & External Integration Tier:** MySQL InnoDB (`Clothing_store`, 25 normalized tables accessed via `Thread\Core\Database` Singleton PDO) plus outbound HTTPS calls via `OpenMeteoClient`.

```mermaid
flowchart TB
  subgraph Client["Client Tier (Browser)"]
    UI["Storefront & Admin UI\n(*.html, admin/*.html, style.css)"]
    JS["CMS Core & Page Scripts\n(core.js, shop.js, checkout.js, admin.js)"]
    ML["On-Device AI & Speech\n(touchless.js MediaPipe, MoveNet, Web Speech)"]
  end

  subgraph Server["Application Tier (Apache + PHP 8)"]
    API["REST Endpoints\n(api/auth, account, products, categories,\ncart, wishlist, orders, chat, weather, occasions)"]
    Core["Domain Services & Repositories\n(Auth, Catalog, CartService, OrderService,\nChatService, OccasionService, WeatherRecommendationService)"]
    Strat["Strategy Rules & Client Adapter\n(WeatherRuleStrategy implementations,\nOpenMeteoClient)"]
  end

  subgraph Data["Data & External Tier"]
    DB[("MySQL Server (InnoDB)\nDatabase: Clothing_store · 25 tables")]
    Meteo["Open-Meteo APIs\n(Forecast & Geocoding JSON)"]
  end

  UI --> JS
  ML --> JS
  JS -- "HTTPS / HTTP JSON fetch\n(Same-origin Cookie: THREAD_SESS)" --> API
  API --> Core
  Core --> Strat
  Core -- "PDO Prepared Statements\n(Singleton Database::getConnection)" --> DB
  Strat -- "cURL / HTTP GET (4s/6s timeout)" --> Meteo
```

---

## 5. Use Case Diagram and Use Case Descriptions

```mermaid
flowchart LR
  Guest(["Guest / Visitor"])
  Customer(["Customer"])
  Admin(["Administrator"])
  Meteo(["Open-Meteo API"])

  Customer -- "inherits" --> Guest

  subgraph SYS["THREAD Clothing Management System"]
    UC01(["UC-01: Browse & Search Catalog"])
    UC02(["UC-02: View Details & Complete Look"])
    UC03(["UC-03: Smart Size Finder"])
    UC04(["UC-04: Submit Guest Contact"])
    UC05(["UC-05: Track Order Publicly"])
    UC06(["UC-06: Auth, Profile & Addresses"])
    UC07(["UC-07: Cart, Wishlist & Promos"])
    UC08(["UC-08: Checkout & Place Order"])
    UC09(["UC-09: View My Orders & History"])
    UC10(["UC-10: Manage Products & Tags"])
    UC11(["UC-11: Manage Categories & Charts"])
    UC12(["UC-12: Manage Orders & Customers"])
    ADD01(["ADD-01: Weather-to-Wardrobe"])
    ADD02(["ADD-02: Shop by Occasion & Style"])
    ADD03(["ADD-03: Support Chat Thread"])
    ADD04(["ADD-04: Touchless & Voice Shopping"])
  end

  Guest --- UC01
  Guest --- UC02
  Guest --- UC03
  Guest --- UC04
  Guest --- UC05
  Guest --- ADD02

  Customer --- UC06
  Customer --- UC07
  Customer --- UC08
  Customer --- UC09
  Customer --- ADD01
  Customer --- ADD03
  Customer --- ADD04

  UC08 -. "<<include>>" .-> UC07
  ADD04 -. "<<extend>>" .-> UC08

  Admin --- UC10
  Admin --- UC11
  Admin --- UC12
  Admin --- ADD03
  ADD01 --- Meteo
```

### Key Use Case Descriptions

#### UC-08: Checkout & Place Order (including Touchless Voice / 3s Thumbs-Up)
- **Primary Actor:** Authenticated Customer (`Customer`).
- **Preconditions:** Valid PHP session (`THREAD_SESS`); `cart_items` has `>= 1` active, available item within `product_sizes.stock`.
- **Trigger:** Customer opens `checkout.html` and activates `#placeBtn` via pointer or Touchless Pinch.
- **Main Success Flow:**
  1. `checkout.js` renders live cart totals, pre-selects default address (`user_addresses.is_default = 1`) and `Cash on delivery` (`cod`).
  2. Client validates shipping fields and card Luhn/future-expiry/CVV (when `card` selected).
  3. If Touchless is active (`window.ThreadTouchless.isActive()`), `openTouchlessConfirmModal()` displays full order summary and starts Web Speech listening for `"Confirm my order"` (`15s` timer + auto-restart on pause), or `3s` Thumbs Up fallback.
  4. `checkout.js` submits single-flight `POST api/orders/create.php`.
  5. Backend enforces `Auth::requireUser()`, rejects `instapay` / non-`cod|card` (`422`), begins PDO transaction, locks `cart_items` and `product_sizes` rows (`FOR UPDATE`), computes unit prices (`Catalog::unitPrice`) and promo discounts (`CartService::evaluatePromo`), inserts `orders`, `order_items`, and initial `Pending` row in `order_status_history`, decrements stock (`AND stock >= qty`), clears `cart_items`, commits, and returns HTTP `201`.
  6. Browser redirects to `order-confirmation.html?id=<order_id>`.
- **Alternative / Exception Flows:**
  - *A1 (`422`):* Rejected `instapay` or malformed address/card -> no DB changes, `#formError` displays message.
  - *A2 (`402`):* Test declined card `4000000000000002` -> rejected with card declined notice; no order saved.
  - *A3 (`409`):* Insufficient stock or deactivated product/color -> `ROLLBACK`; user stays on checkout cleanly.
  - *A4:* Voice permission denied / timeout -> UI switches cleanly to 3-second Thumbs Up hold or `Retry voice` / `Cancel` modal buttons.
- **Postconditions:** Order + items + history committed; stock reduced; user cart & session promo cleared.

#### ADD-01: Weather-to-Wardrobe
- **Primary Actor:** Customer / Guest, Open-Meteo API.
- **Flow:** Reads remembered location (`localStorage.thread_weather_location`) or prompts `navigator.geolocation` (defaulting to Cairo). Calls `GET api/weather/recommendations.php`. `WeatherRecommendationService` fetches Open-Meteo weather (`OpenMeteoClient`), selects first matching `WeatherRuleStrategy` (`Rain` WMO override -> `Hot >= 28°C` -> `Cold < 18°C` -> `Mild 18–27°C`), filters active in-stock products (`WeatherRepository`), and returns strictly matching picks (no backfill for Hot/Cold/Mild; Rain falls back to non-waterproof outerwear with an explicit notice).
- **Exception Flow:** If Open-Meteo fails, returns `{ ok: false, error: ... }` and `home.js` displays retry card while the rest of `index.html` operates normally.

#### ADD-03: Persistent Customer–Admin Support Chat
- **Primary Actors:** Customer, Administrator.
- **Flow:** Logged-in customers open `contact.html`, triggering `GET api/chat/my.php` (plus 5s `setInterval` polling). Sending calls `POST api/chat/send.php` -> `ChatService::getOrCreateConversation()` uses `INSERT IGNORE` on `conversations (UNIQUE user_id)` so every customer keeps one permanent thread. Admins view unread counts + guest `contact_messages` on `admin/messages.html` via `api/chat/admin-list.php` and reply via `api/chat/reply.php`.

---

## 6. Class, Sequence, and Activity Diagrams

### 6.1 Design Class Diagram (PHP Core Domain)
```mermaid
classDiagram
  class Database {
    -static ?PDO $instance
    -__construct()
    +getConnection(?array config) PDO
    +resetConnection() void
  }

  class Auth {
    -const LOCK_THRESHOLD = 5
    -const LOCK_SECONDS = 30
    -const MAX_PASSWORD_LEN = 128
    +startSession() void
    +sessionState(PDO pdo) array
    +requireUser(PDO pdo, string msg) array
    +requireAdmin(PDO pdo) array
    +loginSession(array userRow) void
    +logoutSession() void
    +passwordIssues(string password) array
    +normalizePhone(string phone) string
    +isValidPhone(string phone) bool
    +recordFailedLogin(PDO pdo, int uid, int attempts) void
    +validateResetToken(PDO pdo, string token, bool forUpdate) array
    +summaryPayload(array row) array
  }

  class Catalog {
    +listProducts(PDO pdo, bool onlyActive) array
    +getProductById(PDO pdo, int productId) ?array
    -hydrateProducts(PDO pdo, array rows) array
    +listCategories(PDO pdo) array
    +slugify(string name) string
    +isValidImageUrl(string url) bool
    +categoryWallpapers(PDO pdo) array
    +sizeCharts(PDO pdo) array
    +unitPrice(float price, ?float salePrice) float
  }

  class CartService {
    +const MAX_QTY = 10
    +validateLine(PDO pdo, int pid, string color, string size, int qty) array
    +addItem(PDO pdo, ?int uid, int pid, string color, string size, int qty) array
    +mergeGuestCart(PDO pdo, int uid) void
    +getCartSummary(PDO pdo, ?int uid) array
    +evaluatePromo(PDO pdo, string code, float subtotal) array
  }

  class OrderService {
    +const STATUSES
    +nextStatuses(string status) array
    +formatPaymentLabel(string method, ?string last4) string
    +hydrateOrders(PDO pdo, array rows) array
    +getById(PDO pdo, int orderId, ?int uid) ?array
    +luhnValid(string digits) bool
  }

  class ChatService {
    +const MAX_MESSAGE_LEN = 2000
    +requireUser(PDO pdo) array
    +requireAdmin(PDO pdo) array
    +validateBody(string body) ?string
    +getOrCreateConversation(PDO pdo, int uid) int
    +fetchMessages(PDO pdo, int convId) array
  }

  class WeatherProviderInterface {
    <<interface>>
    +getCurrentWeather(float lat, float lon) array
  }
  class OpenMeteoClient {
    -const WMO_LABELS
    +getCurrentWeather(float lat, float lon) array
    +searchCities(string query) array
  }
  class ProductWeatherRepositoryInterface {
    <<interface>>
    +getActiveInStockProducts() array
  }
  class WeatherRepository {
    -PDO $pdo
    +getActiveInStockProducts() array
    +resolveCity(?string key) array
    +listCities() array
  }
  class WeatherRecommendationService {
    -WeatherProviderInterface $provider
    -ProductWeatherRepositoryInterface $repository
    -WeatherRuleStrategy[] $strategies
    +recommendForCity(?string cityKey) array
    +recommendForCoordinates(float lat, float lon, string label, ?string key) array
  }
  class WeatherRuleStrategy {
    <<interface>>
    +name() string
    +label() string
    +supports(float tempC, int code) bool
    +select(array inStockProducts) array
  }
  class RainWeatherStrategy
  class HotWeatherStrategy
  class ColdWeatherStrategy
  class MildWeatherStrategy

  class OccasionRepositoryInterface {
    <<interface>>
    +listOccasions() array
    +listStyles() array
    +getAllActiveProducts() array
    +getActiveProductsByOccasion(string slug) array
    +getActiveProductsByStyle(string slug) array
  }
  class OccasionRepository {
    -PDO $pdo
  }
  class OccasionService {
    -OccasionRepositoryInterface $repo
    +browse(array params) array
  }

  ChatService ..> Auth : delegates auth
  WeatherProviderInterface <|.. OpenMeteoClient
  ProductWeatherRepositoryInterface <|.. WeatherRepository
  WeatherRepository ..> Catalog : loads active items
  WeatherRecommendationService --> WeatherProviderInterface
  WeatherRecommendationService --> ProductWeatherRepositoryInterface
  WeatherRecommendationService o-- "1..*" WeatherRuleStrategy
  WeatherRuleStrategy <|.. RainWeatherStrategy
  WeatherRuleStrategy <|.. HotWeatherStrategy
  WeatherRuleStrategy <|.. ColdWeatherStrategy
  WeatherRuleStrategy <|.. MildWeatherStrategy
  OccasionRepositoryInterface <|.. OccasionRepository
  OccasionRepository ..> Catalog
  OccasionService --> OccasionRepositoryInterface
```

### 6.2 Sequence Diagram 1 — Transactional Order Placement (with Failure Paths)
```mermaid
sequenceDiagram
  actor C as Customer Browser
  participant J as checkout.js / touchless.js
  participant API as api/orders/create.php
  participant AC as Auth / CartService / OrderService
  participant DB as MySQL PDO (Clothing_store)

  C->>J: Activate Place Order
  alt Touchless active
    J->>C: Open Summary Modal (Voice / 3s Thumbs-Up)
    C->>J: Say "Confirm my order" OR hold Thumbs-Up 3s
  end
  J->>API: POST JSON {payment_method, address_id/address, card, promo_code}
  API->>AC: Auth::requireUser(pdo)
  alt Unauthenticated or restricted
    AC-->>API: terminates HTTP 401
  end
  API->>API: Validate payment_method in [cod, card]
  alt instapay or invalid card
    API-->>J: HTTP 422 / 402 error (no DB write)
  end
  API->>DB: BEGIN TRANSACTION
  API->>DB: SELECT cart_items JOIN products FOR UPDATE
  API->>DB: SELECT stock FROM product_sizes FOR UPDATE
  alt Cart empty or stock insufficient or inactive
    API->>DB: ROLLBACK
    API-->>J: HTTP 400 / 409 error
  else Stock sufficient
    API->>AC: Catalog::unitPrice() & CartService::evaluatePromo()
    API->>DB: INSERT orders, order_items, order_status_history
    API->>DB: UPDATE product_sizes SET stock = stock - qty
    API->>DB: DELETE FROM cart_items WHERE user_id = ?
    API->>DB: COMMIT
    API-->>J: HTTP 201 {ok: true, order}
    J->>C: Redirect order-confirmation.html?id=XXXX
  end
```

### 6.3 Sequence Diagram 2 — Customer Login & Guest Cart Merge
```mermaid
sequenceDiagram
  actor U as Visitor
  participant JS as auth.js / core.js
  participant API as api/auth/login.php
  participant Auth as Auth & CartService
  participant DB as MySQL (users, cart_items)

  U->>JS: Submit email & password
  JS->>API: POST {email, password}
  API->>DB: SELECT user + failed_login_attempts + lock_remaining
  alt lock_remaining > 0
    API-->>JS: HTTP 429 "Try again in N seconds"
  else Invalid credentials
    API->>Auth: recordFailedLogin (5 fails -> 30s lock)
    API-->>JS: HTTP 401 "Incorrect email or password"
  else Status = restricted
    API-->>JS: HTTP 403 "Account restricted"
  else Verified
    API->>DB: Reset failed_login_attempts = 0
    API->>Auth: loginSession() -> session_regenerate_id(true)
    API->>Auth: mergeGuestCart(pdo, userId)
    Auth->>DB: INSERT/UPDATE cart_items cleanly
    API-->>JS: HTTP 200 {ok: true, user}
  end
```

### 6.4 Activity Diagram 1 — Checkout & Touchless Confirmation Workflow
```mermaid
flowchart TD
  Start([Start on checkout.html]) --> Pre["Pre-fill default address & COD"]
  Pre --> Val{"Client form & card valid?"}
  Val -- "No" --> Fix["Highlight invalid fields & focus first error"]
  Fix --> Val
  Val -- "Yes" --> TL{"Touchless controller active?"}
  TL -- "No" --> Submit["POST api/orders/create.php"]
  TL -- "Yes" --> Modal["Open Confirmation Modal + Start Voice (15s)"]
  Modal --> Confirm{"Confirmed once via Voice\nor 3s Thumbs Up?"}
  Confirm -- "Cancel" --> EndCancel([Return to checkout.html])
  Confirm -- "Yes (single-flight lock)" --> Submit
  Submit --> Tx["Begin Tx + FOR UPDATE Stock Lock"]
  Tx --> Ok{"Session, Payment & Stock Valid?"}
  Ok -- "No" --> RB["ROLLBACK + Show HTTP 401/402/409/422"] --> EndCancel
  Ok -- "Yes" --> Commit["INSERT order/items/history, deduct stock, clear cart, COMMIT"]
  Commit --> Redirect["Redirect order-confirmation.html?id=XXXX"] --> Done([End])
```

### 6.5 Activity Diagram 2 — Improved Touchless Gesture Pipeline (`assets/js/touchless.js`)
```mermaid
flowchart TD
  Frame([Animation Frame / Ready Video]) --> Light["Sample 48x36 Canvas Luma & StdDev"]
  Light --> Hand{"Landmarks detected?"}
  Hand -- "No" --> Grace{"Active Hold within\n320ms Grace?"}
  Grace -- "Yes" --> KeepHold["Keep hold timer + Show Recovering status"] --> Frame
  Grace -- "No" --> Reset["Reset holds & after 3s warn No hand detected"] --> Frame
  Hand -- "Yes" --> Scale["Compute Hand Scale & Score >= 0.52 Filter"]
  Scale --> PinchCheck["Normalized Pinch Ratio (enter < 0.36 / exit > 0.48)"]
  PinchCheck --> Pointer{"Pointing_Up or Pinch?"}
  Pointer -- "Yes" --> Move["Map [0.10..0.90] + Adaptive EMA Pointer"]
  Pointer -- "No" --> SwipeCheck
  Move --> SwipeCheck
  SwipeCheck --> Palm{"Open_Palm & not Pinch?"}
  Palm -- "Yes" --> Scroll["Continuous Dead-Zone + EMA + +/-85px Scroll / Swipe Velocity"] --> Frame
  Palm -- "No" --> Hold["Accumulate 1s Hold (or 3s Checkout Confirm) + 140ms anti-flicker"]
  Hold --> Cooldown{"Elapsed >= Required Hold\nand Not in Cooldown?"}
  Cooldown -- "Yes" --> Safe{"Safe target (not delete/auto-submit)?"}
  Safe -- "Yes" --> Fire["Execute Action + Flash Badge + Start 1150ms Cooldown"] --> Frame
  Safe -- "No" --> Block["Safety Lock Toast"] --> Frame
  Cooldown -- "No" --> Frame
```

---

## 7. Data Design (ERD, Schema, and Data Dictionary)

### 7.1 Entity Relationship Diagram (25 Tables in `Clothing_store`)
```mermaid
erDiagram
  users ||--o{ user_addresses : "has"
  users ||--o{ password_resets : "requests"
  users ||--o{ cart_items : "holds"
  users ||--o{ wishlist_items : "saves"
  users ||--o{ orders : "places"
  users ||--o| conversations : "owns 1 permanent"
  users ||--o{ messages : "sends"

  categories ||--o{ products : "categorizes"
  size_charts ||--o{ categories : "default chart"
  size_charts ||--o{ products : "size chart"
  size_charts ||--|{ size_chart_rows : "defines rows"
  size_chart_rows ||--|{ size_chart_ranges : "defines cm bounds"

  products ||--|{ product_colors : "has colors"
  products ||--o{ product_images : "has images"
  products ||--|{ product_sizes : "has stock"
  products ||--o| product_weather_tags : "weather tag"
  products ||--o{ cart_items : "referenced in"
  products ||--o{ wishlist_items : "saved in"
  products |o--o{ order_items : "snapshot (SET NULL)"

  product_colors ||--o{ cart_items : "color variant"
  promo_codes |o--o{ orders : "discounts"
  orders ||--|{ order_items : "contains"
  orders ||--|{ order_status_history : "logs"
  conversations ||--o{ messages : "contains"
  occasions ||--o{ product_occasions : "maps"
  products ||--o{ product_occasions : "tagged for"
  styles ||--o{ product_styles : "maps"
  products ||--o{ product_styles : "styled as"
```

### 7.2 Complete Schema Data Dictionary (Verified from `database/schema.sql`)

#### Group A: Users & Authentication (`users`, `user_addresses`, `password_resets`)
| Table | Column | Type & Nullability | Keys / Constraints / Default |
| --- | --- | --- | --- |
| `users` | `id` | `INT UNSIGNED NOT NULL` | `PRIMARY KEY AUTO_INCREMENT` |
| | `name` | `VARCHAR(120) NOT NULL` | Full name |
| | `email` | `VARCHAR(190) NOT NULL` | `UNIQUE uq_users_email` |
| | `phone` | `VARCHAR(20) NOT NULL` | `INDEX idx_users_phone` |
| | `password_hash` | `VARCHAR(255) NOT NULL` | bcrypt hash |
| | `role` | `ENUM('customer','admin') NOT NULL` | `DEFAULT 'customer'`, `IDX idx_users_role_status` |
| | `status` | `ENUM('active','restricted') NOT NULL` | `DEFAULT 'active'`, `IDX idx_users_role_status` |
| | `failed_login_attempts` | `TINYINT UNSIGNED NOT NULL` | `DEFAULT 0` |
| | `locked_until` | `DATETIME NULL` | `DEFAULT NULL` |
| | `created_at`, `updated_at` | `DATETIME`, `TIMESTAMP` | Current timestamp defaults |
| `user_addresses` | `id` | `INT UNSIGNED NOT NULL` | `PRIMARY KEY AUTO_INCREMENT` |
| | `user_id` | `INT UNSIGNED NOT NULL` | `FK -> users(id) ON DELETE CASCADE` |
| | `label` | `VARCHAR(60) NOT NULL` | e.g., `Home`, `Work` |
| | `recipient_name` | `VARCHAR(120) NOT NULL` | — |
| | `phone` | `VARCHAR(20) NOT NULL` | — |
| | `street_line` | `VARCHAR(255) NOT NULL` | — |
| | `city` | `VARCHAR(100) NOT NULL` | — |
| | `is_default` | `TINYINT(1) NOT NULL` | `DEFAULT 0`, `IDX (user_id, is_default)` |
| | `created_at` | `TIMESTAMP NOT NULL` | `DEFAULT CURRENT_TIMESTAMP` |
| `password_resets` | `id` | `INT UNSIGNED NOT NULL` | `PRIMARY KEY AUTO_INCREMENT` |
| | `user_id` | `INT UNSIGNED NOT NULL` | `FK -> users(id) ON DELETE CASCADE` |
| | `token_hash` | `CHAR(64) NOT NULL` | `UNIQUE uq_password_resets_token` (SHA-256) |
| | `expires_at`, `used_at`, `created_at` | `DATETIME`, `DATETIME NULL`, `TIMESTAMP` | 30-min expiry, `IDX (user_id, expires_at)` |

#### Group B: Catalog, Categories & Size Charts
| Table | Columns (Types, Keys & Constraints) |
| --- | --- |
| `size_charts` | `group_key` `VARCHAR(30) PK`; `label` `VARCHAR(120) NOT NULL` |
| `size_chart_rows` | `id` `INT UNSIGNED PK AI`; `group_key` `VARCHAR(30) FK -> size_charts(group_key) CASCADE`; `size_label` `VARCHAR(20) NOT NULL` (`UQ (group_key, size_label)`); `sort_order` `TINYINT UNSIGNED DEFAULT 0` |
| `size_chart_ranges` | `id` `INT UNSIGNED PK AI`; `row_id` `INT UNSIGNED FK -> size_chart_rows(id) CASCADE`; `field_key` `ENUM('chest','waist','hips','foot')` (`UQ (row_id, field_key)`); `min_cm` `DECIMAL(5,1)`; `max_cm` `DECIMAL(5,1)` (`CHECK min_cm >= 0 AND max_cm > min_cm`) |
| `categories` | `id` `INT UNSIGNED PK AI`; `name` `VARCHAR(60) UQ`; `slug` `VARCHAR(60) UQ`; `size_group` `VARCHAR(30) FK -> size_charts(group_key) RESTRICT DEFAULT 'tops'`; `wallpaper_url` `VARCHAR(500)`; `default_wallpaper_url` `VARCHAR(500)`; `sort_order` `TINYINT UNSIGNED`; `updated_at` `TIMESTAMP` |
| `products` | `id` `INT UNSIGNED PK AI`; `category_id` `INT UNSIGNED FK -> categories(id) RESTRICT`; `name` `VARCHAR(160)`; `type_slug` `VARCHAR(40) DEFAULT 'tee'`; `size_group` `VARCHAR(30) FK -> size_charts(group_key) RESTRICT`; `price` `DECIMAL(10,2) CHECK > 0`; `sale_price` `DECIMAL(10,2) NULL CHECK (NULL OR (> 0 AND < price))`; `style` `ENUM('casual','smart','street','formal')`; `occasion` `ENUM('everyday','work','party')`; `description` `TEXT`; `is_featured` `TINYINT(1)`; `is_active` `TINYINT(1)`; `added_at` `DATE`; `created_at`, `updated_at` |
| `product_colors` | `id` `INT UNSIGNED PK AI`; `product_id` `INT UNSIGNED FK -> products(id) CASCADE`; `name` `VARCHAR(60)` (`UQ (product_id, name)`); `hex` `CHAR(7)`; `image_url` `VARCHAR(500) NULL`; `is_unavailable` `TINYINT(1)`; `sort_order` `TINYINT UNSIGNED` |
| `product_images` | `id` `INT UNSIGNED PK AI`; `product_id` `INT UNSIGNED FK -> products(id) CASCADE`; `image_url` `VARCHAR(500)`; `is_main` `TINYINT(1)`; `sort_order` `TINYINT UNSIGNED` |
| `product_sizes` | `id` `INT UNSIGNED PK AI`; `product_id` `INT UNSIGNED FK -> products(id) CASCADE`; `size_label` `VARCHAR(20)` (`UQ (product_id, size_label)`); `stock` `INT UNSIGNED DEFAULT 0`; `sort_order` `TINYINT UNSIGNED` |

#### Group C: Shopping, Orders & Promotions
| Table | Columns (Types, Keys & Constraints) |
| --- | --- |
| `cart_items` | `id` `INT UNSIGNED PK AI`; `user_id` `FK -> users(id) CASCADE`; `product_id` `FK -> products(id) CASCADE`; `product_color_id` `FK -> product_colors(id) CASCADE`; `size_label` `VARCHAR(20)` (`UQ (user_id, product_id, product_color_id, size_label)`); `quantity` `TINYINT UNSIGNED CHECK (1..10)`; `updated_at` `TIMESTAMP` |
| `wishlist_items` | `user_id` `FK -> users(id) CASCADE`, `product_id` `FK -> products(id) CASCADE` (`PRIMARY KEY (user_id, product_id)`); `created_at` `TIMESTAMP` |
| `promo_codes` | `code` `VARCHAR(32) PK`; `discount_pct` `TINYINT UNSIGNED CHECK (1..100)`; `min_subtotal` `DECIMAL(10,2) CHECK >= 0`; `label` `VARCHAR(120)`; `is_active` `TINYINT(1)` |
| `orders` | `id` `INT UNSIGNED PK AI (AUTO_INCREMENT=1001)`; `user_id` `FK -> users(id) RESTRICT`; `customer_email` `VARCHAR(190)`; `shipping_name` `VARCHAR(120)`; `shipping_phone` `VARCHAR(20)`; `shipping_line` `VARCHAR(255)`; `shipping_city` `VARCHAR(100)`; `payment_method` `ENUM('cod','card','instapay')`; `card_last4` `CHAR(4) NULL`; `promo_code` `VARCHAR(32) NULL FK -> promo_codes(code) SET NULL`; `subtotal`, `discount_amount`, `shipping_fee`, `total` `DECIMAL(10,2) CHECK >= 0`; `status` `ENUM('Pending','Processing','Shipped','Out for delivery','Delivered','Cancelled')`; `carrier`, `tracking_no` `VARCHAR(80) NULL`; `placed_at` `DATETIME` |
| `order_items` | `id` `INT UNSIGNED PK AI`; `order_id` `FK -> orders(id) CASCADE`; `product_id` `INT UNSIGNED NULL FK -> products(id) SET NULL`; `product_name` `VARCHAR(160)`; `product_type` `VARCHAR(40)`; `color_name` `VARCHAR(60)`; `color_hex` `CHAR(7)`; `image_url` `VARCHAR(500) NULL`; `size_label` `VARCHAR(20)`; `quantity` `INT UNSIGNED CHECK >= 1`; `unit_price_paid` `DECIMAL(10,2) CHECK > 0` |
| `order_status_history` | `id` `INT UNSIGNED PK AI`; `order_id` `FK -> orders(id) CASCADE`; `status` `ENUM('Pending','Processing','Shipped','Out for delivery','Delivered','Cancelled')`; `note` `VARCHAR(255) NULL`; `changed_at` `DATETIME` |

#### Group D: Support Chat, Weather Tags & Occasion/Style Mappings
| Table | Columns (Types, Keys & Constraints) |
| --- | --- |
| `contact_messages` | `id` `INT UNSIGNED PK AI`; `name` `VARCHAR(120)`; `email` `VARCHAR(190)`; `topic` `VARCHAR(80)`; `order_number` `VARCHAR(30) NULL`; `message` `TEXT`; `created_at` `TIMESTAMP` |
| `conversations` | `id` `INT UNSIGNED PK AI`; `user_id` `INT UNSIGNED UNIQUE uq_conversations_user FK -> users(id) CASCADE`; `created_at` `DATETIME`; `updated_at` `TIMESTAMP` |
| `messages` | `id` `INT UNSIGNED PK AI`; `conversation_id` `FK -> conversations(id) CASCADE`; `sender_role` `ENUM('customer','admin')`; `sender_user_id` `INT UNSIGNED NULL FK -> users(id) SET NULL`; `topic` `VARCHAR(80) NULL`; `order_number` `VARCHAR(30) NULL`; `body` `TEXT`; `is_read` `TINYINT(1) DEFAULT 0`; `created_at` `DATETIME` |
| `product_weather_tags` | `product_id` `INT UNSIGNED PK FK -> products(id) CASCADE`; `weather_suitability` `ENUM('hot','mild','cold','all') DEFAULT 'all'`; `is_waterproof` `TINYINT(1) DEFAULT 0`; `updated_at` `TIMESTAMP` |
| `occasions` / `styles` | `id` `INT UNSIGNED PK AI`; `slug` `VARCHAR(50) UQ`; `name` `VARCHAR(80)`; `description` `VARCHAR(255)`; `sort_order` `TINYINT UNSIGNED` |
| `product_occasions` | `product_id` `FK -> products(id) CASCADE`, `occasion_id` `FK -> occasions(id) CASCADE` (`PRIMARY KEY (product_id, occasion_id)`) |
| `product_styles` | `product_id` `FK -> products(id) CASCADE`, `style_id` `FK -> styles(id) CASCADE` (`PRIMARY KEY (product_id, style_id)`) |

---

## 8. UI Design and Navigation Flow

### 8.1 Navigation Flow Diagram
```mermaid
flowchart LR
  Home["index.html\nHome + Weather"] --> Shop["shop.html\nCatalog Filters"]
  Home --> Side["Side Drawer Menu\n(Occasions, Weather, Touchless,\nRegulations, About, Contact)"]
  Home --> Wish["wishlist.html"]
  Home --> Cart["cart.html"]
  Home --> Auth["login.html / register.html"]

  Side --> Occ["occasions.html"]
  Side --> TL["touchless.html"]
  Side --> Contact["contact.html\n(Chat / Guest Form)"]
  Side --> Track["track-order.html"]

  Shop --> Prod["product.html?id=X\n(+ Smart Size Finder &\nComplete the Look)"]
  Occ --> Prod
  Wish --> Prod
  Prod --> Cart

  Auth --> Forgot["forgot-password.html"] --> Reset["reset-password.html"]
  Auth --> Account["account.html\n(Profile, Addresses, Password)"]
  Account --> Orders["orders.html"] --> Order["order.html?id=XXXX"]

  Cart --> Checkout["checkout.html\n(+ Touchless Modal)"] --> Conf["order-confirmation.html?id=XXXX"] --> Order

  Auth -- "role === 'admin'" --> AdmDash["admin/index.html\nDashboard"]
  AdmDash --> AdmProd["admin/products.html\n(+ Categories & Size Charts)"]
  AdmDash --> AdmOrd["admin/orders.html"]
  AdmDash --> AdmCust["admin/customers.html"]
  AdmDash --> AdmMsg["admin/messages.html"]
```

### 8.2 Screen Wireframes

#### Storefront Screens (`*.html`)
1. **`index.html` (Home & Weather-to-Wardrobe):**
   ```text
   +-----------------------------------------------------------------------+
   | Promo Bar: Free shipping over EGP 1,500 · Use WELCOME10 (10% off)     |
   | [T] THREAD | Home  Shop  Wishlist  [=] | [Search] | Account | Cart(n) |
   +-----------------------------------------------------------------------+
   | Hero Headline + Hero CTA (Shop collection / Offers) | Store Photo     |
   +-----------------------------------------------------------------------+
   | Weather-to-Wardrobe (#weather): [City Dropdown][Search Worldwide][GPS]|
   | Temp · Condition · Rule Pill -> [4 Recommendation Cards]              |
   +-----------------------------------------------------------------------+
   | Browse Categories (DB Wallpaper Cards) | Featured | On Sale | Footer  |
   +-----------------------------------------------------------------------+
   ```
2. **`shop.html` (Catalog Search & Filter):**
   ```text
   +-------------------+---------------------------------------------------+
   | Filters           | Shop all · Result Count · Sort By [Featured v]    |
   | - Keyword search  | +------------+ +------------+ +------------+      |
   | - Category checks | | [Img/Wish] | | [Img/Wish] | | [Img/Wish] |      |
   | - Size chips      | | Title/Price| | Title/Price| | Title/Price|      |
   | - Color swatches  | | Swatches   | | Swatches   | | Swatches   |      |
   | - Min/Max EGP     | +------------+ +------------+ +------------+      |
   | - In stock / Sale | [Clear filters / Clear search empty states]       |
   +-------------------+---------------------------------------------------+
   ```
3. **`product.html?id=X` (Product Details + Smart Size Finder + Complete the Look):**
   ```text
   +----------------------------------+------------------------------------+
   | Main Photo + [<] [>] Gallery     | Category · Style                   |
   | [Thumbnail Strip]                | Product Name · Price / Sale        |
   |                                  | Availability Badge · Description   |
   |                                  | Color Swatches · Size Chips        |
   |                                  | [Smart Size Finder Button (Modal)] |
   |                                  | [-][Qty][+] [Add to Cart] [Heart]  |
   +----------------------------------+------------------------------------+
   | Complete the Look: Matching Outfit Items + Combined Price + Bundle Add |
   +-----------------------------------------------------------------------+
   ```
   *Smart Size Finder Modal:* Mode chooser (`Enter measurements` cm/in calculator OR `Scan with camera` 3-step Fit -> Height -> MoveNet camera scan).
4. **`occasions.html` (Shop by Occasion & Style):** Top selectable card grid for 9 Occasions + 6 Styles (`URL`-persisted query parameters) above a faceted filter bar (`Category`, `Size`, `Color`, `Min/Max EGP`, `Sort`) and product cards with `Quick add` variant modal.
5. **`touchless.html` (Touchless Shopping Experience):** Controller card (`[Start camera]` / `[Stop camera]`, privacy notice, live alert area) above 8 gesture guide cards (`Index finger`, `Pinch`, `Open palm scroll`, `Swipe left/right`, `Thumbs up`, `Victory`, `Closed fist`, `Safety lock`). When active, mounts a persistent bottom-right HUD (`tl-hud`) with webcam video, progress ring, action label, sensitivity slider (`0.5×–2.5×`), and virtual cursor (`tl-pointer`).
6. **`login.html`, `register.html`, `forgot-password.html`, `reset-password.html`:** Split editorial layout: store photo panel left, form panel right (`Email`, `Password` with Show/Hide toggle, `Full name`/`Mobile`/`Confirm`/`Terms` on register, strength meter `#strength`, simulated link/token validation boxes on reset).
7. **`account.html` (My Account — 3 Tabs):** `Profile` tab (`Full name`, `Phone`, read-only `Email`) · `Saved addresses` tab (grid of address cards + `Default` pill + Add/Edit modal) · `Password` tab (`Current`, `New` with meter, `Confirm` with Show/Hide toggles).
8. **`cart.html` (Shopping Cart):** Split layout: line items list (`Image`, `Color · Size · Unit price`, `- Qty +`, `Remove`, stock error banner) + right summary box (`Free shipping progress bar`, `Subtotal`, `Promo code form`, `Shipping`, `Total`, `[Proceed to checkout]`).
9. **`wishlist.html` (Wishlist):** Responsive product grid displaying saved items with inline Size + Colour `<select>` pickers, `[Move to cart]`, and heart remove button.
10. **`checkout.html`, `order-confirmation.html`, `orders.html`, `order.html`, `track-order.html`:**
    - `checkout.html`: Radio address selector (+ New Address form), Payment selector (`Cash on delivery` | `Card` fields — no `InstaPay`), Order Summary, `[Place order]` button (+ Touchless Voice/3s Thumbs Up Confirmation modal).
    - `order-confirmation.html`: Success checkmark hero, Order `#`, date, payment, items table, totals, links to Details / History / Shop.
    - `orders.html` & `order.html`: Tabbed list (`All`/`Current`/`Completed`) -> progress stepper (`Pending`→`Processing`→`Shipped`→`Out for delivery`→`Delivered`), carrier/tracking card, shipping/payment cards, status timeline.
    - `track-order.html`: Public `#orderId + email/phone` verification form + embedded tracking stepper.
11. **`contact.html` (Support Chat & Guest Inquiry):** Conditionally shows **Your support chat** (scrollable thread + unread badge + Topic/Order/Message composer polling every 5s) when logged in, OR **Send us a message** guest inquiry card when logged out, beside Direct Contacts.
12. **`about.html`, `regulations.html`, `requirements.html`, `404.html`:** Store info, legal/consumer policies, interactive SRS requirement search (`UFR`/`SFR`/`NFR` filterable table), and clean `404` recovery screen.

#### Admin Portal Screens (`admin/*.html`)
13. **`admin/index.html` (Dashboard):** Left dark sidebar (`Dashboard`, `Products`, `Orders`, `Customers`, `Messages`, `← Back to store`, `Log out`), 5 KPI stat cards (`Products`, `Orders`, `Revenue`, `Customers`, `Low stock`), Orders by status bars, Quick links (`#resetDemo` browser cache refresh button), Recent orders, Low stock alert list.
14. **`admin/products.html` (Products, Categories & Wallpapers):** Search/Category/Status filters, `[+ Add category]`, `[+ Add product]`, `[Edit size charts]`; products table (`Edit`, `Activate/Deactivate`, `Delete`); Categories & Wallpapers management table (`Preview`, `Name/Count`, `URL input`, `Rename`, `Delete`, `Reset`, `[Save wallpapers]`). Add/Edit modal supports colors + color images, size stocks, multi-images with main selection, Occasion/Style multi-select pills, Weather tag, and Waterproof checkbox.
15. **`admin/orders.html` (Orders):** Search + status filter, orders table, `[View / update]` modal allowing next legal status transition (requiring `Carrier` & `Tracking #` on `Shipped`, restoring stock on `Cancelled`) + status history timeline.
16. **`admin/customers.html` (Customers):** Search + status filter (`Active`/`Restricted`), `[View / edit]` modal (`Name`, `Phone`, disabled `Email`, `[Restrict / Reactivate account]` button with self-restrict protection, customer's order history table).
17. **`admin/messages.html` (Messages):** Two-pane support console: left conversation list (customer name, email, unread pill, preview) + right active chat thread & reply box; lower table listing standalone guest `contact_messages`.

---

## 9. Design Patterns

| Pattern | Implemented Classes / Files | Problem Solved | Presence in Class Diagram |
| --- | --- | --- | --- |
| **Strategy** | `WeatherRuleStrategy` interface (`api/Core/WeatherRule/WeatherRuleStrategy.php`) + `RainWeatherStrategy`, `HotWeatherStrategy`, `ColdWeatherStrategy`, `MildWeatherStrategy` injected into `WeatherRecommendationService` | Separates mutually exclusive clothing rules (rain override & strict temperature ranges) from the weather orchestrator | `WeatherRecommendationService o-- "1..*" WeatherRuleStrategy` with 4 concrete `<<interface>>` realizations |
| **Repository** | `OccasionRepositoryInterface` → `OccasionRepository`; `ProductWeatherRepositoryInterface` → `WeatherRepository` | Decouples multi-table SQL joins (`product_occasions`, `product_styles`, `product_weather_tags`) from PHP domain services, enabling unit tests with in-memory fakes | Services depend only on repository interfaces (`-->`), implemented by PDO repositories (`<|..`) |
| **Adapter / Provider** | `WeatherProviderInterface` (`api/Core/WeatherProviderInterface.php`) → `OpenMeteoClient` | Translates Open-Meteo Forecast & Geocoding JSON schemas + WMO codes into internal associative contracts | `WeatherRecommendationService --> WeatherProviderInterface`, implemented by `OpenMeteoClient` |
| **Singleton** | `Thread\Core\Database` (`api/Core/Database.php`) | Ensures one shared PDO connection per request using private `__construct()`, private `__clone()`, `__wakeup()` exception, and `getConnection()` | `Database` holds `-static ?PDO $instance` + `+getConnection(): PDO` |
| **Layered Service** | `Auth`, `Catalog`, `CartService`, `OrderService`, `ChatService` (`api/Core/*.php`) | Centralizes bcrypt/session state, effective sale price logic, Luhn check, state transitions, and cart math out of HTTP controllers | Top-row domain service classes invoked by thin PHP endpoints |
| **Observer (UI Events)** | `CMS` custom events (`cms:authchange`, `wishchange`) in `core.js`; `onStatusChange` & `setConfirmationHandler` callbacks in `touchless.js` | Keeps header badges, wishlist hearts, Touchless status cards, and checkout confirmation synced cleanly across decoupled modules | Implemented in frontend JS event listeners (outside PHP server class diagram) |

*Examiner Architectural Note:* Endpoint scripts (`api/*/*.php`) are currently lightweight procedural scripts reusing `Auth::requireUser`/`requireAdmin` and `Response::json()` rather than a formal Front Controller Router class; this stays simple and modular for small PHP APIs, though an explicit Router/Controller class could be introduced later without altering behavior (**optional future refactor, not required**).

---

## 10. Validation, Authentication, and Authorization Design

### 10.1 Frontend & Backend Validation Summary
| Input Surface | Frontend Rules | Backend Enforcement (HTTP Status) |
| --- | --- | --- |
| **Registration / Profile / Customer Edit** | Email RFC pattern (`<=190`), Name `2..120`, Egyptian mobile `01[0125]\d{8}` (`+20` normalized), Password `8..128` chars + letter + digit + Confirm match (`auth.js`, `account.js`) | `filter_var(..., FILTER_VALIDATE_EMAIL)`, `Auth::passwordIssues()`, `Auth::normalizePhone()` + `Auth::isValidPhone()`, duplicate email check -> `409` / `422` (`register.php`, `profile.php`, `update-user.php`) |
| **Addresses & Checkout Shipping** | Required label (`<=60`), recipient (`2..120`), phone, street (`5..255`), city (`<=100`), payment `cod`/`card`, Luhn card + MM/YY future expiry + 3–4 digit CVV (`checkout.js`, `account.js`) | Matching length/phone/Luhn/expiry/CVV checks + `instapay` explicit reject -> `422`; test decline card `4000000000000002` -> `402`; owner address check `WHERE id = ? AND user_id = ?` (`addresses.php`, `create.php`) |
| **Products & Images (`admin`)** | Name `2..160`, Desc `10..2000`, Price `0.01..999,999.99`, Sale empty or `0 < sale < price`, valid color names, whole-number stock, live image preview check (`admin.js`) | Regex `^\d+$` stock `0..100000`, `Catalog::isValidImageUrl` (`https://`, `http://`, `assets/` only — blocks `javascript:`/`data:text/html`) on gallery & color images, unique color names, valid category/chart/occasion/style/weather IDs -> `422` (`save.php`) |
| **Categories & Size Charts** | Name `2..60`, Image URL scheme, Chart `max > min >= 0` (`admin.js`) | Unique name/slug (`409`), `Catalog::slugify`, block category delete when products exist (`409`), numeric chart range check `0 <= min < max <= 300` -> `422` (`categories/*.php`, `save-charts.php`) |
| **Support Chat & Guest Contact** | Topic optional, Order `#` optional (`[A-Za-z0-9#-]{1,30}`), Message trimmed non-empty (`<=2000`, guest `>=10`), Name `2..120` (`contact.html`) | `ChatService::validateBody()` & matching checks in `contact/submit.php` -> `422`; HTML output escaped via `CMS.esc()` |
| **Occasion & Weather Filters** | Shop price negative/`min > max` inline empty state (`shop.js`); Occasion dropdown/price inputs (`occasions.js`) | Unknown occasion/style slug, invalid sort, negative/inverted price bounds, invalid lat/lon -> `422` (`OccasionService`, `recommendations.php`, `geocode.php`) |

### 10.2 Authentication & Authorization Design
- **Password Storage:** `password_hash($pw, PASSWORD_BCRYPT)` verified via `password_verify()`.
- **Session Management (`Auth.php`):** Custom cookie `THREAD_SESS` (`HttpOnly`, `SameSite=Lax`, `Secure` when HTTPS). `session_regenerate_id(true)` runs on both login (`Auth::loginSession`) and password change (`api/account/password.php`). Inactive sessions expire automatically after 30 minutes (`session_minutes` in `config/config.php`).
- **Brute-Force Protection:** 5 failed login attempts lock the account for 30 seconds (`locked_until`, returning HTTP `429` with countdown seconds).
- **Authorization Matrix:**
  - `Auth::requireUser($pdo)` enforces HTTP `401` on expired/missing/restricted sessions (`sessionState` verifies `users.status !== 'restricted'` live from DB on every request).
  - `Auth::requireAdmin($pdo)` enforces HTTP `403` whenever `user['role'] !== 'admin'`, protecting all `/api/admin/*`, `/api/products/{save,delete,toggle,save-charts}.php`, `/api/products/list.php?all=1`, `/api/categories/{save,delete}.php`, `POST /api/categories/wallpapers.php`, `/api/orders/{list?scope=all,update-status}.php`, and `/api/chat/{admin-list,admin-thread,reply}.php`.
  - All customer order, cart, wishlist, address, and chat queries bind `$user['id']` directly in SQL `WHERE user_id = ?`.

---

## 11. Test Plan and Test Cases

### 11.1 Executed PHP Unit Tests (Latest Run Executed After All Fixes)
| Test ID | Req ID | Suite & Function | Setup / Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `UT-01` | `5.5, NFR-08, NFR-09` | `core_units_test.php` / `Auth::passwordIssues` | `"short"`, `"Strong@123"`, `str_repeat('A1',65)` | Short=2 issues; Strong=`[]`; >128 fails max length | Matched exactly (`UT-01`, `UT-01b`, `UT-01c`) | **PASS** |
| `UT-02` | `5.5, 5.6, 5.12` | `core_units_test.php` / `Auth::normalizePhone`, `isValidPhone` | `"010-1234-5678"`, `"12345"`, `"+20 10 1234 5678"` | Hyphens/+20 stripped to `01012345678`; `12345` invalid | Matched exactly (`UT-02`, `UT-02b`, `UT-02c`) | **PASS** |
| `UT-03` | `5.1, 5.13, NFR-25` | `core_units_test.php` / `Catalog::unitPrice` | `(1000,750)`, `(70000,0.0)`, `(1000,1200)` | Valid discount applied; zero/higher ignored | Matched `750`, `70000`, `1000` (`UT-03..c`) | **PASS** |
| `UT-04` | `5.21, ADD-FR-01` | `core_units_test.php` / `Catalog::slugify`, `isValidImageUrl` | `"Evening Wear & Silk"`, HTTPS vs `javascript:` vs `assets/` vs `data:text/html` | Slug `"evening-wear-silk"`; HTTPS & `assets/` true; unsafe false | Matched cleanly (`UT-04`, `UT-04b`, `UT-04c`) | **PASS** |
| `UT-05` | `5.14, NFR-21` | `core_units_test.php` / `OrderService::luhnValid` | `"4242424242424242"` vs `"...4241"` | Valid `true`; invalid check digit `false` | Matched (`UT-05`) | **PASS** |
| `UT-06` | `5.26` | `core_units_test.php` / `OrderService::nextStatuses` | `"Pending"`, `"Delivered"` | `Pending -> [Processing, Cancelled]`; `Delivered -> []` | Matched (`UT-06`, `UT-06b`) | **PASS** |
| `UT-07` | `5.14, 5.27` | `core_units_test.php` / `formatPaymentLabel`, `summaryPayload` | `("instapay", null)`, `("card","4242")`, user row w/ hash | Labels rendered; `password_hash` omitted | Matched (`UT-07`, `UT-07b`) | **PASS** |
| `UT-08` | `ADD-FR-02` | `core_units_test.php` / `ChatService::validateBody` | `"   "`, 2001 `'x'`, `"Hello..."` | Blank & >2000 rejected; valid `null` | Matched (`UT-08..c`) | **PASS** |
| `UT-09..12` | `ADD-FR-03` | `weather_rules_test.php` / `WeatherRecommendationService` | Mocks for `30°C`, `22°C`, `12°C`, WMO `63` rain, API error | Strict disjoint picks, waterproof protection, error fallback | 16/16 checks `PASS` | **PASS** |
| `UT-13..15` | `ADD-FR-04` | `occasions_test.php` / `OccasionService::browse` | Bad slugs/sort/prices, Wedding desc + facets, empty occ/style | `422` errors, excludes inactive `#99`, zero backfill | 8/8 checks `PASS` | **PASS** |

### 11.2 Executed Touchless & Headless Browser Verification (`verify_touchless_all.mjs` + `verify_browser.mjs`)
| Test ID | Req ID | Steps & Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- |
| `TL-01` | `ADD-FR-05` | Launch Chromium (`--use-fake-device-for-media-stream`), load `touchless.html`, call `start()` | Stream starts, MediaPipe model loads, HUD renders cleanly | `START_TEST` `ok: true`, HUD visible | **PASS** |
| `TL-02` | `ADD-FR-05` | Hold `Pinch` 850ms → 1 dropped frame + 1 `score=0.35` flicker → resume past 1060ms | Hold recovers via 320ms grace window and triggers click | `recLabel` showed recovering; `lastAction='pinch'` | **PASS** |
| `TL-03` | `ADD-FR-05` | Pass far open hand (`scale=0.06`, dist `0.04`) & fast horizontal `Pointing_Up` sweep | Neither triggers false `Pinch` nor false `Swipe` | `Index Finger · Moving pointer`; no swipe | **PASS** |
| `TL-04` | `ADD-FR-05` | Navigate to `product.html?id=23` with active session; swipe `Open_Palm`, scroll down/up, select size + hold `Thumb_Up` 1s, hold `Closed_Fist` 1s, then `stop()` | Cross-page persist, smooth scroll, gallery swipe, DB cart increment, back nav, camera track stopped | Scroll `0→170→85px`, `swipe_next`, cart `0→1`, `closed_fist`, HUD removed | **PASS** |
| `TL-05` | `ADD-FR-05` | Reject `getUserMedia` with `NotAllowedError` | Actionable error message; page/mouse controls stay usable | `"Camera permission was denied..."`; 0 console errors | **PASS** |
| `UI-01..21` | `NFR-13..18` | Navigate all 21 public, customer-authenticated, & admin HTML routes in headless Edge at `?v=4.0` | All render substantive content with zero console/local HTTP errors | 21 / 21 pages passed (`errs=0`) | **PASS** |

### 11.3 Tests Status Summary — Explicitly **Not Run**
| Test ID | Req ID | Description / Conditions Needed | Status |
| --- | --- | --- | --- |
| `MAN-01` | `ADD-FR-05` | Physical webcam hand tracking across real dark room, bright backlight glare, and 40–150 cm distances | **Not run** (no physical webcam / hand pose in headless runner) |
| `MAN-02` | `ADD-FR-05` | Live acoustic microphone Web Speech recognition (`"Confirm my order"`) + `onend` restart + 15s timeout on `checkout.html` | **Not run** (no live speech audio stream in headless runner) |
| `MAN-03` | `5.30–5.31` | Live physical webcam MoveNet full-body size estimation scan in `product.html` Smart Size Finder | **Not run** (code verified in `product.js`; physical body capture not triggered) |
| `E2E-CHK` | `5.15, NFR-21` | Full committed live Checkout order (`api/orders/create.php` at `?v=4.0`) against `Clothing_store` | **Not run** on v4.0 (validation & `instapay` `422` rejection ran live before v4.0; full DB commit skipped to avoid mutating live student orders) |
| `LOAD-01` | `NFR-05` | 100-concurrent-user browsing benchmark (`<= 3s` response target) | **Not run** (no load-test harness installed) |

---

## 12. Traceability Matrix & Open TODOs

| Requirement Group | Design Element & DB Tables | Key Code Files | Linked Tests |
| --- | --- | --- | --- |
| `5.1`–`5.3` Catalog & Search | `Catalog`, `products`, `product_*` | `api/products/list.php`, `api/Core/Catalog.php`, `assets/js/shop.js`, `assets/js/product.js` | `UT-03`, `UT-04` |
| `5.4`–`5.7`, `NFR-06..12` Auth & Account | `Auth`, `users`, `user_addresses`, `password_resets` | `api/Core/Auth.php`, `api/auth/*.php`, `api/account/*.php`, `assets/js/auth.js`, `assets/js/account.js` | `UT-01`, `UT-02`, `UT-07b` |
| `5.8`–`5.11` Cart, Promos & Wishlist | `CartService`, `cart_items`, `wishlist_items`, `promo_codes` | `api/Core/CartService.php`, `api/cart/*.php`, `api/wishlist/*.php`, `assets/js/cart.js`, `assets/js/wishlist.js` | `TL-04` (Cart add) |
| `5.12`–`5.18` Checkout, Orders & Tracking | `OrderService`, `orders`, `order_items`, `order_status_history` | `api/Core/OrderService.php`, `api/orders/*.php`, `assets/js/checkout.js`, `assets/js/orders.js`, `track-order.html` | `UT-05`, `UT-06`, `UT-07`, `E2E-CHK` (**Not run** at v4.0) |
| `5.19`–`5.28`, `ADD-FR-01` Admin & Categories | `Auth::requireAdmin`, `Catalog`, `categories`, `size_charts*` | `admin/*.html`, `assets/js/admin.js`, `api/admin/*.php`, `api/products/*.php`, `api/categories/*.php` | `UT-04` |
| `5.30`–`5.34` Smart Size Finder & Look | TensorFlow.js MoveNet, `Catalog::sizeCharts` | `assets/js/product.js`, `api/products/save-charts.php` | `MAN-03` (**Not run**) |
| `ADD-FR-02` Support Chat | `ChatService`, `conversations`, `messages`, `contact_messages` | `api/Core/ChatService.php`, `api/chat/*.php`, `api/contact/submit.php`, `contact.html`, `admin/messages.html` | `UT-08` |
| `ADD-FR-03` Weather-to-Wardrobe | `WeatherRecommendationService`, `WeatherRuleStrategy`, `OpenMeteoClient`, `product_weather_tags` | `api/Core/Weather*`, `api/weather/*.php`, `assets/js/home.js` | `UT-09`–`UT-12` |
| `ADD-FR-04` Shop by Occasion & Style | `OccasionService`, `OccasionRepository`, `occasions`, `styles`, `product_*` | `api/Core/Occasion*.php`, `api/occasions/browse.php`, `assets/js/occasions.js`, `occasions.html` | `UT-13`–`UT-15` |
| `ADD-FR-05` Touchless & Voice Checkout | `ThreadTouchless` state machine, MediaPipe, Web Speech | `assets/js/touchless.js`, `touchless.html`, `assets/js/checkout.js`, `assets/css/style.css` | `TL-01`–`TL-05`, `MAN-01`–`MAN-02` (**Not run**) |

### Open `TODO` List (Items Missing, Unassigned, or Requiring Manual Action)
1. **`TODO-01` (Team Assignments):** Assign official student owners in Section 1.3 for the five post-SRS additions (`Admin Categories CRUD`, `Support Chat`, `Weather-to-Wardrobe`, `Shop by Occasion`, and `Touchless Shopping`).
2. **`TODO-02` (Legacy Unreferenced Folders):** Decide whether to delete unused prototype files (`admin - Copy/`, `js/`, `data/category-wallpapers.js`, `assets/js/seed.js`) cleanly from the repository.
3. **`TODO-03` (Production Password Reset Delivery):** Replace simulated `resetPath` JSON output in `api/auth/forgot-password.php` with transactional SMTP email dispatch before any public deployment.
4. **`TODO-04` (`requirements.html` Stale Metrics):** Update `requirements.html` coverage bars so PHP/MySQL-backed requirements no longer say `"Simulated in browser"`.
5. **`TODO-05` (Operations & Security NFRs):** Configure HTTPS/TLS (`NFR-10`), automated daily MySQL backups (`NFR-23`), and run a 100-user concurrency benchmark (`NFR-05`).
6. **`TODO-06` (Hardware UAT):** Physically test live webcam lighting/distance gestures (`Touchless` & `MoveNet` size scan) and live microphone `"Confirm my order"` speech recognition on target student laptops.
7. **`TODO-07` (Live Checkout Regression at v4.0):** Execute one end-to-end checkout order placement (`checkout.html` → `order-confirmation.html`) manually in browser after `?v=4.0` deployment and update Section 11.3 status.
