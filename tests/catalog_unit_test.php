<?php
declare(strict_types=1);

// Split out of the former tests/core_units_test.php so that each feature owner has their own unit test file.
require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\Catalog;

function assertCase(bool $cond, string $id, string $msg): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL [{$id}]: {$msg}\n");
        exit(1);
    }
    echo "PASS [{$id}]: {$msg}\n";
}

// UT-03: Catalog::unitPrice & slugify & isValidImageUrl (SRS 5.1, 5.21, NFR-25)
assertCase(Catalog::unitPrice(1000.0, 750.0) === 750.0, 'UT-03', 'Valid lower sale_price overrides regular price');
assertCase(Catalog::unitPrice(70000.0, 0.0) === 70000.0, 'UT-03b', 'Zero sale_price ignored; falls back to regular price');
assertCase(Catalog::unitPrice(1000.0, 1200.0) === 1000.0, 'UT-03c', 'Sale price higher than regular price ignored');
assertCase(Catalog::slugify('Evening Wear & Silk') === 'evening-wear-silk', 'UT-04', 'Category slugification produces clean lowercase slug');
assertCase(Catalog::isValidImageUrl('https://images.unsplash.com/photo-1.jpg') && !Catalog::isValidImageUrl('javascript:alert(1)'), 'UT-04b', 'Image URL validator accepts HTTPS and blocks javascript: URI');

echo "ALL CATALOG UNIT TESTS PASSED\n";
