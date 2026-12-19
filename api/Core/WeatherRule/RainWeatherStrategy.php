<?php
declare(strict_types=1);

namespace Thread\Core\WeatherRule;

/**
 * Rain strategy: waterproof items first, only if explicitly tagged waterproof.
 */
final class RainWeatherStrategy implements WeatherRuleStrategy
{
    /** Open-Meteo WMO codes indicating drizzle, rain, showers, or thunderstorms. */
    private const RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];

    public function name(): string
    {
        return 'rain';
    }

    public function label(): string
    {
        return 'Rainy weather';
    }

    public function supports(float $tempC, int $weatherCode): bool
    {
        return in_array($weatherCode, self::RAIN_CODES, true);
    }

    public function select(array $inStockProducts): array
    {
        $isOuterwearOrJacket = static fn(array $p): bool =>
            ($p['type'] ?? '') === 'jacket' || strcasecmp((string)($p['category'] ?? ''), 'Outerwear') === 0;

        $waterproofItems = array_values(array_filter(
            $inStockProducts,
            static fn(array $p): bool => !empty($p['waterproof'])
        ));

        if ($waterproofItems !== []) {
            usort($waterproofItems, static function (array $a, array $b) use ($isOuterwearOrJacket): int {
                return ($isOuterwearOrJacket($a) ? 0 : 1) <=> ($isOuterwearOrJacket($b) ? 0 : 1);
            });

            return [
                'products'   => array_slice($waterproofItems, 0, 8),
                'exactMatch' => true,
                'headline'   => 'Waterproof picks to keep you dry',
                'notice'     => null,
            ];
        }

        // Strict fallback when no waterproof item exists: only outerwear/jackets, never labeled waterproof
        $closestOuterwear = array_values(array_filter($inStockProducts, $isOuterwearOrJacket));
        return [
            'products'   => array_slice($closestOuterwear, 0, 8),
            'exactMatch' => false,
            'headline'   => $closestOuterwear !== [] ? 'Closest outerwear layers for rain' : 'Rainy-day wardrobe',
            'notice'     => $closestOuterwear !== []
                ? 'No waterproof items are currently in stock. Showing our closest jackets and outerwear instead (not waterproof).'
                : 'No waterproof items are currently in stock.',
        ];
    }
}
