<?php
declare(strict_types=1);

namespace Thread\Core\WeatherRule;

/**
 * Cold weather strategy (< 18°C): strictly winter clothes (hoodies, jackets, coats, warm layers). Never summer items.
 */
final class ColdWeatherStrategy implements WeatherRuleStrategy
{
    private const SUMMER_EXCLUDED_TYPES = ['tee', 'dress', 'skirt', 'shirt', 'shorts', 'tank'];

    public function name(): string
    {
        return 'cold';
    }

    public function label(): string
    {
        return 'Cold (below 18°C)';
    }

    public function supports(float $tempC, int $weatherCode): bool
    {
        return $tempC < 18.0;
    }

    public function select(array $inStockProducts): array
    {
        $winterItems = array_values(array_filter(
            $inStockProducts,
            static function (array $p): bool {
                if (($p['weatherSuitability'] ?? 'all') !== 'cold') {
                    return false;
                }
                if (in_array($p['type'] ?? '', self::SUMMER_EXCLUDED_TYPES, true)) {
                    return false;
                }
                return strcasecmp((string)($p['category'] ?? ''), 'Dresses') !== 0;
            }
        ));

        usort($winterItems, static function (array $a, array $b): int {
            $aWarm = in_array($a['type'] ?? '', ['hoodie', 'jacket', 'coat'], true) ? 0 : 1;
            $bWarm = in_array($b['type'] ?? '', ['hoodie', 'jacket', 'coat'], true) ? 0 : 1;
            return $aWarm <=> $bWarm;
        });

        if ($winterItems !== []) {
            return [
                'products'   => array_slice($winterItems, 0, 8),
                'exactMatch' => true,
                'headline'   => 'Winter hoodies, jackets & warm layers',
                'notice'     => null,
            ];
        }

        return [
            'products'   => [],
            'exactMatch' => false,
            'headline'   => 'Winter wardrobe',
            'notice'     => 'No winter items are currently in stock for temperatures below 18°C.',
        ];
    }
}
