<?php
declare(strict_types=1);

// Split out of the former tests/core_units_test.php so that each feature owner has their own unit test file.
require_once __DIR__ . '/../api/Core/bootstrap.php';

use Thread\Core\ChatService;

function assertCase(bool $cond, string $id, string $msg): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL [{$id}]: {$msg}\n");
        exit(1);
    }
    echo "PASS [{$id}]: {$msg}\n";
}

// UT-08: ChatService::validateBody (Post-SRS addition: Support Chat)
assertCase(ChatService::validateBody('   ') !== null, 'UT-08', 'Whitespace-only chat message rejected');
assertCase(ChatService::validateBody(str_repeat('x', 2001)) !== null, 'UT-08b', 'Over-length (>2000 chars) chat message rejected');
assertCase(ChatService::validateBody('Hello, checking order #1010') === null, 'UT-08c', 'Valid support chat message accepted');

echo "ALL CHAT UNIT TESTS PASSED\n";
