<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Server-side PHP session and user formatting helpers for authentication.
 */
final class Auth
{
    private const LOCK_THRESHOLD   = 5;
    private const LOCK_SECONDS     = 30;
    private const MAX_PASSWORD_LEN = 128;

    /**
     * Start the PHP session with secure cookie defaults if not already active.
     */
    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure'   => $secure,
        ]);
        session_name('THREAD_SESS');
        session_start();
    }

    /**
     * Return configured session inactivity timeout in seconds.
     */
    private static function sessionTtlSeconds(): int
    {
        $cfg = Response::config();
        $mins = (int)($cfg['app']['session_minutes'] ?? 30);
        return max(1, $mins) * 60;
    }

    /**
     * Check current session state and load the active user from MySQL.
     *
     * @return array{state: string, user: ?array}
     */
    public static function sessionState(PDO $pdo): array
    {
        self::startSession();

        if (empty($_SESSION['user_id'])) {
            $wasExpired = !empty($_SESSION['expired']);
            unset($_SESSION['expired']);
            return ['state' => $wasExpired ? 'expired' : 'none', 'user' => null];
        }

        $last = (int)($_SESSION['last_activity'] ?? 0);
        if ($last > 0 && (time() - $last) > self::sessionTtlSeconds()) {
            self::clearSessionData();
            $_SESSION['expired'] = true;
            return ['state' => 'expired', 'user' => null];
        }

        $stmt = $pdo->prepare(
            'SELECT id, name, email, phone, role, status, created_at
             FROM users
             WHERE id = ?
             LIMIT 1'
        );
        $stmt->execute([(int)$_SESSION['user_id']]);
        $row = $stmt->fetch();

        if (!$row || $row['status'] === 'restricted') {
            self::logoutSession();
            return ['state' => 'none', 'user' => null];
        }

        $_SESSION['last_activity'] = time();
        return ['state' => 'valid', 'user' => self::userPayload($pdo, $row)];
    }

    /**
     * Establish an authenticated PHP session for a user row.
     */
    public static function loginSession(array $userRow): void
    {
        self::startSession();
        session_regenerate_id(true);
        unset($_SESSION['expired']);
        $_SESSION['user_id']       = (int)$userRow['id'];
        $_SESSION['role']          = (string)$userRow['role'];
        $_SESSION['last_activity'] = time();
    }

    /**
     * Clear session data without destroying the session cookie (used for expiry flag).
     */
    private static function clearSessionData(): void
    {
        $_SESSION = [];
    }

    /**
     * Destroy the current session and expire the session cookie.
     */
    public static function logoutSession(): void
    {
        self::startSession();
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'] ?? '/',
                $params['domain'] ?? '',
                (bool)($params['secure'] ?? false),
                (bool)($params['httponly'] ?? true)
            );
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
    }

    /**
     * Format a user database row plus saved addresses for JSON responses.
     */
    public static function userPayload(PDO $pdo, array $row): array
    {
        $addrStmt = $pdo->prepare(
            'SELECT id, label, recipient_name, phone, street_line, city, is_default
             FROM user_addresses
             WHERE user_id = ?
             ORDER BY is_default DESC, id ASC'
        );
        $addrStmt->execute([(int)$row['id']]);
        $addresses = [];
        foreach ($addrStmt->fetchAll() as $a) {
            $addresses[] = [
                'id'      => (int)$a['id'],
                'label'   => (string)$a['label'],
                'name'    => (string)$a['recipient_name'],
                'phone'   => (string)$a['phone'],
                'line'    => (string)$a['street_line'],
                'city'    => (string)$a['city'],
                'default' => (bool)$a['is_default'],
            ];
        }

        return [
            'id'        => (int)$row['id'],
            'name'      => (string)$row['name'],
            'email'     => (string)$row['email'],
            'phone'     => (string)$row['phone'],
            'role'      => (string)$row['role'],
            'status'    => (string)$row['status'],
            'joined'    => substr((string)$row['created_at'], 0, 10),
            'addresses' => $addresses,
        ];
    }

    /**
     * Validate password strength rules matching the frontend validator.
     *
     * @return string[]
     */
    public static function passwordIssues(string $password): array
    {
        $issues = [];
        if (strlen($password) < 8) {
            $issues[] = 'at least 8 characters';
        }
        if (strlen($password) > self::MAX_PASSWORD_LEN) {
            $issues[] = 'at most ' . self::MAX_PASSWORD_LEN . ' characters';
        }
        if (!preg_match('/[A-Za-z]/', $password)) {
            $issues[] = 'a letter';
        }
        if (!preg_match('/\d/', $password)) {
            $issues[] = 'a number';
        }
        return $issues;
    }

    /**
     * Normalize an Egyptian mobile number (strips spaces, hyphens, and optional +20/0020 prefix).
     */
    public static function normalizePhone(string $phone): string
    {
        $clean = preg_replace('/[\s-]+/', '', trim($phone)) ?? '';
        if (preg_match('/^(?:\+?20|0020)(1[0125]\d{8})$/', $clean, $m)) {
            return '0' . $m[1];
        }
        return $clean;
    }

    /**
     * Require a valid authenticated user session or terminate with HTTP 401.
     */
    public static function requireUser(PDO $pdo, string $unauthMsg = 'Authentication required.'): array
    {
        $state = self::sessionState($pdo);
        if ($state['state'] !== 'valid' || $state['user'] === null) {
            Response::json(['ok' => false, 'error' => $unauthMsg], 401);
        }
        return $state['user'];
    }

    /**
     * Require an authenticated administrator session or terminate with 401/403.
     */
    public static function requireAdmin(PDO $pdo): array
    {
        $user = self::requireUser($pdo);
        if (($user['role'] ?? '') !== 'admin') {
            Response::json(['ok' => false, 'error' => 'Administrator access required.'], 403);
        }
        return $user;
    }

    /**
     * Format a compact user summary row (without address list) for admin APIs.
     */
    public static function summaryPayload(array $row): array
    {
        return [
            'id'     => (int)$row['id'],
            'name'   => (string)$row['name'],
            'email'  => (string)$row['email'],
            'phone'  => (string)$row['phone'],
            'role'   => (string)$row['role'],
            'status' => (string)$row['status'],
            'joined' => substr((string)$row['created_at'], 0, 10),
        ];
    }

    /**
     * Validate Egyptian mobile number format (010/011/012/015 + 8 digits).
     */
    public static function isValidPhone(string $phone): bool
    {
        return (bool)preg_match('/^01[0125]\d{8}$/', $phone);
    }

    /**
     * Record a failed login attempt on the user row, locking for 30s after 5 failures.
     */
    public static function recordFailedLogin(PDO $pdo, int $userId, int $currentAttempts): void
    {
        $next = $currentAttempts + 1;
        if ($next >= self::LOCK_THRESHOLD) {
            $stmt = $pdo->prepare(
                'UPDATE users
                 SET failed_login_attempts = 0,
                     locked_until = DATE_ADD(NOW(), INTERVAL ? SECOND)
                 WHERE id = ?'
            );
            $stmt->execute([self::LOCK_SECONDS, $userId]);
            return;
        }

        $stmt = $pdo->prepare('UPDATE users SET failed_login_attempts = ? WHERE id = ?');
        $stmt->execute([$next, $userId]);
    }

    /**
     * Validate a raw password reset token against password_resets.
     *
     * @return array{ok: bool, error?: string, row?: array}
     */
    public static function validateResetToken(PDO $pdo, string $token, bool $forUpdate = false): array
    {
        $token = trim($token);
        if ($token === '') {
            return ['ok' => false, 'error' => 'Missing or empty reset token.'];
        }

        $tokenHash = hash('sha256', $token);
        $sql = 'SELECT id, user_id, used_at, TIMESTAMPDIFF(SECOND, NOW(), expires_at) AS remaining_sec
                FROM password_resets
                WHERE token_hash = ?
                LIMIT 1' . ($forUpdate ? ' FOR UPDATE' : '');

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$tokenHash]);
        $row = $stmt->fetch();

        if (!$row) {
            return ['ok' => false, 'error' => 'This password reset link is invalid or unknown.'];
        }
        if ($row['used_at'] !== null) {
            return ['ok' => false, 'error' => 'This password reset link has already been used.'];
        }
        if ((int)$row['remaining_sec'] <= 0) {
            return ['ok' => false, 'error' => 'This password reset link has expired (links are valid for 30 minutes).'];
        }

        return ['ok' => true, 'row' => $row];
    }
}
