<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Database;
use Thread\Core\OpenMeteoClient;
use Thread\Core\Response;
use Thread\Core\WeatherProviderInterface;
use Thread\Core\WeatherRecommendationService;
use Thread\Core\WeatherRepository;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();

    // Optional test mode (?test_temp=12 or ?test_temp=30, optional &test_rain=1)
    $testTempRaw = $_GET['test_temp'] ?? null;
    if ($testTempRaw !== null && $testTempRaw !== '' && is_numeric($testTempRaw)) {
        $testTemp = max(-60.0, min(60.0, (float)$testTempRaw));
        $isTestRain = !empty($_GET['test_rain']) && (string)$_GET['test_rain'] === '1';
        $provider = new class ($testTemp, $isTestRain) implements WeatherProviderInterface {
            private float $temp;
            private bool $rain;

            public function __construct(float $temp, bool $rain)
            {
                $this->temp = $temp;
                $this->rain = $rain;
            }

            public function getCurrentWeather(float $lat, float $lon): array
            {
                return [
                    'ok'          => true,
                    'temperature' => round($this->temp, 1),
                    'weatherCode' => $this->rain ? 63 : 0,
                    'condition'   => ($this->rain ? 'Moderate rain' : 'Clear sky') . ' (test mode)',
                ];
            }
        };
    } else {
        $provider = new OpenMeteoClient();
    }

    $service = new WeatherRecommendationService(
        $provider,
        new WeatherRepository($pdo)
    );

    $latRaw = $_GET['lat'] ?? null;
    $lonRaw = $_GET['lon'] ?? null;

    if ($latRaw !== null && $lonRaw !== null && is_numeric($latRaw) && is_numeric($lonRaw)) {
        $lat = (float)$latRaw;
        $lon = (float)$lonRaw;
        if ($lat < -90.0 || $lat > 90.0 || $lon < -180.0 || $lon > 180.0) {
            Response::json(['ok' => false, 'error' => 'Coordinates out of range.'], 422);
        }
        $label = trim((string)($_GET['label'] ?? 'Your location')) ?: 'Your location';
        Response::json($service->recommendForCoordinates($lat, $lon, mb_substr($label, 0, 80), null));
    }

    $cityKey = isset($_GET['city']) ? (string)$_GET['city'] : 'cairo';
    Response::json($service->recommendForCity($cityKey));
} catch (\Throwable $e) {
    Response::json([
        'ok'     => false,
        'city'   => 'Cairo',
        'cities' => WeatherRepository::listCities(),
        'error'  => 'Could not load weather-based recommendations right now.',
    ]);
}
