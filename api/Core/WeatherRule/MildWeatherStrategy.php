<?php
declare(strict_types=1);

namespace Thread\Core\WeatherRule;

/**
 * Mild weather strategy (18–27°C): strictly light layers and mid-season pieces.
 */
final class MildWeatherStrategy implements WeatherRuleStrategy
{
    public function name(): string
    {
        return 'mild';
    }

    public function label(): string
    {
        return 'Mild (18–27°C)';
    }

    public function supports(float $tempC, int $weatherCode): bool
    {
        return $tempC >= 18.0 && $tempC < 28.0;
    }

    public function select(array $inStockProducts): array
    {
        $mildItems = array_values(array_filter(
            $inStockProducts,
            static fn(array $p): bool => ($p['weatherSuitability'] ?? 'all') === 'mild'
        ));

        if ($mildItems !== []) {
            return [
                'products'   => array_slice($mildItems, 0, 8),
                'exactMatch' => true,
                'headline'   => 'Light layers & mid-season picks',
                'notice'     => null,
            ];
        }

        return [
            'products'   => [],
            'exactMatch' => false,
            'headline'   => 'Mid-season layers',
            'notice'     => 'No mid-season layers are currently in stock for 18–27°C.',
        ];
    }
}
