<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\OccasionRepositoryInterface;
use Thread\Core\OccasionService;

final class FakeOccasionRepo implements OccasionRepositoryInterface
{
    private array $occasions;
    private array $styles;
    private array $products;
    private array $prodOcc;
    private array $prodSty;

    public function __construct(array $occasions, array $styles, array $products, array $prodOcc, array $prodSty)
    {
        $this->occasions = $occasions;
        $this->styles    = $styles;
        $this->products  = $products;
        $this->prodOcc   = $prodOcc;
        $this->prodSty   = $prodSty;
    }

    public function listOccasions(): array { return $this->occasions; }
    public function listStyles(): array { return $this->styles; }

    public function getAllActiveProducts(): array
    {
        return array_values(array_filter($this->products, static fn($p): bool => !empty($p['active'])));
    }

    public function getActiveProductsByOccasion(string $occasionSlug): array
    {
        $ids = array_flip($this->prodOcc[$occasionSlug] ?? []);
        return array_values(array_filter($this->getAllActiveProducts(), static fn($p): bool => isset($ids[(int)$p['id']])));
    }

    public function getActiveProductsByStyle(string $styleSlug): array
    {
        $ids = array_flip($this->prodSty[$styleSlug] ?? []);
        return array_values(array_filter($this->getAllActiveProducts(), static fn($p): bool => isset($ids[(int)$p['id']])));
    }
}

function assertTrue(bool $cond, string $msg): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$msg}\n");
        exit(1);
    }
    echo "PASS: {$msg}\n";
}

$occasions = [
    ['id' => 1, 'slug' => 'wedding', 'name' => 'Wedding', 'description' => '', 'productCount' => 2],
    ['id' => 2, 'slug' => 'vacation', 'name' => 'Vacation', 'description' => '', 'productCount' => 0],
];
$styles = [
    ['id' => 1, 'slug' => 'formal', 'name' => 'Formal', 'description' => '', 'productCount' => 1],
    ['id' => 2, 'slug' => 'sporty', 'name' => 'Sporty', 'description' => '', 'productCount' => 0],
];
$products = [
    [
        'id' => 10, 'name' => 'Satin Evening Dress', 'category' => 'Dresses', 'price' => 1890.0, 'salePrice' => 1490.0,
        'stock' => ['S' => 3, 'M' => 0], 'colors' => [['name' => 'Burgundy', 'hex' => '#5c1f2b']], 'colorsOut' => [],
        'featured' => true, 'active' => true, 'added' => '2026-10-01',
    ],
    [
        'id' => 19, 'name' => 'Formal Blazer', 'category' => 'Outerwear', 'price' => 2400.0, 'salePrice' => null,
        'stock' => ['M' => 5], 'colors' => [['name' => 'Black', 'hex' => '#111111']], 'colorsOut' => [],
        'featured' => false, 'active' => true, 'added' => '2026-10-10',
    ],
    [
        'id' => 99, 'name' => 'Inactive Suit', 'category' => 'Outerwear', 'price' => 3000.0, 'salePrice' => null,
        'stock' => ['M' => 5], 'colors' => [['name' => 'Navy', 'hex' => '#112233']], 'colorsOut' => [],
        'featured' => false, 'active' => false, 'added' => '2026-10-12',
    ],
];
$prodOcc = ['wedding' => [10, 19, 99], 'vacation' => []];
$prodSty = ['formal' => [19], 'sporty' => []];

$service = new OccasionService(new FakeOccasionRepo($occasions, $styles, $products, $prodOcc, $prodSty));

// 1. Validation rejections
$badOcc = $service->browse(['occasion' => 'nonexistent']);
assertTrue($badOcc['ok'] === false && $badOcc['status'] === 422, 'Unknown occasion slug rejected with 422');

$badSty = $service->browse(['style' => 'cyberpunk']);
assertTrue($badSty['ok'] === false && $badSty['status'] === 422, 'Unknown style slug rejected with 422');

$badSort = $service->browse(['sort' => 'random']);
assertTrue($badSort['ok'] === false && $badSort['status'] === 422, 'Invalid sort rejected with 422');

$badRange = $service->browse(['min' => '1000', 'max' => '500']);
assertTrue($badRange['ok'] === false && $badRange['status'] === 422, 'Inverted price range rejected with 422');

// 2. Active-only filtering + occasion query
$wed = $service->browse(['occasion' => 'wedding', 'sort' => 'price-desc']);
$wedIds = array_column($wed['products'], 'id');
assertTrue($wed['ok'] === true && $wedIds === [19, 10], 'Wedding returns only active items (#19 before #10 on price-desc; inactive #99 excluded)');

// 3. Size & price filters
$wedSmall = $service->browse(['occasion' => 'wedding', 'size' => 'S', 'max' => '1600']);
assertTrue(count($wedSmall['products']) === 1 && $wedSmall['products'][0]['id'] === 10, 'Size + max price filter narrows Wedding results cleanly');

// 4. Empty occasion / empty style must NOT backfill unrelated products
$emptyOcc = $service->browse(['occasion' => 'vacation']);
assertTrue($emptyOcc['ok'] === true && count($emptyOcc['products']) === 0, 'Empty occasion returns 0 items (no backfill)');

$emptySty = $service->browse(['style' => 'sporty']);
assertTrue($emptySty['ok'] === true && count($emptySty['products']) === 0, 'Empty style returns 0 items (no backfill)');

echo "ALL OCCASION SERVICE TESTS PASSED\n";
