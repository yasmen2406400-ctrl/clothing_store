<?php
declare(strict_types=1);

namespace Thread\Core;

use Thread\Core\WeatherRule\ColdWeatherStrategy;
use Thread\Core\WeatherRule\HotWeatherStrategy;
use Thread\Core\WeatherRule\MildWeatherStrategy;
use Thread\Core\WeatherRule\RainWeatherStrategy;
use Thread\Core\WeatherRule\WeatherRuleStrategy;

/**
 * Coordinates weather lookup, Strategy rule evaluation, and active in-stock product selection.
 */
final class WeatherRecommendationService
{
    private WeatherProviderInterface $provider;
    private ProductWeatherRepositoryInterface $repository;
    /** @var WeatherRuleStrategy[] */
    private array $strategies;

    /**
     * @param WeatherRuleStrategy[]|null $strategies
     */
    public function __construct(
        WeatherProviderInterface $provider,
        ProductWeatherRepositoryInterface $repository,
        ?array $strategies = null
    ) {
        $this->provider   = $provider;
        $this->repository = $repository;
        $this->strategies = $strategies ?? [
            new RainWeatherStrategy(),
            new HotWeatherStrategy(),
            new ColdWeatherStrategy(),
            new MildWeatherStrategy(),
        ];
    }

    /**
     * Recommend wardrobe items for a preset Egyptian city key.
     *
     * @return array<string, mixed>
     */
    public function recommendForCity(?string $cityKey): array
    {
        $city = WeatherRepository::resolveCity($cityKey);
        return $this->recommendForCoordinates($city['lat'], $city['lon'], $city['name'], $city['key']);
    }

    /**
     * Recommend wardrobe items for arbitrary coordinates (or browser geolocation).
     *
     * @return array<string, mixed>
     */
    public function recommendForCoordinates(
        float $lat,
        float $lon,
        string $locationLabel = 'Your location',
        ?string $cityKey = null
    ): array {
        $cities = WeatherRepository::listCities();
        $weather = $this->provider->getCurrentWeather($lat, $lon);

        if (empty($weather['ok'])) {
            return [
                'ok'     => false,
                'city'   => $locationLabel,
                'cityKey'=> $cityKey ?? 'cairo',
                'cities' => $cities,
                'error'  => (string)($weather['error'] ?? 'Live weather service is temporarily unavailable.'),
            ];
        }

        $tempC       = (float)$weather['temperature'];
        $weatherCode = (int)$weather['weatherCode'];
        $condition   = (string)($weather['condition'] ?? 'Clear sky');

        $strategy = $this->resolveStrategy($tempC, $weatherCode);
        $inStock  = $this->repository->getActiveInStockProducts();
        $result   = $strategy->select($inStock);

        return [
            'ok'          => true,
            'city'        => $locationLabel,
            'cityKey'     => $cityKey,
            'cities'      => $cities,
            'temperature' => $tempC,
            'weatherCode' => $weatherCode,
            'condition'   => $condition,
            'rule'        => $strategy->name(),
            'ruleLabel'   => $strategy->label(),
            'headline'    => $result['headline'],
            'exactMatch'  => $result['exactMatch'],
            'notice'      => $result['notice'],
            'products'    => array_values($result['products']),
        ];
    }

    private function resolveStrategy(float $tempC, int $weatherCode): WeatherRuleStrategy
    {
        foreach ($this->strategies as $strategy) {
            if ($strategy->supports($tempC, $weatherCode)) {
                return $strategy;
            }
        }
        return new MildWeatherStrategy();
    }
}
