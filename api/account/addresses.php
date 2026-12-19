<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body   = Response::readJsonBody();
$action = strtolower(trim((string)($body['action'] ?? 'save')));

try {
    $pdo  = Database::getConnection();
    $user = Auth::requireUser($pdo);
    $uid  = (int)$user['id'];
    $pdo->beginTransaction();

    if ($action === 'default') {
        $id  = (int)($body['id'] ?? 0);
        $chk = $pdo->prepare('SELECT id FROM user_addresses WHERE id = ? AND user_id = ? LIMIT 1');
        $chk->execute([$id, $uid]);
        if (!$chk->fetch()) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Address not found.'], 404);
        }
        $pdo->prepare('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?')->execute([$uid]);
        $pdo->prepare('UPDATE user_addresses SET is_default = 1 WHERE id = ? AND user_id = ?')->execute([$id, $uid]);
    } elseif ($action === 'delete') {
        $id = (int)($body['id'] ?? 0);
        $pdo->prepare('DELETE FROM user_addresses WHERE id = ? AND user_id = ?')->execute([$id, $uid]);

        $defChk = $pdo->prepare('SELECT COUNT(*) FROM user_addresses WHERE user_id = ? AND is_default = 1');
        $defChk->execute([$uid]);
        if ((int)$defChk->fetchColumn() === 0) {
            $first = $pdo->prepare('SELECT id FROM user_addresses WHERE user_id = ? ORDER BY id ASC LIMIT 1');
            $first->execute([$uid]);
            if ($row = $first->fetch()) {
                $pdo->prepare('UPDATE user_addresses SET is_default = 1 WHERE id = ?')->execute([(int)$row['id']]);
            }
        }
    } else {
        $id    = isset($body['id']) ? (int)$body['id'] : 0;
        $label = trim((string)($body['label'] ?? ''));
        $name  = trim((string)($body['name'] ?? ''));
        $phone = Auth::normalizePhone((string)($body['phone'] ?? ''));
        $line  = trim((string)($body['line'] ?? ''));
        $city  = trim((string)($body['city'] ?? ''));

        if ($label === '' || mb_strlen($label) > 60 || mb_strlen($name) < 2 || mb_strlen($name) > 120 || !Auth::isValidPhone($phone) || mb_strlen($line) <= 4 || mb_strlen($line) > 255 || $city === '' || mb_strlen($city) > 100) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Please complete all address fields with valid details and lengths.'], 422);
        }

        if ($id > 0) {
            $upd = $pdo->prepare(
                'UPDATE user_addresses
                 SET label = ?, recipient_name = ?, phone = ?, street_line = ?, city = ?
                 WHERE id = ? AND user_id = ?'
            );
            $upd->execute([$label, $name, $phone, $line, $city, $id, $uid]);
            if ($upd->rowCount() === 0) {
                $chk = $pdo->prepare('SELECT id FROM user_addresses WHERE id = ? AND user_id = ? LIMIT 1');
                $chk->execute([$id, $uid]);
                if (!$chk->fetch()) {
                    $pdo->rollBack();
                    Response::json(['ok' => false, 'error' => 'Address not found.'], 404);
                }
            }
        } else {
            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM user_addresses WHERE user_id = ?');
            $cntStmt->execute([$uid]);
            $isDef = ((int)$cntStmt->fetchColumn()) === 0 ? 1 : 0;

            $ins = $pdo->prepare(
                'INSERT INTO user_addresses (user_id, label, recipient_name, phone, street_line, city, is_default)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([$uid, $label, $name, $phone, $line, $city, $isDef]);
        }
    }

    $pdo->commit();
    $fresh = Auth::sessionState($pdo);
    Response::json(['ok' => true, 'user' => $fresh['user']]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not update saved addresses.'], 500);
}
