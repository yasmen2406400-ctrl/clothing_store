THREAD - Clothing Management System (HTML + CSS + JavaScript + PHP 8 + MySQL)

Run locally via XAMPP (Apache + MySQL) mapped to C:\xampp\htdocs\thread:
  URL:      http://localhost/thread/index.html
  Database: MySQL database `Clothing_store` (schema: database/schema.sql, seed: database/seed.sql)
  Config:   config/config.php (template in config/config.example.php)

Demo accounts:
  Customer: maya@demo.com / Demo@123
  Admin:    admin@demo.com / Admin@123

Customer pages:
  index, shop, product, occasions, touchless, login, register, forgot-password,
  reset-password, account, cart, checkout, order-confirmation, wishlist, orders,
  order, track-order, contact, about, regulations, requirements

Admin pages:
  admin/index, admin/products, admin/orders, admin/customers, admin/messages

Unit tests (run via C:\xampp\php\php.exe):
  tests/auth_unit_test.php
  tests/catalog_unit_test.php
  tests/orders_unit_test.php
  tests/chat_unit_test.php
  tests/weather_rules_test.php
  tests/occasions_test.php

End-to-end & acceptance tests (run via Node.js with Edge + running XAMPP):
  node tests/run_all.mjs
  (Screenshots & report: tests/screenshots/ and tests/README.md)
