<?php
declare(strict_types=1);

namespace Thread\Core;

/**
 * Shared HTTP JSON response, request parsing, and configuration helpers.
 */
final class Response
{
    private static ?array $configCache = null;

    /**
     * Load and cache application configuration from config/config.php.
     */
    public static function config(): array
    {
        if (self::$configCache !== null) {
            return self::$configCache;
        }

        $path = __DIR__ . '/../../config/config.php';
        if (!is_file($path)) {
            throw new \RuntimeException('Missing config/config.php.');
        }

        self::$configCache = require $path;
        return self::$configCache;
    }

    /**
     * Send a JSON response with no-store caching headers and terminate execution.
     */
    public static function json(array $payload, int $status = 200): never
    {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
        }

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    /**
     * Enforce an allowed HTTP method for the current endpoint.
     */
    public static function requireMethod(string ...$methods): void
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $allowed = array_map('strtoupper', $methods);
        if (!in_array($method, $allowed, true)) {
            if (!headers_sent()) {
                header('Allow: ' . implode(', ', $allowed));
            }
            self::json(['ok' => false, 'error' => 'Method not allowed.'], 405);
        }
    }

    /**
     * Parse the request body as JSON into an associative array.
     */
    public static function readJsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $data = json_decode($raw, true);
        if (!is_array($data)) {
            self::json(['ok' => false, 'error' => 'Invalid JSON request body.'], 400);
        }

        return $data;
    }
}
