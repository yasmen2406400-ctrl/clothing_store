<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\OpenMeteoClient;
use Thread\Core\Response;

Response::requireMethod('GET');

$q = trim((string)($_GET['q'] ?? ''));
if (mb_strlen($q) < 2) {
    Response::json(['ok' => true, 'results' => []]);
}
if (mb_strlen($q) > 80) {
    Response::json(['ok' => false, 'results' => [], 'error' => 'Search query is too long.'], 422);
}

$client = new OpenMeteoClient();
Response::json($client->searchCities($q));
