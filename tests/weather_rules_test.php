<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\ProductWeatherRepositoryInterface;
use Thread\Core\WeatherProviderInterface;
use Thread\Core\WeatherRecommendationService;

final class FakeWeatherProvider implements WeatherProviderInterface
{
    /** @var array<string, mixed> */
    private array $response;

    public function __construct(array $response)
    {
        $this->response = $response;
    }

    public function getCurrentWeather(float $lat, float $lon): array
    {
        return $this->response;
    }
}

final class FakeProductRepository implements ProductWeatherRepositoryInterface
{
    /** @var array<int, array<string, mixed>> */
    private array $allProducts;

    public function __construct(array $allProducts)
    {
        $this->allProducts = $allProducts;
    }

    public function getActiveInStockProducts(): array
    {
        return array_values(array_filter($this->allProducts, static function (array $p): bool {
            if (empty($p['active'])) {
                return false;
            }
            $totalStock = array_sum(array_map('intval', $p['stock'] ?? []));
            return $totalStock > 0;
        }));
    }
}

function assertTrue(bool $cond, string $message): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$message}\n");
        exit(1);
    }
    echo "PASS: {$message}\n";
}

$catalogFixture = [
    [
        'id' => 1, 'name' => 'Essential Cotton Tee', 'category' => 'Tops', 'type' => 'tee',
        'price' => 450, 'salePrice' => null, 'stock' => ['M' => 5], 'active' => true,
        'weatherSuitability' => 'hot', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
    [
        'id' => 2, 'name' => 'Inactive Linen Shirt', 'category' => 'Tops', 'type' => 'shirt',
        'price' => 890, 'salePrice' => null, 'stock' => ['M' => 5], 'active' => false,
        'weatherSuitability' => 'hot', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
    [
        'id' => 3, 'name' => 'Out-of-Stock Cotton Tee', 'category' => 'Tops', 'type' => 'tee',
        'price' => 490, 'salePrice' => null, 'stock' => ['M' => 0], 'active' => true,
        'weatherSuitability' => 'hot', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
    [
        'id' => 4, 'name' => 'Classic Denim Jacket', 'category' => 'Outerwear', 'type' => 'jacket',
        'price' => 1650, 'salePrice' => null, 'stock' => ['L' => 4], 'active' => true,
        'weatherSuitability' => 'mild', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
    [
        'id' => 5, 'name' => 'Oversized Hoodie', 'category' => 'Tops', 'type' => 'hoodie',
        'price' => 1290, 'salePrice' => null, 'stock' => ['M' => 8], 'active' => true,
        'weatherSuitability' => 'cold', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
    [
        'id' => 6, 'name' => 'Bomber Jacket', 'category' => 'Outerwear', 'type' => 'jacket',
        'price' => 1950, 'salePrice' => null, 'stock' => ['M' => 3], 'active' => true,
        'weatherSuitability' => 'cold', 'waterproof' => false, 'images' => [], 'colors' => [],
    ],
];

$repo = new FakeProductRepository($catalogFixture);

// 1. Hot rule (>= 28°C): strictly summer items only, excludes inactive, 0-stock, and winter/mild layers
$hotRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 30.0, 'weatherCode' => 0, 'condition' => 'Clear sky']),
    $repo
))->recommendForCity('cairo');
assertTrue($hotRes['ok'] === true && $hotRes['rule'] === 'hot', 'Hot rule selected at 30.0°C');
assertTrue(count($hotRes['products']) === 1 && $hotRes['products'][0]['id'] === 1, 'Hot rule selects only summer items and excludes inactive/0-stock/jackets/hoodies');

// 2. Mild rule (18-27°C): strictly mid-season layers
$mildRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 22.0, 'weatherCode' => 2, 'condition' => 'Partly cloudy']),
    $repo
))->recommendForCity('alexandria');
assertTrue($mildRes['ok'] === true && $mildRes['rule'] === 'mild', 'Mild rule selected at 22.0°C');
assertTrue(count($mildRes['products']) === 1 && $mildRes['products'][0]['id'] === 4, 'Mild rule selects light layer jacket');

// 3. Cold rule (< 18°C): strictly winter hoodies/jackets/warm layers, never filled with summer or mild items
$coldRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 12.0, 'weatherCode' => 1, 'condition' => 'Mainly clear']),
    $repo
))->recommendForCity('cairo');
assertTrue($coldRes['ok'] === true && $coldRes['rule'] === 'cold', 'Cold rule selected at 12.0°C');
$coldIds = array_column($coldRes['products'], 'id');
assertTrue(count($coldIds) === 2 && in_array(5, $coldIds, true) && in_array(6, $coldIds, true), 'Cold rule selects only the 2 cold winter items without filling with unsuitable items');

// Verify strict disjointness between 12°C and 30°C
$hotIds = array_column($hotRes['products'], 'id');
assertTrue(array_intersect($coldIds, $hotIds) === [], '12°C and 30°C recommendations are strictly disjoint');

// Verify empty match does NOT backfill unsuitable items
$noColdRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 12.0, 'weatherCode' => 0, 'condition' => 'Clear sky']),
    new FakeProductRepository([$catalogFixture[0], $catalogFixture[3]]) // only hot & mild items
))->recommendForCity('cairo');
assertTrue($noColdRes['exactMatch'] === false && count($noColdRes['products']) === 0, 'Cold rule returns 0 items instead of backfilling summer/mild clothes');

// 4a. Rain rule with NO waterproof items: says nothing matched and shows closest outerwear without claiming waterproof
$rainFallbackRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 19.0, 'weatherCode' => 63, 'condition' => 'Moderate rain']),
    $repo
))->recommendForCity('alexandria');
assertTrue($rainFallbackRes['ok'] === true && $rainFallbackRes['rule'] === 'rain', 'Rain rule overrides temperature on WMO code 63');
assertTrue($rainFallbackRes['exactMatch'] === false && str_contains((string)$rainFallbackRes['notice'], 'No waterproof items'), 'Rain fallback explains no waterproof items matched');
assertTrue(count($rainFallbackRes['products']) > 0, 'Rain fallback returns closest outerwear items');
foreach ($rainFallbackRes['products'] as $p) {
    assertTrue($p['waterproof'] === false, "Fallback product #{$p['id']} is NOT labeled waterproof");
}

// 4b. Rain rule WITH a tagged waterproof jacket: selects ONLY waterproof items, does not pad with non-waterproof
$catalogWithWaterproof = $catalogFixture;
$catalogWithWaterproof[] = [
    'id' => 99, 'name' => 'Storm Shell Rain Jacket', 'category' => 'Outerwear', 'type' => 'jacket',
    'price' => 2400, 'salePrice' => null, 'stock' => ['M' => 6], 'active' => true,
    'weatherSuitability' => 'cold', 'waterproof' => true, 'images' => [], 'colors' => [],
];
$rainExactRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => true, 'temperature' => 16.0, 'weatherCode' => 80, 'condition' => 'Slight rain showers']),
    new FakeProductRepository($catalogWithWaterproof)
))->recommendForCity('cairo');
assertTrue($rainExactRes['exactMatch'] === true && count($rainExactRes['products']) === 1 && $rainExactRes['products'][0]['id'] === 99, 'Rain rule picks only tagged waterproof jacket when in stock');
assertTrue($rainExactRes['products'][0]['waterproof'] === true, 'Tagged waterproof jacket keeps waterproof=true');

// 5. Weather API failure: graceful friendly error, no uncaught exception
$failRes = (new WeatherRecommendationService(
    new FakeWeatherProvider(['ok' => false, 'error' => 'Live weather service is temporarily unavailable.']),
    $repo
))->recommendForCity('cairo');
assertTrue($failRes['ok'] === false && str_contains((string)$failRes['error'], 'unavailable'), 'Weather API failure returns friendly error state');

echo "ALL WEATHER RULE TESTS PASSED\n";
