<?php
declare(strict_types=1);

/**
 * Example configuration file.
 * Copy this file to config/config.php and fill in your local MySQL credentials.
 * config/config.php is excluded from Git via .gitignore.
 */
return [
    'db' => [
        'host'    => '127.0.0.1',
        'port'    => 3306,
        'name'    => 'Clothing_store',
        'user'    => 'root',
        'pass'    => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        'currency'         => 'EGP',
        'free_shipping'    => 1500.00,
        'shipping_fee'     => 60.00,
        'session_minutes'  => 30,
        'max_cart_qty'     => 10,
        'reset_log_path'   => __DIR__ . '/../storage/logs/password_resets.log',
    ],
];
