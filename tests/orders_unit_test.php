<?php
declare(strict_types=1);

// Split out of the former tests/core_units_test.php so that each feature owner has their own unit test file.
require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\OrderService;

function assertCase(bool $cond, string $id, string $msg): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL [{$id}]: {$msg}\n");
        exit(1);
    }
    echo "PASS [{$id}]: {$msg}\n";
}

// UT-05: OrderService::luhnValid, nextStatuses & formatPaymentLabel (SRS 5.14, 5.26, NFR-24)
assertCase(OrderService::luhnValid('4242424242424242') && !OrderService::luhnValid('4242424242424241'), 'UT-05', 'Luhn card check validates 4242... and rejects invalid check digit');
assertCase(OrderService::nextStatuses('Pending') === ['Processing', 'Cancelled'], 'UT-06', 'Order transitions from Pending allow Processing and Cancelled');
assertCase(OrderService::nextStatuses('Delivered') === [], 'UT-06b', 'Delivered order has no further transitions');
assertCase(OrderService::formatPaymentLabel('instapay', null) === 'InstaPay' && OrderService::formatPaymentLabel('card', '4242') === 'Card ending 4242', 'UT-07', 'Payment labels render legacy instapay and masked card numbers');

echo "ALL ORDER UNIT TESTS PASSED\n";
