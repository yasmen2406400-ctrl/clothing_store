<?php
declare(strict_types=1);

namespace Thread\Core\WeatherRule;

/**
 * Hot weather strategy (>= 28°C): strictly summer clothes (light tees, dresses, skirts, cotton). Never jackets or hoodies.
 */
final class HotWeatherStrategy implements WeatherRuleStrategy
{
    private const WINTER_EXCLUDED_TYPES = ['jacket', 'hoodie', 'coat'];

    public function name(): string
    {
        return 'hot';
    }

    public function label(): string
    {
        return 'Hot (28°C+)';
    }

    public function supports(float $tempC, int $weatherCode): bool
    {
        return $tempC >= 28.0;
    }

    public function select(array $inStockProducts): array
    {
        $summerItems = array_values(array_filter(
            $inStockProducts,
            static function (array $p): bool {
                if (($p['weatherSuitability'] ?? 'all') !== 'hot') {
                    return false;
                }
                if (in_array($p['type'] ?? '', self::WINTER_EXCLUDED_TYPES, true)) {
                    return false;
                }
                return strcasecmp((string)($p['category'] ?? ''), 'Outerwear') !== 0;
            }
        ));

        if ($summerItems !== []) {
            return [
                'products'   => array_slice($summerItems, 0, 8),
                'exactMatch' => true,
                'headline'   => 'Summer cotton, light tees, skirts & dresses',
                'notice'     => null,
            ];
        }

        return [
            'products'   => [],
            'exactMatch' => false,
            'headline'   => 'Summer wardrobe',
            'notice'     => 'No summer items are currently in stock for 28°C+ weather.',
        ];
    }
}
