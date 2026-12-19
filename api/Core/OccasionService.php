<?php
declare(strict_types=1);

namespace Thread\Core;

/**
 * Validates and serves Shop by Occasion & Style queries, facets, filters, and sorting.
 */
final class OccasionService
{
    public const VALID_SORTS = ['featured', 'price-asc', 'price-desc', 'newest'];

    private OccasionRepositoryInterface $repo;

    public function __construct(OccasionRepositoryInterface $repo)
    {
        $this->repo = $repo;
    }

    /**
     * Browse active products by occasion or style with optional category, size, color, price, and sort.
     *
     * @param array<string, mixed> $params
     * @return array<string, mixed>
     */
    public function browse(array $params): array
    {
        $occasions = $this->repo->listOccasions();
        $styles    = $this->repo->listStyles();

        $occMap = [];
        foreach ($occasions as $o) {
            $occMap[$o['slug']] = $o;
        }
        $styMap = [];
        foreach ($styles as $s) {
            $styMap[$s['slug']] = $s;
        }

        $occasionSlug = strtolower(trim((string)($params['occasion'] ?? '')));
        $styleSlug    = strtolower(trim((string)($params['style'] ?? '')));

        if ($occasionSlug !== '' && !isset($occMap[$occasionSlug])) {
            return ['ok' => false, 'status' => 422, 'error' => 'Selected occasion does not exist.'];
        }
        if ($styleSlug !== '' && !isset($styMap[$styleSlug])) {
            return ['ok' => false, 'status' => 422, 'error' => 'Selected style does not exist.'];
        }

        $sort = strtolower(trim((string)($params['sort'] ?? 'featured'))) ?: 'featured';
        if (!in_array($sort, self::VALID_SORTS, true)) {
            return ['ok' => false, 'status' => 422, 'error' => 'Invalid sort option.'];
        }

        $minRaw = trim((string)($params['min'] ?? ''));
        $maxRaw = trim((string)($params['max'] ?? ''));
        $minPrice = null;
        $maxPrice = null;

        if ($minRaw !== '') {
            if (!is_numeric($minRaw) || (float)$minRaw < 0) {
                return ['ok' => false, 'status' => 422, 'error' => 'Minimum price must be 0 or greater.'];
            }
            $minPrice = (float)$minRaw;
        }
        if ($maxRaw !== '') {
            if (!is_numeric($maxRaw) || (float)$maxRaw < 0) {
                return ['ok' => false, 'status' => 422, 'error' => 'Maximum price must be 0 or greater.'];
            }
            $maxPrice = (float)$maxRaw;
        }
        if ($minPrice !== null && $maxPrice !== null && $minPrice > $maxPrice) {
            return ['ok' => false, 'status' => 422, 'error' => 'Minimum price cannot exceed maximum price.'];
        }

        $catFilter   = trim((string)($params['cat'] ?? ''));
        $sizeFilter  = trim((string)($params['size'] ?? ''));
        $colorFilter = trim((string)($params['color'] ?? ''));

        // Select base pool strictly from occasion or style (only active products)
        if ($occasionSlug !== '' && $styleSlug !== '') {
            $byOcc = $this->repo->getActiveProductsByOccasion($occasionSlug);
            $bySty = $this->repo->getActiveProductsByStyle($styleSlug);
            $styIds = array_flip(array_map(static fn($p): int => (int)$p['id'], $bySty));
            $pool = array_values(array_filter($byOcc, static fn($p): bool => isset($styIds[(int)$p['id']])));
        } elseif ($occasionSlug !== '') {
            $pool = $this->repo->getActiveProductsByOccasion($occasionSlug);
        } elseif ($styleSlug !== '') {
            $pool = $this->repo->getActiveProductsByStyle($styleSlug);
        } else {
            $pool = $this->repo->getAllActiveProducts();
        }

        // Enforce active === true defensively
        $pool = array_values(array_filter($pool, static fn($p): bool => !empty($p['active'])));

        $facets = $this->buildFacets($pool);

        $filtered = array_values(array_filter($pool, static function (array $p) use ($catFilter, $sizeFilter, $colorFilter, $minPrice, $maxPrice): bool {
            if ($catFilter !== '' && strcasecmp((string)$p['category'], $catFilter) !== 0) {
                return false;
            }
            if ($sizeFilter !== '') {
                $stock = $p['stock'] ?? [];
                $matchedSize = false;
                foreach ($stock as $sz => $qty) {
                    if (strcasecmp((string)$sz, $sizeFilter) === 0 && (int)$qty > 0) {
                        $matchedSize = true;
                        break;
                    }
                }
                if (!$matchedSize) {
                    return false;
                }
            }
            if ($colorFilter !== '') {
                $outLower = array_map('strtolower', $p['colorsOut'] ?? []);
                $hasColor = false;
                foreach ($p['colors'] ?? [] as $c) {
                    $cName = (string)($c['name'] ?? '');
                    if (strcasecmp($cName, $colorFilter) === 0 && !in_array(strtolower($cName), $outLower, true)) {
                        $hasColor = true;
                        break;
                    }
                }
                if (!$hasColor) {
                    return false;
                }
            }
            $unit = Catalog::unitPrice((float)$p['price'], $p['salePrice'] !== null ? (float)$p['salePrice'] : null);
            if ($minPrice !== null && $unit < $minPrice) {
                return false;
            }
            if ($maxPrice !== null && $unit > $maxPrice) {
                return false;
            }
            return true;
        }));

        usort($filtered, static function (array $a, array $b) use ($sort): int {
            $pa = Catalog::unitPrice((float)$a['price'], $a['salePrice'] !== null ? (float)$a['salePrice'] : null);
            $pb = Catalog::unitPrice((float)$b['price'], $b['salePrice'] !== null ? (float)$b['salePrice'] : null);
            if ($sort === 'price-asc') {
                return $pa <=> $pb ?: ((int)$a['id'] <=> (int)$b['id']);
            }
            if ($sort === 'price-desc') {
                return $pb <=> $pa ?: ((int)$a['id'] <=> (int)$b['id']);
            }
            if ($sort === 'newest') {
                return strcmp((string)$b['added'], (string)$a['added']) ?: ((int)$b['id'] <=> (int)$a['id']);
            }
            return ((int)!empty($b['featured']) <=> (int)!empty($a['featured'])) ?: ((int)$a['id'] <=> (int)$b['id']);
        });

        $selectedType = $occasionSlug !== '' ? 'occasion' : ($styleSlug !== '' ? 'style' : null);
        $selectedMeta = $occasionSlug !== ''
            ? $occMap[$occasionSlug]
            : ($styleSlug !== '' ? $styMap[$styleSlug] : null);

        return [
            'ok'           => true,
            'status'       => 200,
            'occasions'    => $occasions,
            'styles'       => $styles,
            'selectedType' => $selectedType,
            'selected'     => $selectedMeta,
            'facets'       => $facets,
            'products'     => $filtered,
        ];
    }

    /**
     * @param array<int, array<string, mixed>> $pool
     * @return array{categories: string[], sizes: string[], colors: string[]}
     */
    private function buildFacets(array $pool): array
    {
        $cats   = [];
        $sizes  = [];
        $colors = [];

        foreach ($pool as $p) {
            $cat = trim((string)($p['category'] ?? ''));
            if ($cat !== '') {
                $cats[$cat] = true;
            }
            foreach (($p['stock'] ?? []) as $sz => $qty) {
                if ((int)$qty > 0) {
                    $sizes[(string)$sz] = true;
                }
            }
            $outLower = array_map('strtolower', $p['colorsOut'] ?? []);
            foreach (($p['colors'] ?? []) as $c) {
                $cn = trim((string)($c['name'] ?? ''));
                if ($cn !== '' && !in_array(strtolower($cn), $outLower, true)) {
                    $colors[$cn] = true;
                }
            }
        }

        return [
            'categories' => array_keys($cats),
            'sizes'      => array_keys($sizes),
            'colors'     => array_keys($colors),
        ];
    }
}
