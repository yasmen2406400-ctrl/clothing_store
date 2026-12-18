CREATE DATABASE IF NOT EXISTS Clothing_store
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE Clothing_store;

-- 1. Users (customers & admins)
CREATE TABLE users (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                  VARCHAR(120) NOT NULL,
  email                 VARCHAR(190) NOT NULL,
  phone                 VARCHAR(20)  NOT NULL,
  password_hash         VARCHAR(255) NOT NULL,
  role                  ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  status                ENUM('active', 'restricted') NOT NULL DEFAULT 'active',
  failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until          DATETIME NULL DEFAULT NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  INDEX idx_users_role_status (role, status),
  INDEX idx_users_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Saved Shipping Addresses
CREATE TABLE user_addresses (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  label          VARCHAR(60)  NOT NULL,
  recipient_name VARCHAR(120) NOT NULL,
  phone          VARCHAR(20)  NOT NULL,
  street_line    VARCHAR(255) NOT NULL,
  city           VARCHAR(100) NOT NULL,
  is_default     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_addresses_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_addresses_user_default (user_id, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Password Reset Tokens (30-min expiry, single-use, SHA-256 token hash)
CREATE TABLE password_resets (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  token_hash CHAR(64)     NOT NULL,
  expires_at DATETIME     NOT NULL,
  used_at    DATETIME     NULL DEFAULT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_password_resets_token UNIQUE (token_hash),
  CONSTRAINT fk_resets_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_resets_user_expires (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Size Charts (Smart Size Finder groups)
CREATE TABLE size_charts (
  group_key VARCHAR(30)  PRIMARY KEY,
  label     VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Product Categories & Wallpapers (merged 1:1)
CREATE TABLE categories (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                  VARCHAR(60)      NOT NULL,
  slug                  VARCHAR(60)      NOT NULL,
  size_group            VARCHAR(30)      NOT NULL DEFAULT 'tops',
  wallpaper_url         VARCHAR(500)     NOT NULL,
  default_wallpaper_url VARCHAR(500)     NOT NULL,
  sort_order            TINYINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at            TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_categories_name UNIQUE (name),
  CONSTRAINT uq_categories_slug UNIQUE (slug),
  CONSTRAINT fk_categories_size_group
    FOREIGN KEY (size_group) REFERENCES size_charts (group_key)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Size Chart Rows (e.g. XS..XL or 39..45 per group)
CREATE TABLE size_chart_rows (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_key  VARCHAR(30)      NOT NULL,
  size_label VARCHAR(20)      NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_chart_row UNIQUE (group_key, size_label),
  CONSTRAINT fk_chart_rows_group
    FOREIGN KEY (group_key) REFERENCES size_charts (group_key)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Size Chart Measurement Ranges (in cm)
CREATE TABLE size_chart_ranges (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  row_id    INT UNSIGNED NOT NULL,
  field_key ENUM('chest', 'waist', 'hips', 'foot') NOT NULL,
  min_cm    DECIMAL(5,1) NOT NULL,
  max_cm    DECIMAL(5,1) NOT NULL,
  CONSTRAINT uq_chart_range_field UNIQUE (row_id, field_key),
  CONSTRAINT chk_chart_range_valid CHECK (min_cm >= 0 AND max_cm > min_cm),
  CONSTRAINT fk_chart_ranges_row
    FOREIGN KEY (row_id) REFERENCES size_chart_rows (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Products
CREATE TABLE products (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED  NOT NULL,
  name        VARCHAR(160)  NOT NULL,
  type_slug   VARCHAR(40)   NOT NULL DEFAULT 'tee',
  size_group  VARCHAR(30)   NOT NULL DEFAULT 'tops',
  price       DECIMAL(10,2) NOT NULL,
  sale_price  DECIMAL(10,2) NULL DEFAULT NULL,
  style       ENUM('casual', 'smart', 'street', 'formal') NOT NULL DEFAULT 'casual',
  occasion    ENUM('everyday', 'work', 'party') NOT NULL DEFAULT 'everyday',
  description TEXT          NOT NULL,
  is_featured TINYINT(1)    NOT NULL DEFAULT 0,
  is_active   TINYINT(1)    NOT NULL DEFAULT 1,
  added_at    DATE          NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_products_price CHECK (price > 0),
  CONSTRAINT chk_products_sale_price CHECK (sale_price IS NULL OR (sale_price > 0 AND sale_price < price)),
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_products_size_group
    FOREIGN KEY (size_group) REFERENCES size_charts (group_key)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_products_cat_active (category_id, is_active),
  INDEX idx_products_featured_active (is_featured, is_active),
  INDEX idx_products_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Product Colors
CREATE TABLE product_colors (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id     INT UNSIGNED     NOT NULL,
  name           VARCHAR(60)      NOT NULL,
  hex            CHAR(7)          NOT NULL,
  image_url      VARCHAR(500)     NULL DEFAULT NULL,
  is_unavailable TINYINT(1)       NOT NULL DEFAULT 0,
  sort_order     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_product_color UNIQUE (product_id, name),
  CONSTRAINT fk_colors_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Product Gallery Images
CREATE TABLE product_images (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED     NOT NULL,
  image_url  VARCHAR(500)     NOT NULL,
  is_main    TINYINT(1)       NOT NULL DEFAULT 0,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_images_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_images_product_order (product_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Product Sizes & Stock
CREATE TABLE product_sizes (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED     NOT NULL,
  size_label VARCHAR(20)      NOT NULL,
  stock      INT UNSIGNED     NOT NULL DEFAULT 0,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_product_size UNIQUE (product_id, size_label),
  CONSTRAINT fk_sizes_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Customer Shopping Cart Items (color linked via product_color_id FK)
CREATE TABLE cart_items (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          INT UNSIGNED     NOT NULL,
  product_id       INT UNSIGNED     NOT NULL,
  product_color_id INT UNSIGNED     NOT NULL,
  size_label       VARCHAR(20)      NOT NULL,
  quantity         TINYINT UNSIGNED NOT NULL,
  updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_cart_line UNIQUE (user_id, product_id, product_color_id, size_label),
  CONSTRAINT chk_cart_qty CHECK (quantity BETWEEN 1 AND 10),
  CONSTRAINT fk_cart_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cart_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cart_product_color
    FOREIGN KEY (product_color_id) REFERENCES product_colors (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Customer Wishlist Items
CREATE TABLE wishlist_items (
  user_id    INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_wishlist_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_wishlist_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Promo Codes
CREATE TABLE promo_codes (
  code         VARCHAR(32)      PRIMARY KEY,
  discount_pct TINYINT UNSIGNED NOT NULL,
  min_subtotal DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
  label        VARCHAR(120)     NOT NULL,
  is_active    TINYINT(1)       NOT NULL DEFAULT 1,
  CONSTRAINT chk_promo_pct CHECK (discount_pct BETWEEN 1 AND 100),
  CONSTRAINT chk_promo_min CHECK (min_subtotal >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Orders (order numbers start at 1001; payment label derived from payment_method + card_last4)
CREATE TABLE orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED  NOT NULL,
  customer_email  VARCHAR(190)  NOT NULL,
  shipping_name   VARCHAR(120)  NOT NULL,
  shipping_phone  VARCHAR(20)   NOT NULL,
  shipping_line   VARCHAR(255)  NOT NULL,
  shipping_city   VARCHAR(100)  NOT NULL,
  payment_method  ENUM('cod', 'card', 'instapay') NOT NULL,
  card_last4      CHAR(4)       NULL DEFAULT NULL,
  promo_code      VARCHAR(32)   NULL DEFAULT NULL,
  subtotal        DECIMAL(10,2) NOT NULL,
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  shipping_fee    DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total           DECIMAL(10,2) NOT NULL,
  status          ENUM('Pending', 'Processing', 'Shipped', 'Out for delivery', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
  carrier         VARCHAR(80)   NULL DEFAULT NULL,
  tracking_no     VARCHAR(80)   NULL DEFAULT NULL,
  placed_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_orders_amounts CHECK (subtotal >= 0 AND discount_amount >= 0 AND shipping_fee >= 0 AND total >= 0),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_orders_promo
    FOREIGN KEY (promo_code) REFERENCES promo_codes (code)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_orders_user_placed (user_id, placed_at),
  INDEX idx_orders_status (status),
  INDEX idx_orders_email (customer_email)
) ENGINE=InnoDB AUTO_INCREMENT=1001 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Order Line Items (immutable price & variant snapshot)
CREATE TABLE order_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id        INT UNSIGNED  NOT NULL,
  product_id      INT UNSIGNED  NULL,
  product_name    VARCHAR(160)  NOT NULL,
  product_type    VARCHAR(40)   NOT NULL,
  color_name      VARCHAR(60)   NOT NULL,
  color_hex       CHAR(7)       NOT NULL,
  image_url       VARCHAR(500)  NULL DEFAULT NULL,
  size_label      VARCHAR(20)   NOT NULL,
  quantity        INT UNSIGNED  NOT NULL,
  unit_price_paid DECIMAL(10,2) NOT NULL,
  CONSTRAINT chk_order_items_qty CHECK (quantity >= 1),
  CONSTRAINT chk_order_items_price CHECK (unit_price_paid > 0),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Order Status History
CREATE TABLE order_status_history (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id   INT UNSIGNED NOT NULL,
  status     ENUM('Pending', 'Processing', 'Shipped', 'Out for delivery', 'Delivered', 'Cancelled') NOT NULL,
  note       VARCHAR(255) NULL DEFAULT NULL,
  changed_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_history_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_order_history_order_time (order_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Contact Form Messages (guests)
CREATE TABLE contact_messages (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(120) NOT NULL,
  email        VARCHAR(190) NOT NULL,
  topic        VARCHAR(80)  NOT NULL,
  order_number VARCHAR(30)  NULL DEFAULT NULL,
  message      TEXT         NOT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_contact_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Support Conversations (one permanent conversation per registered customer)
CREATE TABLE conversations (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_conversations_user UNIQUE (user_id),
  CONSTRAINT fk_conversations_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Support Chat Messages
CREATE TABLE messages (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT UNSIGNED NOT NULL,
  sender_role     ENUM('customer', 'admin') NOT NULL,
  sender_user_id  INT UNSIGNED NULL DEFAULT NULL,
  topic           VARCHAR(80)  NULL DEFAULT NULL,
  order_number    VARCHAR(30)  NULL DEFAULT NULL,
  body            TEXT         NOT NULL,
  is_read         TINYINT(1)   NOT NULL DEFAULT 0,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_messages_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_messages_sender
    FOREIGN KEY (sender_user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_messages_conv_time (conversation_id, created_at),
  INDEX idx_messages_conv_unread (conversation_id, sender_role, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Product Weather Tags (Weather-to-Wardrobe)
CREATE TABLE product_weather_tags (
  product_id          INT UNSIGNED NOT NULL PRIMARY KEY,
  weather_suitability ENUM('hot', 'mild', 'cold', 'all') NOT NULL DEFAULT 'all',
  is_waterproof       TINYINT(1) NOT NULL DEFAULT 0,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_weather_tags_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_weather_tags_suit_wp (weather_suitability, is_waterproof)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Shop by Occasion & Style Lookup Tables
CREATE TABLE occasions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(50)  NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  sort_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_occasions_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE styles (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(50)  NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  sort_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_styles_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_occasions (
  product_id  INT UNSIGNED NOT NULL,
  occasion_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (product_id, occasion_id),
  CONSTRAINT fk_po_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_po_occasion
    FOREIGN KEY (occasion_id) REFERENCES occasions (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_po_occasion (occasion_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_styles (
  product_id INT UNSIGNED NOT NULL,
  style_id   INT UNSIGNED NOT NULL,
  PRIMARY KEY (product_id, style_id),
  CONSTRAINT fk_ps_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ps_style
    FOREIGN KEY (style_id) REFERENCES styles (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_ps_style (style_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
