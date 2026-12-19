<?php
declare(strict_types=1);

namespace Thread\Core\WeatherRule;

/**
 * Strategy contract for selecting wardrobe items given current weather conditions.
 */
interface WeatherRuleStrategy
{
    /** Machine-readable rule identifier: rain, hot, mild, cold. */
    public function name(): string;

    /** Short user-facing label for the weather band. */
    public function label(): string;

    /** Return true if this strategy governs the given temperature and WMO weather code. */
    public function supports(float $tempC, int $weatherCode): bool;

    /**
     * Select matching active in-stock products (or closest fallback if no exact match exists).
     *
     * @param array<int, array<string, mixed>> $inStockProducts
     * @return array{products: array<int, array<string, mixed>>, exactMatch: bool, headline: string, notice: ?string}
     */
    public function select(array $inStockProducts): array;
}
