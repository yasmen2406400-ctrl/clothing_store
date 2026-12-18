<?php
declare(strict_types=1);

require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Catalog.php';
require_once __DIR__ . '/CartService.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/ChatService.php';
require_once __DIR__ . '/WeatherRepository.php';
require_once __DIR__ . '/WeatherProviderInterface.php';
require_once __DIR__ . '/OpenMeteoClient.php';
require_once __DIR__ . '/WeatherRule/WeatherRuleStrategy.php';
require_once __DIR__ . '/WeatherRule/RainWeatherStrategy.php';
require_once __DIR__ . '/WeatherRule/HotWeatherStrategy.php';
require_once __DIR__ . '/WeatherRule/ColdWeatherStrategy.php';
require_once __DIR__ . '/WeatherRule/MildWeatherStrategy.php';
require_once __DIR__ . '/WeatherRecommendationService.php';
require_once __DIR__ . '/OccasionRepository.php';
require_once __DIR__ . '/OccasionService.php';
