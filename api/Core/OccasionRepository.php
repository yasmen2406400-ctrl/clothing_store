<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Repository contract for Shop by Occasion & Style browsing.
 */
interface OccasionRepositoryInterface
{
    /** @return array<int, array<string, mixed>> */
    public function listOccasions(): array;

    /** @return array<int, array<string, mixed>> */
    public function listStyles(): array;

    /** @return array<int, array<string, mixed>> */
    public function getAllActiveProducts(): array;

    /** @return array<int, array<string, mixed>> */
    public function getActiveProductsByOccasion(string $occasionSlug): array;

    /** @return array<int, array<string, mixed>> */
    public function getActiveProductsByStyle(string $styleSlug): array;
}

/**
 * MySQL-backed repository for occasions, styles, and multi-tagged active products.
 */
final class OccasionRepository implements OccasionRepositoryInterface
{
    private PDO $pdo;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public function listOccasions(): array
    {
        $sql = 'SELECT o.id, o.slug, o.name, o.description, o.sort_order,
                       COUNT(p.id) AS product_count
                FROM occasions o
                LEFT JOIN product_occasions po ON po.occasion_id = o.id
                LEFT JOIN products p ON p.id = po.product_id AND p.is_active = 1
                GROUP BY o.id
                ORDER BY o.sort_order ASC, o.id ASC';

        $out = [];
        foreach ($this->pdo->query($sql)->fetchAll() as $r) {
            $out[] = [
                'id'           => (int)$r['id'],
                'slug'         => (string)$r['slug'],
                'name'         => (string)$r['name'],
                'description'  => (string)$r['description'],
                'productCount' => (int)$r['product_count'],
            ];
        }
        return $out;
    }

    public function listStyles(): array
    {
        $sql = 'SELECT s.id, s.slug, s.name, s.description, s.sort_order,
                       COUNT(p.id) AS product_count
                FROM styles s
                LEFT JOIN product_styles ps ON ps.style_id = s.id
                LEFT JOIN products p ON p.id = ps.product_id AND p.is_active = 1
                GROUP BY s.id
                ORDER BY s.sort_order ASC, s.id ASC';

        $out = [];
        foreach ($this->pdo->query($sql)->fetchAll() as $r) {
            $out[] = [
                'id'           => (int)$r['id'],
                'slug'         => (string)$r['slug'],
                'name'         => (string)$r['name'],
                'description'  => (string)$r['description'],
                'productCount' => (int)$r['product_count'],
            ];
        }
        return $out;
    }

    public function getAllActiveProducts(): array
    {
        return Catalog::listProducts($this->pdo, true);
    }

    public function getActiveProductsByOccasion(string $occasionSlug): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT po.product_id
             FROM product_occasions po
             INNER JOIN occasions o ON o.id = po.occasion_id
             WHERE o.slug = ?'
        );
        $stmt->execute([$occasionSlug]);
        $ids = array_map('intval', array_column($stmt->fetchAll(), 'product_id'));
        if ($ids === []) {
            return [];
        }
        $idMap = array_flip($ids);
        return array_values(array_filter(
            $this->getAllActiveProducts(),
            static fn(array $p): bool => isset($idMap[(int)$p['id']])
        ));
    }

    public function getActiveProductsByStyle(string $styleSlug): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT ps.product_id
             FROM product_styles ps
             INNER JOIN styles s ON s.id = ps.style_id
             WHERE s.slug = ?'
        );
        $stmt->execute([$styleSlug]);
        $ids = array_map('intval', array_column($stmt->fetchAll(), 'product_id'));
        if ($ids === []) {
            return [];
        }
        $idMap = array_flip($ids);
        return array_values(array_filter(
            $this->getAllActiveProducts(),
            static fn(array $p): bool => isset($idMap[(int)$p['id']])
        ));
    }
}
