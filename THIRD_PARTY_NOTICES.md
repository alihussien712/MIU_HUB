# Third-party notices

## PHPMailer (phpmailer/phpmailer) - LGPL-2.1-only
Used unmodified as a Composer dependency (loaded dynamically from `vendor/`) for sending email.
- The library source is **not** copied into this repository and **not** modified.
- Its license text ships with the package in `vendor/phpmailer/phpmailer/LICENSE`.
- If it is ever modified or vendored into this repository, the modified library source must be published under LGPL-2.1.
- Project: https://github.com/PHPMailer/PHPMailer

## Other dependencies
All other direct and transitive dependencies (410 npm packages and `firebase/php-jwt`) use permissive licenses (MIT, ISC, BSD, Apache-2.0).
Run `npx license-checker --production --summary` in `frontend/` and `backend/realtime/` to regenerate the list.
