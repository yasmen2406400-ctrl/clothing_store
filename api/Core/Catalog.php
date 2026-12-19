<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Product catalogue and size chart queries backed by MySQL.
 */
final class Catalog
{
    /**
     * Load all products (optionally only active ones) with colors, images, and sizes.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function listProducts(PDO $pdo, bool $onlyActive = false): array
    {
        $sql = "SELECT p.id, c.name AS category, p.name, p.type_slug, p.size_group,
                       p.price, p.sale_price, p.style, p.occasion, p.description,
                       p.is_featured, p.is_active, p.added_at,
                       COALESCE(wt.weather_suitability, 'all') AS weather_suitability,
                       COALESCE(wt.is_waterproof, 0) AS is_waterproof
                FROM products p
                INNER JOIN categories c ON c.id = p.category_id
                LEFT JOIN product_weather_tags wt ON wt.product_id = p.id"
            . ($onlyActive ? ' WHERE p.is_active = 1' : '')
            . ' ORDER BY p.id ASC';

        $rows = $pdo->query($sql)->fetchAll();
        return self::hydrateProducts($pdo, $rows);
    }

    /**
     * Fetch a single formatted product by ID in O(1) queries.
     */
    public static function getProductById(PDO $pdo, int $productId): ?array
    {
        if ($productId <= 0) {
            return null;
        }
        $stmt = $pdo->prepare(
            "SELECT p.id, c.name AS category, p.name, p.type_slug, p.size_group,
                    p.price, p.sale_price, p.style, p.occasion, p.description,
                    p.is_featured, p.is_active, p.added_at,
                    COALESCE(wt.weather_suitability, 'all') AS weather_suitability,
                    COALESCE(wt.is_waterproof, 0) AS is_waterproof
             FROM products p
             INNER JOIN categories c ON c.id = p.category_id
             LEFT JOIN product_weather_tags wt ON wt.product_id = p.id
             WHERE p.id = ?
             LIMIT 1"
        );
        $stmt->execute([$productId]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $items = self::hydrateProducts($pdo, [$row]);
        return $items[0] ?? null;
    }

    /**
     * Hydrate product rows with child colors, images, sizes, occasions, and styles.
     *
     * @param array<int, array<string, mixed>> $rows
     * @return array<int, array<string, mixed>>
     */
    private static function hydrateProducts(PDO $pdo, array $rows): array
    {
        if ($rows === []) {
            return [];
        }

        $ids = array_map(static fn(array $r): int => (int)$r['id'], $rows);
        $ph  = implode(',', array_fill(0, count($ids), '?'));

        $colorsByProduct = [];
        $outByProduct    = [];
        $cStmt = $pdo->prepare(
            "SELECT product_id, name, hex, image_url, is_unavailable
             FROM product_colors
             WHERE product_id IN ({$ph})
             ORDER BY product_id ASC, sort_order ASC, id ASC"
        );
        $cStmt->execute($ids);
        foreach ($cStmt->fetchAll() as $c) {
            $pid = (int)$c['product_id'];
            $colorsByProduct[$pid][] = [
                'name'  => (string)$c['name'],
                'hex'   => (string)$c['hex'],
                'image' => $c['image_url'] !== null ? (string)$c['image_url'] : null,
            ];
            if ((int)$c['is_unavailable'] === 1) {
                $outByProduct[$pid][] = (string)$c['name'];
            }
        }

        $imagesByProduct = [];
        $iStmt = $pdo->prepare(
            "SELECT product_id, image_url
             FROM product_images
             WHERE product_id IN ({$ph})
             ORDER BY product_id ASC, is_main DESC, sort_order ASC, id ASC"
        );
        $iStmt->execute($ids);
        foreach ($iStmt->fetchAll() as $img) {
            $imagesByProduct[(int)$img['product_id']][] = (string)$img['image_url'];
        }

        $stockByProduct = [];
        $sStmt = $pdo->prepare(
            "SELECT product_id, size_label, stock
             FROM product_sizes
             WHERE product_id IN ({$ph})
             ORDER BY product_id ASC, sort_order ASC, id ASC"
        );
        $sStmt->execute($ids);
        foreach ($sStmt->fetchAll() as $sz) {
            $stockByProduct[(int)$sz['product_id']][(string)$sz['size_label']] = (int)$sz['stock'];
        }

        $occasionsByProduct = [];
        $oStmt = $pdo->prepare(
            "SELECT po.product_id, o.slug
             FROM product_occasions po
             INNER JOIN occasions o ON o.id = po.occasion_id
             WHERE po.product_id IN ({$ph})
             ORDER BY o.sort_order ASC, o.id ASC"
        );
        $oStmt->execute($ids);
        foreach ($oStmt->fetchAll() as $po) {
            $occasionsByProduct[(int)$po['product_id']][] = (string)$po['slug'];
        }

        $stylesByProduct = [];
        $stStmt = $pdo->prepare(
            "SELECT ps.product_id, s.slug
             FROM product_styles ps
             INNER JOIN styles s ON s.id = ps.style_id
             WHERE ps.product_id IN ({$ph})
             ORDER BY s.sort_order ASC, s.id ASC"
        );
        $stStmt->execute($ids);
        foreach ($stStmt->fetchAll() as $ps) {
            $stylesByProduct[(int)$ps['product_id']][] = (string)$ps['slug'];
        }

        $out = [];
        foreach ($rows as $r) {
            $pid       = (int)$r['id'];
            $priceVal  = (float)$r['price'];
            $rawSale   = $r['sale_price'] !== null ? (float)$r['sale_price'] : null;
            $validSale = ($rawSale !== null && $rawSale > 0.0 && $rawSale < $priceVal) ? $rawSale : null;
            $out[] = [
                'id'                 => $pid,
                'name'               => (string)$r['name'],
                'category'           => (string)$r['category'],
                'type'               => (string)$r['type_slug'],
                'group'              => (string)$r['size_group'],
                'price'              => $priceVal,
                'salePrice'          => $validSale,
                'colors'             => $colorsByProduct[$pid] ?? [],
                'colorsOut'          => $outByProduct[$pid] ?? [],
                'stock'              => $stockByProduct[$pid] ?? [],
                'style'              => (string)$r['style'],
                'occasion'           => (string)$r['occasion'],
                'added'              => (string)$r['added_at'],
                'featured'           => (bool)$r['is_featured'],
                'active'             => (bool)$r['is_active'],
                'desc'               => (string)$r['description'],
                'images'             => $imagesByProduct[$pid] ?? [],
                'weatherSuitability' => (string)$r['weather_suitability'],
                'waterproof'         => (bool)$r['is_waterproof'],
                'occasionsList'      => $occasionsByProduct[$pid] ?? [],
                'stylesList'         => $stylesByProduct[$pid] ?? [],
            ];
        }

        return $out;
    }

    /**
     * Load all categories with product counts, wallpapers, and default size groups.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function listCategories(PDO $pdo): array
    {
        $rows = $pdo->query(
            'SELECT c.id, c.name, c.slug, c.size_group, c.wallpaper_url, c.default_wallpaper_url, c.sort_order,
                    COUNT(p.id) AS product_count
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id
             GROUP BY c.id, c.name, c.slug, c.size_group, c.wallpaper_url, c.default_wallpaper_url, c.sort_order
             ORDER BY c.sort_order ASC, c.id ASC'
        )->fetchAll();

        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'id'               => (int)$r['id'],
                'name'             => (string)$r['name'],
                'slug'             => (string)$r['slug'],
                'sizeGroup'        => (string)$r['size_group'],
                'wallpaper'        => (string)$r['wallpaper_url'],
                'defaultWallpaper' => (string)$r['default_wallpaper_url'],
                'sortOrder'        => (int)$r['sort_order'],
                'productCount'     => (int)$r['product_count'],
            ];
        }
        return $out;
    }

    /**
     * Generate a URL-safe slug from a category name.
     */
    public static function slugify(string $name): string
    {
        $s = strtolower(trim($name));
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
        return trim($s, '-');
    }

    /**
     * Validate a wallpaper/product image URL (allows https://, http://, or assets/).
     */
    public static function isValidImageUrl(string $url): bool
    {
        $url = trim($url);
        if ($url === '' || strlen($url) > 500) {
            return false;
        }
        return (bool)(preg_match('/^https?:\/\//i', $url) || str_starts_with($url, 'assets/'));
    }

    /**
     * Load category wallpapers and default wallpapers keyed by category slug.
     *
     * @return array{wallpapers: array<string, string>, defaults: array<string, string>}
     */
    public static function categoryWallpapers(PDO $pdo): array
    {
        $wallpapers = [];
        $defaults   = [];
        foreach (self::listCategories($pdo) as $c) {
            $wallpapers[$c['slug']] = $c['wallpaper'];
            $defaults[$c['slug']]   = $c['defaultWallpaper'];
        }
        return ['wallpapers' => $wallpapers, 'defaults' => $defaults];
    }

    /**
     * Load Smart Size Finder charts formatted like SEED.sizeCharts.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function sizeCharts(PDO $pdo): array
    {
        $charts = [];
        foreach ($pdo->query('SELECT group_key, label FROM size_charts')->fetchAll() as $g) {
            $charts[(string)$g['group_key']] = [
                'label'  => (string)$g['label'],
                'fields' => [],
                'rows'   => [],
            ];
        }

        $rows = $pdo->query(
            'SELECT r.id AS row_id, r.group_key, r.size_label, g.field_key, g.min_cm, g.max_cm
             FROM size_chart_rows r
             INNER JOIN size_chart_ranges g ON g.row_id = r.id
             ORDER BY r.group_key ASC, r.sort_order ASC, r.id ASC, g.id ASC'
        )->fetchAll();

        $groupedRows = [];
        foreach ($rows as $r) {
            $gk    = (string)$r['group_key'];
            $rid   = (int)$r['row_id'];
            $field = (string)$r['field_key'];
            if (!isset($charts[$gk])) {
                continue;
            }
            if (!in_array($field, $charts[$gk]['fields'], true)) {
                $charts[$gk]['fields'][] = $field;
            }
            if (!isset($groupedRows[$gk][$rid])) {
                $groupedRows[$gk][$rid] = ['size' => (string)$r['size_label']];
            }
            $groupedRows[$gk][$rid][$field] = [(float)$r['min_cm'], (float)$r['max_cm']];
        }

        foreach ($groupedRows as $gk => $list) {
            $charts[$gk]['rows'] = array_values($list);
        }

        return $charts;
    }

    /**
     * Compute effective unit price for a product row.
     */
    public static function unitPrice(float $price, ?float $salePrice): float
    {
        if ($salePrice !== null && $salePrice > 0 && $salePrice < $price) {
            return $salePrice;
        }
        return $price;
    }
}
