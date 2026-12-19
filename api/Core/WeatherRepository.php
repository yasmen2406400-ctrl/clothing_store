<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Data access contract for active, in-stock products with weather tags.
 */
interface ProductWeatherRepositoryInterface
{
    /**
     * Return all active products that currently have total stock > 0.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getActiveInStockProducts(): array;
}

/**
 * MySQL-backed repository for weather recommendations and Egyptian city presets.
 */
final class WeatherRepository implements ProductWeatherRepositoryInterface
{
    public const CITIES = [
        'cairo'         => ['name' => 'Cairo', 'lat' => 30.0444, 'lon' => 31.2357],
        'alexandria'    => ['name' => 'Alexandria', 'lat' => 31.2001, 'lon' => 29.9187],
        'giza'          => ['name' => 'Giza', 'lat' => 30.0131, 'lon' => 31.2089],
        'sharm'         => ['name' => 'Sharm El Sheikh', 'lat' => 27.9158, 'lon' => 34.3300],
        'hurghada'      => ['name' => 'Hurghada', 'lat' => 27.2579, 'lon' => 33.8116],
        'luxor'         => ['name' => 'Luxor', 'lat' => 25.6872, 'lon' => 32.6396],
        'aswan'         => ['name' => 'Aswan', 'lat' => 24.0889, 'lon' => 32.8998],
        'mansoura'      => ['name' => 'Mansoura', 'lat' => 31.0409, 'lon' => 31.3785],
    ];

    private PDO $pdo;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    /**
     * {@inheritDoc}
     */
    public function getActiveInStockProducts(): array
    {
        $allActive = Catalog::listProducts($this->pdo, true);
        return array_values(array_filter($allActive, static function (array $p): bool {
            if (empty($p['active'])) {
                return false;
            }
            $totalStock = array_sum(array_map('intval', $p['stock'] ?? []));
            return $totalStock > 0;
        }));
    }

    /**
     * Resolve an Egyptian city key to its preset coordinates (defaults to Cairo).
     *
     * @return array{key: string, name: string, lat: float, lon: float}
     */
    public static function resolveCity(?string $cityKey): array
    {
        $key = strtolower(trim((string)$cityKey));
        if (!isset(self::CITIES[$key])) {
            $key = 'cairo';
        }
        $city = self::CITIES[$key];
        return [
            'key'  => $key,
            'name' => $city['name'],
            'lat'  => (float)$city['lat'],
            'lon'  => (float)$city['lon'],
        ];
    }

    /**
     * List supported Egyptian cities for the frontend city picker.
     *
     * @return array<int, array{key: string, name: string}>
     */
    public static function listCities(): array
    {
        $out = [];
        foreach (self::CITIES as $key => $c) {
            $out[] = ['key' => $key, 'name' => $c['name']];
        }
        return $out;
    }
}
