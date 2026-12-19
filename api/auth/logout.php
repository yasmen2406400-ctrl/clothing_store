<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Response;

Response::requireMethod('POST', 'GET');
Auth::logoutSession();
Response::json(['ok' => true]);
