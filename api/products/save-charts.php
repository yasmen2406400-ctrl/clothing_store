<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body   = Response::readJsonBody();
$charts = is_array($body['charts'] ?? null) ? $body['charts'] : [];

if ($charts === []) {
    Response::json(['ok' => false, 'error' => 'Size chart data is required.'], 422);
}

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    // Validate every range before modifying DB
    foreach ($charts as $groupKey => $chart) {
        if (!is_array($chart) || !is_array($chart['rows'] ?? null) || !is_array($chart['fields'] ?? null)) {
            Response::json(['ok' => false, 'error' => 'Invalid size chart structure.'], 422);
        }
        $label = (string)($chart['label'] ?? $groupKey);
        foreach ($chart['rows'] as $row) {
            $sz = (string)($row['size'] ?? '');
            foreach ($chart['fields'] as $field) {
                $pair = $row[$field] ?? null;
                if (!is_array($pair) || count($pair) < 2 || !is_numeric($pair[0]) || !is_numeric($pair[1])) {
                    Response::json(['ok' => false, 'error' => "{$label} – size {$sz}: enter valid numbers for measurements."], 422);
                }
                $min = (float)$pair[0];
                $max = (float)$pair[1];
                if (!($min >= 0 && $max > $min && $max <= 300.0)) {
                    Response::json(['ok' => false, 'error' => "{$label} – size {$sz}: the maximum must be greater than the minimum (up to 300 cm)."], 422);
                }
            }
        }
    }

    $pdo->beginTransaction();

    $findRow = $pdo->prepare('SELECT id FROM size_chart_rows WHERE group_key = ? AND size_label = ? LIMIT 1');
    $updRng  = $pdo->prepare(
        'UPDATE size_chart_ranges SET min_cm = ?, max_cm = ? WHERE row_id = ? AND field_key = ?'
    );

    foreach ($charts as $groupKey => $chart) {
        foreach ($chart['rows'] as $row) {
            $findRow->execute([(string)$groupKey, (string)$row['size']]);
            $rowDb = $findRow->fetch();
            if (!$rowDb) {
                continue;
            }
            $rowId = (int)$rowDb['id'];
            foreach ($chart['fields'] as $field) {
                $min = round((float)$row[$field][0], 1);
                $max = round((float)$row[$field][1], 1);
                $updRng->execute([$min, $max, $rowId, (string)$field]);
            }
        }
    }

    $pdo->commit();
    Response::json(['ok' => true, 'sizeCharts' => Catalog::sizeCharts($pdo)]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not save size charts to the database.'], 500);
}
