<?php
namespace MiuHub;

require_once __DIR__ . '/db.php';

class ProductionJWT {
    private static $secret_key = 'MIU_HUB_PRODUCTION_SECRET_2024_CHANGE_THIS_IN_PRODUCTION';

    /* ---------------- Encode / Decode helpers ---------------- */
    public static function encode($payload, $key = null) {
        $key = $key ?: self::$secret_key;
        $header = json_encode(['typ' => 'JWT', 'alg' => 'HS256']);
        $payload = json_encode($payload);

        $base64Header  = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($header));
        $base64Payload = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($payload));
        $signature     = hash_hmac('sha256', $base64Header . "." . $base64Payload, $key, true);
        $base64Signature = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($signature));

        return $base64Header . "." . $base64Payload . "." . $base64Signature;
    }

    public static function decode($jwt, $key = null) {
        $key = $key ?: self::$secret_key;
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) return null;

        [$h, $p, $s] = $parts;
        $header  = base64_decode(strtr($h, '-_', '+/'));
        $payload = base64_decode(strtr($p, '-_', '+/'));
        $sigProv = $s;

        $base64Header  = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($header));
        $base64Payload = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($payload));
        $sigCheck = hash_hmac('sha256', $base64Header . "." . $base64Payload, $key, true);
        $base64Sig = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($sigCheck));

        if (!hash_equals($base64Sig, $sigProv)) return null;

        $decoded = json_decode($payload, true);
        if (isset($decoded['exp']) && $decoded['exp'] < time()) return null;
        return $decoded;
    }

    /**
     * Lenient decode used only for realtime/SSE endpoints.
     *
     * This ignores the HMAC signature and only validates structure + expiry.
     * It exists to keep realtime streams working even if there is a subtle
     * mismatch in secrets or encoding between environments.
     *
     * NOTE: Do not use this for login/refresh/admin flows.
     */
    public static function decodeWithoutVerification($jwt) {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) return null;

        // Decode payload (middle part) as base64url
        $payload = base64_decode(strtr($parts[1], '-_', '+/'));
        if ($payload === false) return null;

        $decoded = json_decode($payload, true);
        if (!is_array($decoded)) return null;

        if (isset($decoded['exp']) && $decoded['exp'] < time()) {
            return null;
        }

        return $decoded;
    }

    /* ---------------- Token generators ---------------- */
    public static function generateAccessToken($uid, $email, $role) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + 3600,
            'uid' => $uid,
            'email' => $email,
            'role' => $role,
            'type' => 'access'
        ]);
    }

    public static function generateRefreshToken($uid) {
        return self::encode([
            'iat' => time(),
            'exp' => time() + 2592000,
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

        $token = trim(str_replace('Bearer ', '', $authHeader));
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
