USE Clothing_store;

-- 1. Categories & Wallpapers
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (1, 'Tops', 'tops', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', 1);
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (2, 'Bottoms', 'bottoms', 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80', 2);
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (3, 'Dresses', 'dresses', 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=80', 3);
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (4, 'Outerwear', 'outerwear', 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=80', 4);
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (5, 'Shoes', 'shoes', 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80', 5);
INSERT INTO categories (id, name, slug, wallpaper_url, default_wallpaper_url, sort_order) VALUES (6, 'Accessories', 'accessories', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80', 6);

-- 2. Size Charts, Rows & Measurement Ranges
INSERT INTO size_charts (group_key, label) VALUES ('tops', 'Tops, outerwear & dresses');
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (1, 'tops', 'XS', 1);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (1, 1, 'chest', 80.0, 86.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (2, 1, 'waist', 64.0, 70.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (2, 'tops', 'S', 2);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (3, 2, 'chest', 86.0, 94.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (4, 2, 'waist', 70.0, 78.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (3, 'tops', 'M', 3);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (5, 3, 'chest', 94.0, 102.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (6, 3, 'waist', 78.0, 86.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (4, 'tops', 'L', 4);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (7, 4, 'chest', 102.0, 110.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (8, 4, 'waist', 86.0, 94.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (5, 'tops', 'XL', 5);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (9, 5, 'chest', 110.0, 118.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (10, 5, 'waist', 94.0, 102.0);
INSERT INTO size_charts (group_key, label) VALUES ('bottoms', 'Bottoms');
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (6, 'bottoms', 'XS', 1);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (11, 6, 'waist', 64.0, 70.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (12, 6, 'hips', 86.0, 92.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (7, 'bottoms', 'S', 2);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (13, 7, 'waist', 70.0, 78.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (14, 7, 'hips', 92.0, 98.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (8, 'bottoms', 'M', 3);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (15, 8, 'waist', 78.0, 86.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (16, 8, 'hips', 98.0, 104.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (9, 'bottoms', 'L', 4);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (17, 9, 'waist', 86.0, 94.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (18, 9, 'hips', 104.0, 110.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (10, 'bottoms', 'XL', 5);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (19, 10, 'waist', 94.0, 102.0);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (20, 10, 'hips', 110.0, 116.0);
INSERT INTO size_charts (group_key, label) VALUES ('shoes', 'Shoes (EU)');
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (11, 'shoes', '39', 1);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (21, 11, 'foot', 23.8, 24.6);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (12, 'shoes', '40', 2);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (22, 12, 'foot', 24.6, 25.3);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (13, 'shoes', '41', 3);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (23, 13, 'foot', 25.3, 26.0);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (14, 'shoes', '42', 4);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (24, 14, 'foot', 26.0, 26.6);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (15, 'shoes', '43', 5);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (25, 15, 'foot', 26.6, 27.3);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (16, 'shoes', '44', 6);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (26, 16, 'foot', 27.3, 27.9);
INSERT INTO size_chart_rows (id, group_key, size_label, sort_order) VALUES (17, 'shoes', '45', 7);
INSERT INTO size_chart_ranges (id, row_id, field_key, min_cm, max_cm) VALUES (27, 17, 'foot', 27.9, 28.6);
INSERT INTO size_charts (group_key, label) VALUES ('one', 'One size (no finder)');

-- 3. Users & Saved Addresses (bcrypt password hashes)
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_login_attempts, locked_until, created_at) VALUES (1, 'Maya Karim', 'maya@demo.com', '01012345678', '$2y$10$.f4.9mdzKL48hnHibAPci.LrQanODewylF7VMLXvsgY.nKtvwEHXy', 'customer', 'active', 0, NULL, '2026-06-12 00:00:00');
INSERT INTO user_addresses (id, user_id, label, recipient_name, phone, street_line, city, is_default) VALUES (1, 1, 'Home', 'Maya Karim', '01012345678', '12 El Tahrir St, Dokki', 'Giza', 1);
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_login_attempts, locked_until, created_at) VALUES (2, 'Store Admin', 'admin@demo.com', '01099999999', '$2y$10$IxLR7Y5iMpFRjXFsg8ihsu29SN/vHVhJs2C/CrSShWT4245oIC4X.', 'admin', 'active', 0, NULL, '2026-01-01 00:00:00');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_login_attempts, locked_until, created_at) VALUES (3, 'Omar Hassan', 'omar@demo.com', '01123456789', '$2y$10$f.Txd4CneDjkVG3kWItBFOSjoMAXGoWEgu7bmZEV39qX.YXR5AXpi', 'customer', 'active', 0, NULL, '2026-07-30 00:00:00');
INSERT INTO user_addresses (id, user_id, label, recipient_name, phone, street_line, city, is_default) VALUES (2, 3, 'Work', 'Omar Hassan', '01123456789', '5 Mostafa Kamel, Smouha', 'Alexandria', 1);
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_login_attempts, locked_until, created_at) VALUES (4, 'Salma Adel', 'salma@demo.com', '01234567890', '$2y$10$cBQslE5sn8oJ82vjQjdPsOkYwwS0yBOAKx6gQAHsW5uazpCBXnHu2', 'customer', 'active', 0, NULL, '2026-08-21 00:00:00');
INSERT INTO user_addresses (id, user_id, label, recipient_name, phone, street_line, city, is_default) VALUES (3, 4, 'Home', 'Salma Adel', '01234567890', '30 Makram Ebeid, Nasr City', 'Cairo', 1);
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_login_attempts, locked_until, created_at) VALUES (5, 'Karim Nabil', 'karim@demo.com', '01512345678', '$2y$10$4jPabFVbSfSG0IQ8XpetLOPSNAVN9zM7qSl3Q8UZRd6/VkthAo9Ga', 'customer', 'restricted', 0, NULL, '2026-09-03 00:00:00');

-- 4. Products, Colors, Images & Stock
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (1, 1, 'Essential Cotton Tee', 'tee', 'tops', 350.00, NULL, 'casual', 'everyday', 'A heavyweight 100% combed-cotton tee with a relaxed fit and reinforced collar. The one you will reach for every morning.', 1, 1, '2026-09-28');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (1, 1, 'White', '#f4f1ea', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (2, 1, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (3, 1, 'Sage', '#9db39a', 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (4, 1, 'Terracotta', '#c4694b', 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=80', 0, 4);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (1, 1, 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (2, 1, 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (3, 1, 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (4, 1, 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=80', 0, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (1, 1, 'XS', 8, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (2, 1, 'S', 14, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (3, 1, 'M', 20, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (4, 1, 'L', 11, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (5, 1, 'XL', 4, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (2, 1, 'Linen Button Shirt', 'shirt', 'tops', 850.00, 690.00, 'smart', 'work', 'Breathable European linen, garment-washed for softness. Wear it tucked in at work or open over a tee on weekends.', 1, 1, '2026-10-05');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (5, 2, 'Sand', '#d9c7a3', 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (6, 2, 'Sky', '#a9c4d9', 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80', 1, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (7, 2, 'White', '#f4f1ea', 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (5, 2, 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (6, 2, 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (7, 2, 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (6, 2, 'XS', 3, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (7, 2, 'S', 9, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (8, 2, 'M', 12, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (9, 2, 'L', 7, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (10, 2, 'XL', 0, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (3, 1, 'Oversized Hoodie', 'hoodie', 'tops', 780.00, NULL, 'street', 'everyday', 'Brushed-back fleece, drop shoulders and a deep kangaroo pocket. Cut roomy on purpose — size down for a regular fit.', 1, 1, '2026-10-10');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (8, 3, 'Charcoal', '#3b3d42', 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (9, 3, 'Oat', '#cdbfa6', 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (10, 3, 'Forest', '#35503f', 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (8, 3, 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (9, 3, 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (10, 3, 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (11, 3, 'XS', 5, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (12, 3, 'S', 10, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (13, 3, 'M', 16, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (14, 3, 'L', 9, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (15, 3, 'XL', 6, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (4, 4, 'Classic Denim Jacket', 'jacket', 'tops', 1450.00, NULL, 'casual', 'everyday', 'Rigid 12oz denim that softens with every wear. Copper-tone buttons and two chest pockets.', 0, 1, '2026-08-14');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (11, 4, 'Indigo', '#3f5d85', 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (12, 4, 'Washed Black', '#44464a', 'https://images.unsplash.com/photo-1543076447-215ad9ba6923?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (11, 4, 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (12, 4, 'https://images.unsplash.com/photo-1543076447-215ad9ba6923?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (16, 4, 'XS', 2, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (17, 4, 'S', 6, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (18, 4, 'M', 8, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (19, 4, 'L', 5, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (20, 4, 'XL', 2, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (5, 4, 'Bomber Jacket', 'jacket', 'tops', 1650.00, 1290.00, 'street', 'everyday', 'Lightweight padded bomber with ribbed cuffs and a water-repellent shell. Easy layer for cooler evenings.', 1, 1, '2026-09-02');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (13, 5, 'Olive', '#6b6f4a', 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (14, 5, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (13, 5, 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (14, 5, 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (21, 5, 'XS', 0, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (22, 5, 'S', 4, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (23, 5, 'M', 7, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (24, 5, 'L', 3, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (25, 5, 'XL', 1, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (6, 2, 'Slim Fit Jeans', 'jeans', 'bottoms', 950.00, NULL, 'casual', 'everyday', 'Stretch denim with a slim, tapered leg. Sits at the natural waist and holds its shape all day.', 0, 1, '2026-07-20');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (15, 6, 'Mid Blue', '#5b7fa8', 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (16, 6, 'Black', '#25262a', 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (15, 6, 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (16, 6, 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (26, 6, 'XS', 4, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (27, 6, 'S', 12, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (28, 6, 'M', 15, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (29, 6, 'L', 10, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (30, 6, 'XL', 5, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (7, 2, 'Tailored Trousers', 'trousers', 'bottoms', 1100.00, NULL, 'smart', 'work', 'Crease-resistant stretch twill with a clean, straight leg. Fully finished inside, built for office days.', 0, 1, '2026-09-18');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (17, 7, 'Navy', '#2a3550', 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (18, 7, 'Stone', '#bdb4a3', 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (19, 7, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (17, 7, 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (18, 7, 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (19, 7, 'https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (31, 7, 'XS', 3, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (32, 7, 'S', 8, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (33, 7, 'M', 10, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (34, 7, 'L', 6, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (35, 7, 'XL', 0, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (8, 2, 'Pleated Midi Skirt', 'skirt', 'bottoms', 720.00, NULL, 'smart', 'party', 'Fluid knife-pleats that move beautifully. Elasticated back waist for an easy, comfortable fit.', 0, 1, '2026-10-12');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (20, 8, 'Blush', '#e3b7ac', 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (21, 8, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (22, 8, 'Emerald', '#2f6b57', 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (20, 8, 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (21, 8, 'https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (22, 8, 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (36, 8, 'XS', 6, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (37, 8, 'S', 9, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (38, 8, 'M', 7, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (39, 8, 'L', 4, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (40, 8, 'XL', 2, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (9, 3, 'Wrap Midi Dress', 'dress', 'tops', 1250.00, NULL, 'smart', 'party', 'A flattering wrap silhouette in a flowing crepe. Adjustable tie waist and a midi length that works day to night.', 1, 1, '2026-10-14');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (23, 9, 'Rust', '#b25a3c', 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (24, 9, 'Forest', '#35503f', 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (25, 9, 'Cream', '#efe6d3', 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (23, 9, 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (24, 9, 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (25, 9, 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (41, 9, 'XS', 4, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (42, 9, 'S', 8, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (43, 9, 'M', 9, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (44, 9, 'L', 5, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (45, 9, 'XL', 0, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (10, 3, 'Satin Evening Dress', 'dress', 'tops', 1890.00, 1490.00, 'formal', 'party', 'Bias-cut satin that drapes like liquid. Hidden side zip and a fully lined bodice.', 0, 1, '2026-06-30');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (26, 10, 'Midnight', '#1f2540', 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (27, 10, 'Champagne', '#d8c3a0', 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (26, 10, 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (27, 10, 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (46, 10, 'XS', 2, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (47, 10, 'S', 4, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (48, 10, 'M', 3, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (49, 10, 'L', 2, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (50, 10, 'XL', 1, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (11, 5, 'Canvas Sneakers', 'sneakers', 'shoes', 890.00, NULL, 'casual', 'everyday', 'Vulcanised rubber sole, organic canvas upper and a cushioned insole. Goes with literally everything.', 1, 1, '2026-09-22');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (28, 11, 'White', '#f4f1ea', 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (29, 11, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (30, 11, 'Navy', '#2a3550', 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (28, 11, 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (29, 11, 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (30, 11, 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=80', 0, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (51, 11, '39', 3, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (52, 11, '40', 6, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (53, 11, '41', 9, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (54, 11, '42', 10, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (55, 11, '43', 8, 5);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (56, 11, '44', 5, 6);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (57, 11, '45', 2, 7);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (12, 5, 'Leather Loafers', 'sneakers', 'shoes', 1650.00, NULL, 'formal', 'work', 'Full-grain leather with a flexible Blake-stitched sole. Polish them once a month and they will outlast the trend.', 0, 1, '2026-08-30');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (31, 12, 'Brown', '#5a3a28', 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (32, 12, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (31, 12, 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (32, 12, 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (58, 12, '39', 1, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (59, 12, '40', 3, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (60, 12, '41', 5, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (61, 12, '42', 6, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (62, 12, '43', 4, 5);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (63, 12, '44', 2, 6);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (64, 12, '45', 0, 7);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (13, 6, 'Crossbody Bag', 'bag', 'one', 640.00, NULL, 'casual', 'everyday', 'Compact vegan-leather crossbody with an adjustable strap and a zipped inner pocket.', 0, 1, '2026-10-01');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (33, 13, 'Tan', '#b98b5f', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (34, 13, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (33, 13, 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (34, 13, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (65, 13, 'One Size', 14, 1);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (14, 2, 'Utility Cargo Pants', 'trousers', 'bottoms', 990.00, NULL, 'street', 'everyday', 'Relaxed tapered cargos in rip-stop cotton with six pockets and adjustable ankle toggles.', 0, 1, '2026-10-16');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (35, 14, 'Khaki', '#a69a73', 'https://images.unsplash.com/photo-1517445312882-bc9910d016b7?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (36, 14, 'Black', '#1d1d1f', 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (35, 14, 'https://images.unsplash.com/photo-1517445312882-bc9910d016b7?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (36, 14, 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (66, 14, 'XS', 2, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (67, 14, 'S', 7, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (68, 14, 'M', 9, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (69, 14, 'L', 6, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (70, 14, 'XL', 3, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (15, 4, 'Knit Cardigan', 'jacket', 'tops', 920.00, NULL, 'smart', 'work', 'Soft merino-blend knit with a relaxed button front. Layer it over a shirt or a tee.', 0, 1, '2026-09-09');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (37, 15, 'Oatmeal', '#d6c9b0', 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (38, 15, 'Plum', '#6e3b57', 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (37, 15, 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (38, 15, 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (71, 15, 'XS', 3, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (72, 15, 'S', 6, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (73, 15, 'M', 8, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (74, 15, 'L', 4, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (75, 15, 'XL', 2, 5);
INSERT INTO products (id, category_id, name, type_slug, size_group, price, sale_price, style, occasion, description, is_featured, is_active, added_at) VALUES (16, 1, 'Graphic Print Tee', 'tee', 'tops', 420.00, NULL, 'street', 'everyday', 'Boxy cut tee with a hand-drawn print, screen-printed in water-based ink.', 0, 1, '2026-10-17');
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (39, 16, 'Off White', '#ece6d8', 'https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=800&auto=format&fit=crop&q=80', 0, 1);
INSERT INTO product_colors (id, product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (40, 16, 'Washed Black', '#44464a', 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (39, 16, 'https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=800&auto=format&fit=crop&q=80', 1, 1);
INSERT INTO product_images (id, product_id, image_url, is_main, sort_order) VALUES (40, 16, 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=80', 0, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (76, 16, 'XS', 6, 1);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (77, 16, 'S', 10, 2);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (78, 16, 'M', 12, 3);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (79, 16, 'L', 8, 4);
INSERT INTO product_sizes (id, product_id, size_label, stock, sort_order) VALUES (80, 16, 'XL', 5, 5);

-- 5. Promo Codes
INSERT INTO promo_codes (code, discount_pct, min_subtotal, label, is_active) VALUES ('WELCOME10', 10, 0.00, '10% off your order', 1);
INSERT INTO promo_codes (code, discount_pct, min_subtotal, label, is_active) VALUES ('THREAD20', 20, 1000.00, '20% off orders over 1,000', 1);

-- 6. Seeded Orders (#1001..#1005), Order Items & Status History
INSERT INTO orders (id, user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city, payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status, carrier, tracking_no, placed_at) VALUES (1001, 1, 'maya@demo.com', 'Maya Karim', '01012345678', '12 El Tahrir St, Dokki', 'Giza', 'cod', NULL, NULL, 1650.00, 0.00, 0.00, 1650.00, 'Delivered', 'Bosta', 'BST-4471920', '2026-09-20 10:15:00');
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (1, 1001, 1, 'Essential Cotton Tee', 'tee', 'White', '#f4f1ea', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', 'M', 2, 350.00);
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (2, 1001, 6, 'Slim Fit Jeans', 'jeans', 'Mid Blue', '#5b7fa8', 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?w=800&auto=format&fit=crop&q=80', 'M', 1, 950.00);
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (1, 1001, 'Pending', 'Order placed', '2026-09-20 10:15:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (2, 1001, 'Processing', '', '2026-09-21 10:15:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (3, 1001, 'Shipped', '', '2026-09-22 10:15:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (4, 1001, 'Out for delivery', '', '2026-09-23 10:15:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (5, 1001, 'Delivered', '', '2026-09-24 10:15:00');
INSERT INTO orders (id, user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city, payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status, carrier, tracking_no, placed_at) VALUES (1002, 1, 'maya@demo.com', 'Maya Karim', '01012345678', '12 El Tahrir St, Dokki', 'Giza', 'card', '4242', NULL, 1580.00, 0.00, 0.00, 1580.00, 'Shipped', 'Aramex', 'ARX-90318842', '2026-10-14 13:40:00');
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (3, 1002, 2, 'Linen Button Shirt', 'shirt', 'Sand', '#d9c7a3', 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=80', 'S', 1, 690.00);
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (4, 1002, 11, 'Canvas Sneakers', 'sneakers', 'White', '#f4f1ea', 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80', '41', 1, 890.00);
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (6, 1002, 'Pending', 'Order placed', '2026-10-14 13:40:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (7, 1002, 'Processing', '', '2026-10-15 13:40:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (8, 1002, 'Shipped', '', '2026-10-16 13:40:00');
INSERT INTO orders (id, user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city, payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status, carrier, tracking_no, placed_at) VALUES (1003, 3, 'omar@demo.com', 'Omar Hassan', '01123456789', '5 Mostafa Kamel, Smouha', 'Alexandria', 'cod', NULL, NULL, 780.00, 0.00, 60.00, 840.00, 'Processing', NULL, NULL, '2026-10-15 09:05:00');
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (5, 1003, 3, 'Oversized Hoodie', 'hoodie', 'Oat', '#cdbfa6', 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&auto=format&fit=crop&q=80', 'L', 1, 780.00);
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (9, 1003, 'Pending', 'Order placed', '2026-10-15 09:05:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (10, 1003, 'Processing', '', '2026-10-16 09:05:00');
INSERT INTO orders (id, user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city, payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status, carrier, tracking_no, placed_at) VALUES (1004, 4, 'salma@demo.com', 'Salma Adel', '01234567890', '30 Makram Ebeid, Nasr City', 'Cairo', 'instapay', NULL, NULL, 1890.00, 0.00, 0.00, 1890.00, 'Pending', NULL, NULL, '2026-10-17 18:22:00');
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (6, 1004, 9, 'Wrap Midi Dress', 'dress', 'Rust', '#b25a3c', 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80', 'M', 1, 1250.00);
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (7, 1004, 13, 'Crossbody Bag', 'bag', 'Tan', '#b98b5f', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80', 'One Size', 1, 640.00);
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (11, 1004, 'Pending', 'Order placed', '2026-10-17 18:22:00');
INSERT INTO orders (id, user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city, payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status, carrier, tracking_no, placed_at) VALUES (1005, 3, 'omar@demo.com', 'Omar Hassan', '01123456789', '5 Mostafa Kamel, Smouha', 'Alexandria', 'cod', NULL, NULL, 2550.00, 0.00, 0.00, 2550.00, 'Delivered', 'Bosta', 'BST-3320017', '2026-09-02 11:10:00');
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (8, 1005, 4, 'Classic Denim Jacket', 'jacket', 'Indigo', '#3f5d85', 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&auto=format&fit=crop&q=80', 'L', 1, 1450.00);
INSERT INTO order_items (id, order_id, product_id, product_name, product_type, color_name, color_hex, image_url, size_label, quantity, unit_price_paid) VALUES (9, 1005, 7, 'Tailored Trousers', 'trousers', 'Navy', '#2a3550', 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&auto=format&fit=crop&q=80', 'L', 1, 1100.00);
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (12, 1005, 'Pending', 'Order placed', '2026-09-02 11:10:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (13, 1005, 'Processing', '', '2026-09-03 11:10:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (14, 1005, 'Shipped', '', '2026-09-04 11:10:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (15, 1005, 'Out for delivery', '', '2026-09-05 11:10:00');
INSERT INTO order_status_history (id, order_id, status, note, changed_at) VALUES (16, 1005, 'Delivered', '', '2026-09-06 11:10:00');

ALTER TABLE orders AUTO_INCREMENT = 1006;

-- 7. Occasions & Styles Seed Data (Shop by Occasion)
INSERT IGNORE INTO occasions (slug, name, description, sort_order) VALUES
  ('wedding', 'Wedding', 'Tailored suits, formal dresses and refined footwear', 1),
  ('engagement', 'Engagement', 'Celebration looks from silk midis to sharp tailoring', 2),
  ('birthday-party', 'Birthday Party', 'Statement pieces made for celebrating', 3),
  ('graduation', 'Graduation', 'Polished shirts, blazers, trousers and dresses', 4),
  ('university', 'University', 'Comfortable campus staples and effortless layers', 5),
  ('job-interview', 'Job Interview', 'Sharp office-ready pieces for first impressions', 6),
  ('dinner-date', 'Dinner Date', 'Elevated evening silhouettes and smart layers', 7),
  ('casual-outing', 'Casual Outing', 'Easy everyday looks for coffee runs and weekends', 8),
  ('vacation', 'Vacation', 'Breathable cottons, linen and packable essentials', 9);

INSERT IGNORE INTO styles (slug, name, description, sort_order) VALUES
  ('formal', 'Formal', 'Structured blazers, tailored trousers and formalwear', 1),
  ('casual', 'Casual', 'Relaxed everyday fits in cotton, linen and denim', 2),
  ('party', 'Party', 'Dress-up pieces with flow, shine and movement', 3),
  ('elegant', 'Elegant', 'Sophisticated drapes, knits and refined accents', 4),
  ('sporty', 'Sporty', 'Activewear and athletic-inspired layers', 5),
  ('streetwear', 'Streetwear', 'Oversized hoodies, bombers, cargos and graphic tees', 6);

INSERT IGNORE INTO product_occasions (product_id, occasion_id)
SELECT m.pid, o.id FROM (
  SELECT 1 AS pid, 'university' AS slug UNION ALL SELECT 1, 'casual-outing' UNION ALL SELECT 1, 'vacation'
  UNION ALL SELECT 2, 'graduation' UNION ALL SELECT 2, 'job-interview' UNION ALL SELECT 2, 'dinner-date' UNION ALL SELECT 2, 'casual-outing' UNION ALL SELECT 2, 'vacation'
  UNION ALL SELECT 3, 'university' UNION ALL SELECT 3, 'casual-outing'
  UNION ALL SELECT 4, 'university' UNION ALL SELECT 4, 'dinner-date' UNION ALL SELECT 4, 'casual-outing' UNION ALL SELECT 4, 'vacation'
  UNION ALL SELECT 5, 'university' UNION ALL SELECT 5, 'casual-outing'
  UNION ALL SELECT 6, 'university' UNION ALL SELECT 6, 'dinner-date' UNION ALL SELECT 6, 'casual-outing' UNION ALL SELECT 6, 'vacation'
  UNION ALL SELECT 7, 'wedding' UNION ALL SELECT 7, 'engagement' UNION ALL SELECT 7, 'graduation' UNION ALL SELECT 7, 'job-interview' UNION ALL SELECT 7, 'dinner-date'
  UNION ALL SELECT 8, 'engagement' UNION ALL SELECT 8, 'birthday-party' UNION ALL SELECT 8, 'graduation' UNION ALL SELECT 8, 'dinner-date' UNION ALL SELECT 8, 'vacation'
  UNION ALL SELECT 9, 'wedding' UNION ALL SELECT 9, 'engagement' UNION ALL SELECT 9, 'birthday-party' UNION ALL SELECT 9, 'graduation' UNION ALL SELECT 9, 'dinner-date' UNION ALL SELECT 9, 'vacation'
  UNION ALL SELECT 10, 'wedding' UNION ALL SELECT 10, 'engagement' UNION ALL SELECT 10, 'birthday-party' UNION ALL SELECT 10, 'graduation' UNION ALL SELECT 10, 'dinner-date'
  UNION ALL SELECT 11, 'university' UNION ALL SELECT 11, 'casual-outing' UNION ALL SELECT 11, 'vacation'
  UNION ALL SELECT 12, 'wedding' UNION ALL SELECT 12, 'engagement' UNION ALL SELECT 12, 'graduation' UNION ALL SELECT 12, 'job-interview' UNION ALL SELECT 12, 'dinner-date'
  UNION ALL SELECT 13, 'birthday-party' UNION ALL SELECT 13, 'university' UNION ALL SELECT 13, 'dinner-date' UNION ALL SELECT 13, 'casual-outing' UNION ALL SELECT 13, 'vacation'
  UNION ALL SELECT 14, 'university' UNION ALL SELECT 14, 'casual-outing' UNION ALL SELECT 14, 'vacation'
  UNION ALL SELECT 15, 'university' UNION ALL SELECT 15, 'job-interview' UNION ALL SELECT 15, 'dinner-date' UNION ALL SELECT 15, 'casual-outing'
  UNION ALL SELECT 16, 'birthday-party' UNION ALL SELECT 16, 'university' UNION ALL SELECT 16, 'casual-outing'
  UNION ALL SELECT 17, 'graduation' UNION ALL SELECT 17, 'job-interview' UNION ALL SELECT 17, 'dinner-date' UNION ALL SELECT 17, 'casual-outing'
) m INNER JOIN occasions o ON o.slug = m.slug;

INSERT IGNORE INTO product_styles (product_id, style_id)
SELECT m.pid, s.id FROM (
  SELECT 1 AS pid, 'casual' AS slug
  UNION ALL SELECT 2, 'formal' UNION ALL SELECT 2, 'casual'
  UNION ALL SELECT 3, 'casual' UNION ALL SELECT 3, 'streetwear'
  UNION ALL SELECT 4, 'casual' UNION ALL SELECT 4, 'streetwear'
  UNION ALL SELECT 5, 'casual' UNION ALL SELECT 5, 'streetwear'
  UNION ALL SELECT 6, 'casual'
  UNION ALL SELECT 7, 'formal' UNION ALL SELECT 7, 'elegant'
  UNION ALL SELECT 8, 'party' UNION ALL SELECT 8, 'elegant' UNION ALL SELECT 8, 'casual'
  UNION ALL SELECT 9, 'party' UNION ALL SELECT 9, 'elegant'
  UNION ALL SELECT 10, 'formal' UNION ALL SELECT 10, 'party' UNION ALL SELECT 10, 'elegant'
  UNION ALL SELECT 11, 'casual' UNION ALL SELECT 11, 'streetwear'
  UNION ALL SELECT 12, 'formal' UNION ALL SELECT 12, 'elegant'
  UNION ALL SELECT 13, 'casual' UNION ALL SELECT 13, 'elegant'
  UNION ALL SELECT 14, 'casual' UNION ALL SELECT 14, 'streetwear'
  UNION ALL SELECT 15, 'casual' UNION ALL SELECT 15, 'elegant'
  UNION ALL SELECT 16, 'casual' UNION ALL SELECT 16, 'streetwear'
  UNION ALL SELECT 17, 'formal' UNION ALL SELECT 17, 'casual'
) m INNER JOIN styles s ON s.slug = m.slug;
