<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;
use PDOException;
use RuntimeException;

/**
 * Singleton wrapper around the PDO MySQL connection.
 * Ensures a single shared database connection per PHP request lifecycle.
 */
final class Database
{
    private static ?PDO $instance = null;

    private function __construct()
    {
    }

    private function __clone()
    {
    }

    public function __wakeup(): void
    {
        throw new RuntimeException('Cannot unserialize a singleton.');
    }

    /**
     * Return the shared PDO instance, creating it on first access.
     */
    public static function getConnection(?array $config = null): PDO
    {
        if (self::$instance instanceof PDO) {
            return self::$instance;
        }

        if ($config === null) {
            $configPath = __DIR__ . '/../../config/config.php';
            if (!is_file($configPath)) {
                throw new RuntimeException('Missing config/config.php. Copy config/config.example.php first.');
            }
            $all = require $configPath;
            $config = $all['db'] ?? [];
        }

        $host    = $config['host'] ?? '127.0.0.1';
        $port    = (int)($config['port'] ?? 3306);
        $name    = $config['name'] ?? 'Clothing_store';
        $user    = $config['user'] ?? 'root';
        $pass    = $config['pass'] ?? '';
        $charset = $config['charset'] ?? 'utf8mb4';

        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $host, $port, $name, $charset);

        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];

        try {
            self::$instance = new PDO($dsn, $user, $pass, $options);
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed: ' . $e->getMessage(), (int)$e->getCode(), $e);
        }

        return self::$instance;
    }

    /**
     * Allow tests to reset or inject a connection if needed.
     */
    public static function resetConnection(): void
    {
        self::$instance = null;
    }
}
