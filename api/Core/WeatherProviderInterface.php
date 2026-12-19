<?php
declare(strict_types=1);

namespace Thread\Core;

/**
 * Contract for fetching current weather conditions by coordinates.
 */
interface WeatherProviderInterface
{
    /**
     * Fetch current temperature (°C) and WMO weather code for given coordinates.
     *
     * @return array{ok: bool, temperature?: float, weatherCode?: int, condition?: string, error?: string}
     */
    public function getCurrentWeather(float $lat, float $lon): array;
}
