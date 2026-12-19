<?php
declare(strict_types=1);

// Split out of the former tests/core_units_test.php so that each feature owner has their own unit test file.
require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\Auth;

function assertCase(bool $cond, string $id, string $msg): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL [{$id}]: {$msg}\n");
        exit(1);
    }
    echo "PASS [{$id}]: {$msg}\n";
}

// UT-01: Auth::passwordIssues & normalizePhone / isValidPhone (SRS 5.4, 5.5, NFR-08, NFR-09)
$weakIssues = Auth::passwordIssues('short');
assertCase(count($weakIssues) === 2, 'UT-01', 'Weak password "short" fails length and digit checks (2 issues)');
assertCase(Auth::passwordIssues('Strong@123') === [], 'UT-01b', 'Strong password Strong@123 satisfies policy');
assertCase(Auth::isValidPhone(Auth::normalizePhone('010-1234-5678')), 'UT-02', 'Egyptian phone normalization & format validation succeeds');
assertCase(!Auth::isValidPhone('12345'), 'UT-02b', 'Invalid short phone rejected');

echo "ALL AUTH UNIT TESTS PASSED\n";
