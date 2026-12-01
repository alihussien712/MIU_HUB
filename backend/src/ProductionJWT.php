<?php
namespace MiuHub;

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/db.php';

class ProductionJWT {

    /** Signing secret comes from backend/.env (JWT_SECRET, >= 32 chars). Fails closed if missing. */
    private static function secret(): string {
        $s = (string) \env('JWT_SECRET', '');
        if (strlen($s) < 32 || str_contains($s, 'your_jwt_secret')) {
            error_log('JWT_SECRET is missing, too short or still the placeholder value');
            \config_error('Server misconfigured', 'JWT_SECRET in backend/.env is missing, shorter than 32 chars, or still the placeholder. Run: php backend/setup-env.php');
        }
        return $s;
    }

    private static function b64urlEncode(string $raw): string {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    private static function b64urlDecode(string $b64): string {
        $pad = (4 - strlen($b64) % 4) % 4;
        $out = base64_decode(strtr($b64, '-_', '+/') . str_repeat('=', $pad), true);
        return $out === false ? '' : $out;
    }

    /* ---------------- Encode / Decode helpers ---------------- */
    public static function encode($payload, $key = null) {
        $key = $key ?: self::secret();
        $h = self::b64urlEncode(json_encode(['typ' => 'JWT', 'alg' => 'HS256']));
        $p = self::b64urlEncode(json_encode($payload));
        $sig = self::b64urlEncode(hash_hmac('sha256', "$h.$p", $key, true));
        return "$h.$p.$sig";
    }

    /** Verifies alg, signature (constant time) and a mandatory expiry. Returns payload array or null. */
    public static function decode($jwt, $key = null) {
        if (!is_string($jwt) || $jwt === '') return null;
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) return null;
        [$h, $p, $s] = $parts;

        $header = json_decode(self::b64urlDecode($h), true);
        if (!is_array($header) || ($header['alg'] ?? null) !== 'HS256') return null;

        $key = $key ?: self::secret();
        $expected = self::b64urlEncode(hash_hmac('sha256', "$h.$p", $key, true));
        if (!hash_equals($expected, $s)) return null;

        $payload = json_decode(self::b64urlDecode($p), true);
        if (!is_array($payload) || !isset($payload['exp']) || $payload['exp'] < time()) return null;
        return $payload;
    }

    /* ---------------- Token generators ---------------- */
    public static function generateAccessToken($uid, $email, $role) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + (int) \env('JWT_EXPIRE', 3600),
            'uid' => $uid,
            'email' => $email,
            'role' => $role,
            'type' => 'access'
        ]);
    }

    public static function generateRefreshToken($uid) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + (int) \env('REFRESH_TOKEN_EXPIRE', 2592000),
            'uid' => $uid,
            'type' => 'refresh',
            'jti' => bin2hex(random_bytes(16))
        ]);
    }

    public static function generatePasswordResetToken($uid, $email) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + 3600,
            'uid' => $uid,
            'email' => $email,
            'type' => 'password_reset'
        ]);
    }

    public static function generateEmailVerificationToken($uid, $email) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + 86400,
            'uid' => $uid,
            'email' => $email,
            'type' => 'email_verification'
        ]);
    }

    /* ---------------- Header-based user retrieval ---------------- */
    public static function getUserFromHeader() {
        global $pdo;

        // Collect all possible header sources
        $authHeader = null;
        $headers = function_exists('getallheaders') ? getallheaders() : [];

        if (isset($headers['Authorization'])) {
            $authHeader = $headers['Authorization'];
        } elseif (isset($headers['authorization'])) {
            $authHeader = $headers['authorization'];
        } elseif (isset($_SERVER['HTTP_AUTHORIZATION'])) {
            $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
        } elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
            $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
        }

        if (!$authHeader || !str_starts_with(trim($authHeader), 'Bearer ')) {
            return null;
        }

        return self::userFromToken(trim(substr(trim($authHeader), 7)));
    }

    /**
     * Resolve a user from a raw ACCESS token (Authorization header or SSE ?token=).
     * Always signature-verified; also enforces suspension rules.
     */
    public static function userFromToken($token) {
        global $pdo;
        $decoded = self::decode($token);
        if (!$decoded || ($decoded['type'] ?? '') !== 'access') {
            return null;
        }

        $stmt = $pdo->prepare(
            "SELECT id, email, display_name, role, email_verified, is_online, account_status, suspension_reason, suspended_at
             FROM users WHERE id = :id LIMIT 1"
        );
        $stmt->execute([':id' => $decoded['uid']]);
        $user = $stmt->fetch(\PDO::FETCH_ASSOC);
        
        // Check if user is suspended (including temporary suspensions encoded in suspension_reason)
        if ($user && ($user['account_status'] ?? 'active') === 'suspended') {
            $reason = (string)($user['suspension_reason'] ?? '');

            // Temporary suspension format: TEMP_SUSPEND_UNTIL:<unix_ts>|<free text reason>
            if (str_starts_with($reason, 'TEMP_SUSPEND_UNTIL:')) {
                $parts = explode('|', $reason, 2);
                $prefixPart = $parts[0] ?? '';
                $untilStr = trim(str_replace('TEMP_SUSPEND_UNTIL:', '', $prefixPart));
                $until = ctype_digit($untilStr) ? (int)$untilStr : 0;

                // If temporary suspension expired, auto-reinstate (no schema changes)
                if ($until > 0 && time() >= $until) {
                    try {
                        $pdo->beginTransaction();
                        $pdo->prepare("
                            UPDATE users
                            SET account_status = 'active', suspended_at = NULL, suspension_reason = NULL
                            WHERE id = :id
                        ")->execute([':id' => $user['id']]);

                        $pdo->prepare("UPDATE posts SET status = 'open' WHERE author_id = :id")
                            ->execute([':id' => $user['id']]);

                        $pdo->commit();

                        // Reload user as active
                        $stmt = $pdo->prepare(
                            "SELECT id, email, display_name, role, email_verified, is_online, account_status, suspension_reason, suspended_at
                             FROM users WHERE id = :id LIMIT 1"
                        );
                        $stmt->execute([':id' => $user['id']]);
                        $user = $stmt->fetch(\PDO::FETCH_ASSOC);
                    } catch (\Exception $e) {
                        try { $pdo->rollBack(); } catch (\Exception $ignored) {}
                    }
                }
            }

            // If still suspended after the temporary check, return null to block API access
            if ($user && ($user['account_status'] ?? 'active') === 'suspended') {
                return null;
            }
        }
        
        return $user;
    }
}
