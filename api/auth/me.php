<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();
    $state = Auth::sessionState($pdo);

    if ($state['state'] !== 'valid' || $state['user'] === null) {
        Response::json([
            'ok'            => false,
            'authenticated' => false,
            'state'         => $state['state'],
            'user'          => null,
        ]);
    }

    Response::json([
        'ok'            => true,
        'authenticated' => true,
        'state'         => 'valid',
        'user'          => $state['user'],
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'authenticated' => false, 'state' => 'error', 'user' => null], 500);
}
