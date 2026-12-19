<?php
declare(strict_types=1);

namespace Thread\Core;

/**
 * Open-Meteo API client (no API key required).
 */
final class OpenMeteoClient implements WeatherProviderInterface
{
    /** @var array<int, string> */
    private const WMO_LABELS = [
        0  => 'Clear sky',
        1  => 'Mainly clear',
        2  => 'Partly cloudy',
        3  => 'Overcast',
        45 => 'Foggy',
        48 => 'Depositing rime fog',
        51 => 'Light drizzle',
        53 => 'Moderate drizzle',
        55 => 'Dense drizzle',
        56 => 'Freezing drizzle',
        57 => 'Heavy freezing drizzle',
        61 => 'Slight rain',
        63 => 'Moderate rain',
        65 => 'Heavy rain',
        66 => 'Freezing rain',
        67 => 'Heavy freezing rain',
        71 => 'Slight snow',
        73 => 'Moderate snow',
        75 => 'Heavy snow',
        77 => 'Snow grains',
        80 => 'Slight rain showers',
        81 => 'Moderate rain showers',
        82 => 'Violent rain showers',
        85 => 'Slight snow showers',
        86 => 'Heavy snow showers',
        95 => 'Thunderstorm',
        96 => 'Thunderstorm with hail',
        99 => 'Severe thunderstorm',
    ];

    public function getCurrentWeather(float $lat, float $lon): array
    {
        $url = sprintf(
            'https://api.open-meteo.com/v1/forecast?latitude=%.4F&longitude=%.4F&current=temperature_2m,weather_code&timezone=auto',
            $lat,
            $lon
        );

        $raw = $this->httpGet($url);
        if ($raw === null) {
            return ['ok' => false, 'error' => 'Live weather service is temporarily unavailable.'];
        }

        $data = json_decode($raw, true);
        if (
            !is_array($data)
            || !isset($data['current'])
            || !is_array($data['current'])
            || !isset($data['current']['temperature_2m'])
            || !isset($data['current']['weather_code'])
        ) {
            return ['ok' => false, 'error' => 'Weather service returned an unexpected response.'];
        }

        $temp = (float)$data['current']['temperature_2m'];
        $code = (int)$data['current']['weather_code'];

        return [
            'ok'          => true,
            'temperature' => round($temp, 1),
            'weatherCode' => $code,
            'condition'   => self::conditionLabel($code),
        ];
    }

    public static function conditionLabel(int $code): string
    {
        return self::WMO_LABELS[$code] ?? 'Variable weather';
    }

    /**
     * Search cities worldwide via the Open-Meteo Geocoding API (no API key required).
     *
     * @return array{ok: bool, results: array<int, array<string, mixed>>, error?: string}
     */
    public function searchCities(string $query): array
    {
        $q = trim($query);
        if (mb_strlen($q) < 2) {
            return ['ok' => true, 'results' => []];
        }

        $url = 'https://geocoding-api.open-meteo.com/v1/search?name='
            . rawurlencode($q)
            . '&count=8&language=en&format=json';

        $raw = $this->httpGet($url);
        if ($raw === null) {
            return ['ok' => false, 'results' => [], 'error' => 'City search service is temporarily unavailable.'];
        }

        $data = json_decode($raw, true);
        if (!is_array($data)) {
            return ['ok' => false, 'results' => [], 'error' => 'City search returned an unexpected response.'];
        }

        $rows = is_array($data['results'] ?? null) ? $data['results'] : [];
        $out  = [];
        foreach ($rows as $r) {
            if (!is_array($r) || !isset($r['name'], $r['latitude'], $r['longitude'])) {
                continue;
            }
            $name    = trim((string)$r['name']);
            $admin1  = trim((string)($r['admin1'] ?? ''));
            $country = trim((string)($r['country'] ?? ''));
            $parts   = array_values(array_filter([$name, $admin1, $country], static fn($v): bool => $v !== ''));
            $out[] = [
                'id'           => (int)($r['id'] ?? 0),
                'name'         => $name,
                'admin1'       => $admin1,
                'country'      => $country,
                'countryCode'  => (string)($r['country_code'] ?? ''),
                'latitude'     => (float)$r['latitude'],
                'longitude'    => (float)$r['longitude'],
                'displayLabel' => implode(', ', $parts),
            ];
        }

        return ['ok' => true, 'results' => $out];
    }

    private function httpGet(string $url): ?string
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            if ($ch === false) {
                return null;
            }
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_TIMEOUT        => 6,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_HTTPHEADER     => ['Accept: application/json', 'User-Agent: THREAD-Store/1.0'],
            ]);
            $body   = curl_exec($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if (is_string($body) && $status >= 200 && $status < 300) {
                return $body;
            }
            return null;
        }

        $ctx = stream_context_create([
            'http' => [
                'method'  => 'GET',
                'timeout' => 6,
                'header'  => "Accept: application/json\r\nUser-Agent: THREAD-Store/1.0\r\n",
            ],
        ]);
        $body = @file_get_contents($url, false, $ctx);
        return is_string($body) && $body !== '' ? $body : null;
    }
}
