/*SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
START TRANSACTION;
SET time_zone = '+03:00';
/*!40101 SET NAMES utf8mb4 */;
/*!40101 SET collation_connection = utf8mb4_unicode_ci */;
SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------------
-- Table `users`
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`email` TEXT,
`display_name` TEXT,
`password_hash` TEXT,
`created_at` INT,
`role` TEXT,
`email_verified` INT,
`verification_token` TEXT,
`is_online` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `users` VALUES (12, 'ali2303420@miuegypt.edu.eg', 'Ali Hussien', '$2y$10$np0Gh2VX58d.i2CfK5eQPOBUo7QPs8NdokFyJCLCsW7mlNcmDpASW', 1759497726, 'admin', 1, NULL, 1);
INSERT INTO `users` VALUES (13, 'Hana@miuegypt.edu.eg', 'Hana Mohamed', '$2y$10$wqpMiJwmpHOnWmpasZouKOPYpFA7yv8lkD05fP6VUPhXK4yGyryFi', 1759497726, 'user', 1, NULL, 1);
INSERT INTO `users` VALUES (14, 'sara@miuegypt.edu.eg', 'Sara Hassan', '$2y$10$4D7I9kxpejgJsY8vHkANeeXRMgqSUcPFoCCqosUTo4k5wreVPIXqq', 1759497726, 'user', 1, NULL, 0);
*/
-- --------------------------------------------------------
-- Table `posts`
DROP TABLE IF EXISTS `posts`;
CREATE TABLE `posts` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`title` TEXT,
`description` TEXT,
`category` TEXT,
`location` TEXT,
`images` TEXT,
`author_id` INT,
`author_name` TEXT,
`status` TEXT,
`created_at` INT,
`likes_count` INT,
`comments_count` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `posts` VALUES (15, 'Lost Student ID Card', 'Lost my student ID card near the library. Name: Ahmed Mohamed.', 'lost_found', 'Library Area', '[]', 1, 'Ahmed Mohamed', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (16, 'Calculus Textbook for Sale', 'Stewart Calculus 8th Edition in excellent condition. Price: 800 EGP', 'exchange', 'Building A', '[]', 2, 'Sarah Hassan', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (17, 'Blood Donation Drive - Engineering Club', 'Join us for our monthly blood donation drive this Friday at 10 AM in the main hall.', 'announcement', 'Main Hall', '[]', 3, 'Engineering Club', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (18, 'Need Ride to New Cairo', 'Looking for a ride to New Cairo after classes today (around 4 PM).', 'help', 'MIU Campus', '[]', 1, 'Omar Ali', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (19, 'iqos pen', 'dark green iqos pen ', 'lost_found', 'behind la fraise', '[]', 12, 'Ali Hussien', 'open', 1759505193, 0, 0);
*/
-- --------------------------------------------------------
-- Table `messages`
DROP TABLE IF EXISTS `messages`;
CREATE TABLE `messages` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`from_user` INT,
`to_user` INT,
`content` TEXT,
`created_at` INT,
`group_id` INT,
`is_read` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `messages` VALUES (13, 13, 12, 'eh', 1759501241, NULL, 0);
INSERT INTO `messages` VALUES (14, 12, 13, 'eh el kalam', 1759501305, NULL, 0);
INSERT INTO `messages` VALUES (15, 13, 12, 'mooooooot', 1759501316, NULL, 0);
INSERT INTO `messages` VALUES (16, 12, 13, ';)', 1759501335, NULL, 0);
INSERT INTO `messages` VALUES (17, 13, 12, 'alo', 1759501576, NULL, 0);
INSERT INTO `messages` VALUES (18, 12, 13, 'eh', 1759501595, NULL, 0);
INSERT INTO `messages` VALUES (19, 13, 12, 'shooo', 1759501841, NULL, 0);
INSERT INTO `messages` VALUES (20, 12, 13, 'lsa', 1759501857, NULL, 0);
INSERT INTO `messages` VALUES (21, 12, 13, '--', 1759502340, NULL, 0);
INSERT INTO `messages` VALUES (22, 12, 13, '--', 1759502341, NULL, 0);
INSERT INTO `messages` VALUES (23, 12, 13, '--', 1759502341, NULL, 0);
INSERT INTO `messages` VALUES (24, 12, 13, '--', 1759502341, NULL, 0);
INSERT INTO `messages` VALUES (25, 12, 13, '--', 1759502341, NULL, 0);
INSERT INTO `messages` VALUES (26, 13, 12, 'eh kol da', 1759502786, NULL, 0);
INSERT INTO `messages` VALUES (27, 13, 12, 'eh kol da', 1759502786, NULL, 0);
INSERT INTO `messages` VALUES (28, 12, 13, 'teest', 1759503980, NULL, 0);
INSERT INTO `messages` VALUES (29, 13, 12, 'test', 1759504044, NULL, 0);
INSERT INTO `messages` VALUES (30, 13, 12, 'good', 1759504067, NULL, 0);
INSERT INTO `messages` VALUES (31, 12, 13, 'test', 1759505921, NULL, 0);
INSERT INTO `messages` VALUES (32, 13, 12, 'go', 1759505997, NULL, 0);
INSERT INTO `messages` VALUES (33, 12, 13, 'okayyyy', 1759506014, NULL, 0);
INSERT INTO `messages` VALUES (34, 12, 13, 'hey', 1759506540, NULL, 0);
INSERT INTO `messages` VALUES (35, 12, 13, 'what', 1759506663, NULL, 0);
INSERT INTO `messages` VALUES (36, 12, 13, '..', 1759506833, NULL, 0);
INSERT INTO `messages` VALUES (37, 12, 13, 'qq', 1759507011, NULL, 0);
INSERT INTO `messages` VALUES (38, 12, 13, 'ha', 1759507231, NULL, 0);
INSERT INTO `messages` VALUES (39, 12, 13, 'hey', 1759507467, NULL, 0);
INSERT INTO `messages` VALUES (40, 13, 12, 'what is going????', 1759507479, NULL, 0);
INSERT INTO `messages` VALUES (41, 13, 12, 'llll', 1759507576, NULL, 0);
INSERT INTO `messages` VALUES (42, 12, 13, 'yki', 1759507585, NULL, 0);
INSERT INTO `messages` VALUES (43, 13, 12, 'bbb', 1759507599, NULL, 0);
INSERT INTO `messages` VALUES (44, 12, 13, 'heyyy', 1759507694, NULL, 0);
INSERT INTO `messages` VALUES (45, 13, 12, 'enta tanii ya3m', 1759507705, NULL, 0);
INSERT INTO `messages` VALUES (46, 12, 13, 'eda eda', 1759507819, NULL, 0);
*/
-- --------------------------------------------------------
-- Table `follows`
DROP TABLE IF EXISTS `follows`;
CREATE TABLE `follows` (
  `follower_id` INT NOT NULL,
  `followed_id` INT NOT NULL,
  PRIMARY KEY (`follower_id`, `followed_id`),
  KEY `followed_id` (`followed_id`),
  CONSTRAINT `follows_ibfk_1` FOREIGN KEY (`follower_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `follows_ibfk_2` FOREIGN KEY (`followed_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `refresh_tokens`
DROP TABLE IF EXISTS `refresh_tokens`;
CREATE TABLE `refresh_tokens` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`token` TEXT,
`expires_at` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `refresh_tokens` VALUES (21, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk0OTgwMDksImV4cCI6MTc2MjA5MDAwOSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI2MjUxN2U4MDk1ZTk5NjAyNjM4NGYxY2M3NjFhYzI0OSJ9.nUwtYAvNKpz-xORxQKNuKxPr7gfFbUyaOGiLgetN5Hk', 1762090009, 1759498009);
INSERT INTO `refresh_tokens` VALUES (22, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk0OTg3NzcsImV4cCI6MTc2MjA5MDc3NywidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI0MDhlM2MzMTQxMDNiYTYzYmViNmViOGE4ZWFhM2YwNyJ9.G8o_L_UEkBRzZvs41j4xu2DJZ2psZ3vOXS4FB1qvVPc', 1762090777, 1759498777);
INSERT INTO `refresh_tokens` VALUES (23, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDAxOTMsImV4cCI6MTc2MjA5MjE5MywidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiJhY2EyNTE1YjlkMDU5OWQ0MWY5NmU0MDQxM2QzYzkyNCJ9.rA6GqpBOoT8I87O6KS_CPiQKxhXN0zmDMfAp8RZ4Zp8', 1762092193, 1759500193);
INSERT INTO `refresh_tokens` VALUES (24, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDAzMDMsImV4cCI6MTc2MjA5MjMwMywidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiIzZGRmNTUyNmVkZTFmYmEzYmI3ZDBhYWNmMzhiMzhmOSJ9.RHh8blkQkRkXoyo_NW4LwXgSh0Afau1G-7z9U4GjC4w', 1762092303, 1759500303);
INSERT INTO `refresh_tokens` VALUES (25, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDEwNDksImV4cCI6MTc2MjA5MzA0OSwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiJhZWJkY2QzNGZmNTVjZDE2OWMwNDdjNmUxMjRhNDQzNiJ9.8qt4gIElCYyXQa9hXnBlaNMz2avVgKW0qX3EeFPHqwg', 1762093049, 1759501049);
INSERT INTO `refresh_tokens` VALUES (26, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDEyOTEsImV4cCI6MTc2MjA5MzI5MSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJkM2MyODViZWExNTdhNzBjMzYxZGRiMTk0YTQyOWRmNSJ9.i8Nue2qu8I62R1BL2D261owRoCTM9hOGt6DnQxoT1OE', 1762093291, 1759501291);
INSERT INTO `refresh_tokens` VALUES (27, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDE3MTQsImV4cCI6MTc2MjA5MzcxNCwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJiNWFlN2VhNzYyMmU0MmQ2YzY5OTQ0ZTMxMDlmZDQ1YSJ9.lgyV7JIyCFPtYz5MtFmXGAv2Glx5htua2QeaugdDIb0', 1762093714, 1759501714);
INSERT INTO `refresh_tokens` VALUES (28, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDE4MTgsImV4cCI6MTc2MjA5MzgxOCwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiIyMGQ1MWZlMGE4ZWYwYmI3ZDFhNTBiN2E1ZjA3Y2MzYyJ9.DRtFhLNHXblEKdebnPgE_raoQCKBUICsUoKyiqFUUp4', 1762093818, 1759501818);
INSERT INTO `refresh_tokens` VALUES (29, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDIxMjksImV4cCI6MTc2MjA5NDEyOSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJiOTY5MjBmY2MyMWQ3MDNiNmVmMzgyNDQxMTI5NTFmOCJ9.skt6mAD1Yg6qfuYY_g9UI2jKFD6J3PXicKhINY6Z4Fg', 1762094129, 1759502129);
INSERT INTO `refresh_tokens` VALUES (30, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDIxMjksImV4cCI6MTc2MjA5NDEyOSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJhNGNlYjhlM2JjNjJmMDU3NTFlMjJkMjNkMmNkZWE0YSJ9.-5Pau_ZzFUpXg82mLwG16IVT5Jhl1FMOtwMKBNvv4VU', 1762094129, 1759502129);
INSERT INTO `refresh_tokens` VALUES (31, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDIxNjUsImV4cCI6MTc2MjA5NDE2NSwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiI3ZGY5ZDM2N2MxN2FkMmE5MzZiM2E1OTFiNTQ1ODYwMyJ9.lH-pMgfYTZl-EMxFNSS6BntlwUKBLFK9uQHD9LA9e8U', 1762094165, 1759502165);
INSERT INTO `refresh_tokens` VALUES (32, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDI5MTQsImV4cCI6MTc2MjA5NDkxNCwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJmMjQ1NzVjOGQ0MTIyZTRiM2U5ZmFjMTBhOWMxMmNmZCJ9.W5pmLvzBPD-WkgDPJc685ee62RvscmRk9dag47Hn2Mg', 1762094914, 1759502914);
INSERT INTO `refresh_tokens` VALUES (33, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDMyODksImV4cCI6MTc2MjA5NTI4OSwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiJiNTBmNWZhMzcxNzU1MDU1ODk2YjI0MDEzNjBlYTZlZCJ9.rEcel8B3YJwQ39CdxaGoSoKO26um3DW27Hpwrra3Fio', 1762095289, 1759503289);
INSERT INTO `refresh_tokens` VALUES (34, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDMzNTIsImV4cCI6MTc2MjA5NTM1MiwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJjMmQ3MWUwMWY0ZTgwOTY3Y2E5NDM1YTU0OWM5NjgwMyJ9.3uTKaCaVgUQadc3NG-rux00EOZULW08BnN2wNFTVa9Y', 1762095352, 1759503352);
INSERT INTO `refresh_tokens` VALUES (35, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDUxMTksImV4cCI6MTc2MjA5NzExOSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI4OWM2MWE3YmE1MDJjNTIxZjMzNjQ1MmM0NDIwM2FkMCJ9.SPhXo9LSJv0OJCRz3Ednv9o0Z_grVBfi6-cR_h76bgE', 1762097119, 1759505119);
INSERT INTO `refresh_tokens` VALUES (36, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDU5MDEsImV4cCI6MTc2MjA5NzkwMSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiIyM2U3NDFkOWIzNDYwZjA5NTc5NzJlNzAxM2Y4OTM3YSJ9.dMN7mtaCnqKRUmSWaiqB0Lh_J8DxSYNCWkw-TIKA1Yk', 1762097901, 1759505901);
INSERT INTO `refresh_tokens` VALUES (37, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDU5NzYsImV4cCI6MTc2MjA5Nzk3NiwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiI4YjM4ZjYzMDY0N2Q5OTc2NTc5MTU2N2UxMjZkNjM4OSJ9.3nAJ-RZYtC6gG3R5SI9AcJr62IV5f_7ZJzOSz72ganc', 1762097976, 1759505976);
INSERT INTO `refresh_tokens` VALUES (38, 13, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDY5NTAsImV4cCI6MTc2MjA5ODk1MCwidWlkIjoxMywidHlwZSI6InJlZnJlc2giLCJqdGkiOiJiYTBhNTM5ZjVmZjBjM2EzNzkzN2UxNjA5YmNlMzQ1OSJ9.UTwq_T0_QPvK5dNAVLk0XGDpqWTc_cD3qV0RUwLzevI', 1762098950, 1759506950);
INSERT INTO `refresh_tokens` VALUES (39, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDY5NjIsImV4cCI6MTc2MjA5ODk2MiwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI3ZmFhZTA4NTA1NzY1NmIyODExZTBmNTc1MjZmOWM5MSJ9.BaM_rpIB-o0xNLRRJyWzOeq34bBQiI-6Rtq_z5S9m18', 1762098962, 1759506962);
INSERT INTO `refresh_tokens` VALUES (40, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDY5ODksImV4cCI6MTc2MjA5ODk4OSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJhZjUwM2IxZWMwOGVjNDZhNmRkNDU0Yzk2YjI3NzdkYiJ9._9WLpiOFaQS5ro5uXJtN5AMUImSP6Y3DpyNDcfJ_Diw', 1762098989, 1759506989);
INSERT INTO `refresh_tokens` VALUES (41, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MDcyMTksImV4cCI6MTc2MjA5OTIxOSwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI3NGY1OGI2MWEzODE3MTMxMjljYzgzMjJlNzE3Yjg4ZSJ9.fQK1H8NdH6DSoN8_eNaF1fOtjFMUXiwNFmK4DRhMOIc', 1762099219, 1759507219);
INSERT INTO `refresh_tokens` VALUES (42, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTgxNjQsImV4cCI6MTc2MjExMDE2NCwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI1YjRiMDRkZDQ2OTQ1ZGYwOTkxNzVjODc4NDY1MjVhOCJ9.lV4ODXD9Hs8RK0jNt1rLqj_9zMmKtAiv7z6dFSYWXGo', 1762110164, 1759518164);
INSERT INTO `refresh_tokens` VALUES (43, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjExMDAsImV4cCI6MTc2MjExMzEwMCwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiIyN2IxZGM5ZjhiYjFkMTkzNDFiYWJkMjQ2YWM2NzJlNSJ9.XUq4iolPD9wldKybgvWvCQVEIv3h6w76Rxs9CbqoZ6M', 1762113100, 1759521100);
INSERT INTO `refresh_tokens` VALUES (44, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTYyMzQsImV4cCI6MTc2MjE4ODIzNCwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiIzMjdlMGFjMGI3YzUyZWVlNTFkZGMwNmFmNDhhYjgwYyJ9.W52GqCB_LvfDzzwwG-4KOBOP_dXZ7BMLCNnxRI709ko', 1762188234, 1759596234);
INSERT INTO `refresh_tokens` VALUES (45, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTY4NTIsImV4cCI6MTc2MjE4ODg1MiwidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiI0ZDA5NDFhZTAwYjI2NTFiZjhkZjU0NjFhYzViZWU5MSJ9.cY8ojleoTpGeXiOH9LF6f9pZ3hTwL1CAKcoIVSjPqSA', 1762188852, 1759596852);
INSERT INTO `refresh_tokens` VALUES (46, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTg4ODcsImV4cCI6MTc2MjE5MDg4NywidWlkIjoxMiwidHlwZSI6InJlZnJlc2giLCJqdGkiOiJhNDkxZmI1MmVjMGRhY2UwOGNmMDc0YTNlNTQ5YjBiZSJ9.0F71lpS1MFdiBWD2nC41DTYJRuA9nIX5Jw0TtVnggEs', 1762190887, 1759598887);
*/
-- --------------------------------------------------------
-- Table `password_resets`
DROP TABLE IF EXISTS `password_resets`;
CREATE TABLE `password_resets` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`token` TEXT,
`expires_at` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `password_resets` VALUES (1, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTQxNzUsImV4cCI6MTc1OTUxNzc3NSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.Wm34lLsZSsHVs0CW82OxKw6u3RuHnljchxsgM4qgoyI', 1759517775, 1759514175);
INSERT INTO `password_resets` VALUES (2, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTU0NzIsImV4cCI6MTc1OTUxOTA3MiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.IV_UNtnZLc8L4sCYCImT1z9kcrNRztUh-6SAsVlMvS0', 1759519072, 1759515472);
INSERT INTO `password_resets` VALUES (3, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTYyMDYsImV4cCI6MTc1OTUxOTgwNiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.pV5nlgJhvUW6S6rPI7O0Fy4pAGjIPIa3rU6EvDwn6Es', 1759519806, 1759516206);
INSERT INTO `password_resets` VALUES (4, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTY1NzYsImV4cCI6MTc1OTUyMDE3NiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.WFPtgMGpPOvlcKpwTTpqEO_8ZFHjS4rNqM48bew0ajE', 1759520176, 1759516576);
INSERT INTO `password_resets` VALUES (5, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTY5NzksImV4cCI6MTc1OTUyMDU3OSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.2ctKSFOCgBInWdrqjZXbxMwbIlqQX7al692icEfY8iA', 1759520579, 1759516979);
INSERT INTO `password_resets` VALUES (6, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTcwMzgsImV4cCI6MTc1OTUyMDYzOCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.qTebOSQqRwaZTmTBHHFTQ0CSREHWnUPT4ndNmpODfAA', 1759520638, 1759517038);
INSERT INTO `password_resets` VALUES (7, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTcwOTAsImV4cCI6MTc1OTUyMDY5MCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.mgv02ZHbZA2cT1Qo4LKCkELs2kxQs6RnYpOxOJbzUG0', 1759520690, 1759517090);
INSERT INTO `password_resets` VALUES (9, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTkxOTYsImV4cCI6MTc1OTUyMjc5NiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.ruP9ot7CUok-1P8CFzzJH0ESfBGBIKPt4Dgogwuk1ac', 1759522796, 1759519196);
INSERT INTO `password_resets` VALUES (10, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTkyNDMsImV4cCI6MTc1OTUyMjg0MywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.4b-O94wnXxFDXEOWoSWFvTZ_kOP5IlarO5Vy1-f4DLE', 1759522843, 1759519243);
INSERT INTO `password_resets` VALUES (11, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTkzODcsImV4cCI6MTc1OTUyMjk4NywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.9t4lnKozKXFEZ6J1pYlyAADndfu_TN6u3xmG-wWw6hg', 1759522987, 1759519387);
INSERT INTO `password_resets` VALUES (12, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTk2MDQsImV4cCI6MTc1OTUyMzIwNCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.iIYwbVt2O13ZthpuG0b0JuCP4SHjngQIeU9feqBoOso', 1759523204, 1759519604);
INSERT INTO `password_resets` VALUES (13, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MTk3NDksImV4cCI6MTc1OTUyMzM0OSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.SIiTdvyW_lplDHswa5p7WBUGUFxGps6SZdLy9OF8zpo', 1759523349, 1759519749);
INSERT INTO `password_resets` VALUES (14, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjAwMTAsImV4cCI6MTc1OTUyMzYxMCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.vwh0kZ_7vem5sU5dNEcaQObgjj5dJTozRAutMY34OCA', 1759523610, 1759520010);
INSERT INTO `password_resets` VALUES (15, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjAyMjQsImV4cCI6MTc1OTUyMzgyNCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.P1vCGxP3kybdWZhcQX7lIK-Y2shEOSfIva9y3THE5EM', 1759523824, 1759520224);
INSERT INTO `password_resets` VALUES (16, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjAzMjEsImV4cCI6MTc1OTUyMzkyMSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.KoA6ekBUxKCZcmQz0TQ9aunqbTkG_TLUZ45W_xt6F6c', 1759523921, 1759520321);
INSERT INTO `password_resets` VALUES (17, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjAzNjEsImV4cCI6MTc1OTUyMzk2MSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.DaM0tPKXZNEmPnXdJw22ipsA0k3tzcwsTZXqPVr-ceY', 1759523961, 1759520361);
INSERT INTO `password_resets` VALUES (18, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjA0NTgsImV4cCI6MTc1OTUyNDA1OCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.agzerEyYPEJRCzhPvaeRCXHMgoxLGsBo6AcTDLh43Oc', 1759524058, 1759520458);
INSERT INTO `password_resets` VALUES (19, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1MjA2MDgsImV4cCI6MTc1OTUyNDIwOCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.Oye61cKMVlJrH70DjcBDAYhl5X6IQscAkETn46lf33Y', 1759524208, 1759520608);
INSERT INTO `password_resets` VALUES (20, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTEyMDMsImV4cCI6MTc1OTU5NDgwMywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.P3fJmQqC1q0cXwgVpxkUh8TmjAIDalzIG9uXO3yaSsQ', 1759594803, 1759591203);
INSERT INTO `password_resets` VALUES (21, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTEyODksImV4cCI6MTc1OTU5NDg4OSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.DcLzgmbw14VpWI63fI4PpfKRClPeE2zgmFW03c_I9TE', 1759594889, 1759591289);
INSERT INTO `password_resets` VALUES (22, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTI4MjgsImV4cCI6MTc1OTU5NjQyOCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.NCcJa4x3Te7y5Cy8t4bTG91Lf41heh-ldhTXeEiylFw', 1759596428, 1759592828);
INSERT INTO `password_resets` VALUES (23, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTI5MzEsImV4cCI6MTc1OTU5NjUzMSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.ot8dpKmnkh8xCLeJrVOqOkVl840VKCaEt1aHfRQu_Qk', 1759596531, 1759592931);
INSERT INTO `password_resets` VALUES (24, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTMyMzgsImV4cCI6MTc1OTU5NjgzOCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.d1jFs0SBzjwS3PZQdM0rhgJMxL5FtCXcd0XWaQQGzYY', 1759596838, 1759593238);
INSERT INTO `password_resets` VALUES (25, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTM2MTAsImV4cCI6MTc1OTU5NzIxMCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.LM5k0i-HigC4fkaLZrIThRLUmO3Z_LXMnfhM3Ir2Vj4', 1759597210, 1759593610);
INSERT INTO `password_resets` VALUES (26, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTQwMDEsImV4cCI6MTc1OTU5NzYwMSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.bvlosAIV2jdAhdARFmpznCAUDKVm8jkcyIO1EjXgbNE', 1759597601, 1759594001);
INSERT INTO `password_resets` VALUES (27, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTQwMTQsImV4cCI6MTc1OTU5NzYxNCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.F7On_fqp-2tbYW4hZfC3iI8HPqq_WrUkJ-bGcjPgnq4', 1759597614, 1759594014);
INSERT INTO `password_resets` VALUES (28, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTQ1MDYsImV4cCI6MTc1OTU5ODEwNiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.RsGpl3u0c-FCZiizW9_I3Rh6Ftukhd0fWir-Ka-cYmw', 1759598106, 1759594506);
INSERT INTO `password_resets` VALUES (29, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTQ2MjIsImV4cCI6MTc1OTU5ODIyMiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.hRtXXMIETQ4ibd9_Ofw194Ra996AvL4FmMpwMYR7xdQ', 1759598222, 1759594622);
INSERT INTO `password_resets` VALUES (30, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTQ5MjcsImV4cCI6MTc1OTU5ODUyNywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.2Y5r4xJW3Pj91csjtslj-t8DoTivtY4rJ4aY8UNbKPk', 1759598527, 1759594927);
INSERT INTO `password_resets` VALUES (31, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTUwMTgsImV4cCI6MTc1OTU5ODYxOCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.DWpodtnyuzHYDrPasd52kbhNlFIwZvZHu2L8lDtEh3M', 1759598618, 1759595018);
INSERT INTO `password_resets` VALUES (32, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTU0MzcsImV4cCI6MTc1OTU5OTAzNywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.oeYt3QPGOvvjixpm450ffjhdURnkcOPbTQkfS7jAftU', 1759599037, 1759595437);
INSERT INTO `password_resets` VALUES (33, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTU1NjgsImV4cCI6MTc1OTU5OTE2OCwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.UpbjBIK6JCtIYDZl7X2EN0iYktLuINRsx2-uIW-Lgqg', 1759599168, 1759595568);
INSERT INTO `password_resets` VALUES (34, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTU4MTMsImV4cCI6MTc1OTU5OTQxMywidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.0L7gPwdbMacOpRDWibWXuPJB82MINtGQrnO-AW6FY9A', 1759599413, 1759595813);
INSERT INTO `password_resets` VALUES (35, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTYxMTksImV4cCI6MTc1OTU5OTcxOSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.VDio73_kRfPag4tMjO-Se6pAB1_PjD0MfzOXJvEeefA', 1759599719, 1759596119);
INSERT INTO `password_resets` VALUES (36, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTY0OTIsImV4cCI6MTc1OTYwMDA5MiwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.MAFsn0hH0QkiHnZmrVm5EWDtvUOJUFBISwKb4flX47Q', 1759600092, 1759596492);
INSERT INTO `password_resets` VALUES (37, 12, 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3NTk1OTY1MzksImV4cCI6MTc1OTYwMDEzOSwidWlkIjoxMiwiZW1haWwiOiJhbGkyMzAzNDIwQG1pdWVneXB0LmVkdS5lZyIsInR5cGUiOiJwYXNzd29yZF9yZXNldCJ9.stt9uIPwHmAT-EiWfrVlu0EG0TLZa7cKWt2QDVK8gIg', 1759600139, 1759596539);
*/
-- --------------------------------------------------------
-- Table `comments`
DROP TABLE IF EXISTS `comments`;
CREATE TABLE `comments` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`user_id` INT,
`content` TEXT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `likes`
DROP TABLE IF EXISTS `likes`;
CREATE TABLE `likes` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`user_id` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `tags`
DROP TABLE IF EXISTS `tags`;
CREATE TABLE `tags` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`name` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `post_tags`
DROP TABLE IF EXISTS `post_tags`;
CREATE TABLE `post_tags` (
  `post_id` INT NOT NULL,
  `tag_id` INT NOT NULL,
  PRIMARY KEY (`post_id`, `tag_id`),
  KEY `tag_id` (`tag_id`),
  CONSTRAINT `post_tags_ibfk_1` FOREIGN KEY (`post_id`) REFERENCES `posts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `post_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `reports`
DROP TABLE IF EXISTS `reports`;
CREATE TABLE `reports` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`reporter_id` INT,
`reason` TEXT,
`status` TEXT,
`reviewed_by` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `notifications`
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`type` TEXT,
`content` TEXT,
`link` TEXT,
`is_read` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `notifications` VALUES (1, 13, 'message', 'Test User sent you a message', '/messages', 0, 1759498470);
INSERT INTO `notifications` VALUES (2, 14, 'message', 'Test User sent you a message', '/messages', 0, 1759498514);
INSERT INTO `notifications` VALUES (3, 13, 'message', 'Test User sent you a message', '/messages', 0, 1759498668);
INSERT INTO `notifications` VALUES (4, 12, 'message', 'Test User sent you a message', '/messages', 0, 1759498687);
INSERT INTO `notifications` VALUES (5, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759499738);
INSERT INTO `notifications` VALUES (6, 12, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759499750);
INSERT INTO `notifications` VALUES (7, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759501241);
INSERT INTO `notifications` VALUES (8, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759501305);
INSERT INTO `notifications` VALUES (9, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759501316);
INSERT INTO `notifications` VALUES (10, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759501335);
INSERT INTO `notifications` VALUES (11, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759501576);
INSERT INTO `notifications` VALUES (12, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759501595);
INSERT INTO `notifications` VALUES (13, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759501841);
INSERT INTO `notifications` VALUES (14, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759501857);
INSERT INTO `notifications` VALUES (15, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759502340);
INSERT INTO `notifications` VALUES (16, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759502341);
INSERT INTO `notifications` VALUES (17, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759502341);
INSERT INTO `notifications` VALUES (18, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759502341);
INSERT INTO `notifications` VALUES (19, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759502341);
INSERT INTO `notifications` VALUES (20, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759502786);
INSERT INTO `notifications` VALUES (21, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759502786);
INSERT INTO `notifications` VALUES (22, 13, 'message', 'Ali Hussien sent you a message', '/messages', 0, 1759503980);
INSERT INTO `notifications` VALUES (23, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759504044);
INSERT INTO `notifications` VALUES (24, 12, 'message', 'Hana Mohamed sent you a message', '/messages', 0, 1759504067);
*/
-- --------------------------------------------------------
-- Table `groups`
DROP TABLE IF EXISTS `groups`;
CREATE TABLE `groups` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`name` TEXT,
`description` TEXT,
`avatar` TEXT,
`creator_id` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `group_members`
DROP TABLE IF EXISTS `group_members`;
CREATE TABLE `group_members` (
  `group_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `joined_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`group_id`, `user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `group_members_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `group_members_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `message_reactions`
DROP TABLE IF EXISTS `message_reactions`;
CREATE TABLE `message_reactions` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`message_id` INT,
`user_id` INT,
`reaction` TEXT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `typing_indicators`
DROP TABLE IF EXISTS `typing_indicators`;
CREATE TABLE `typing_indicators` (
  `user_id` INT NOT NULL,
  `conversation_id` VARCHAR(255) NOT NULL,
  `is_typing` TINYINT(1) DEFAULT 1,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `conversation_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
-- Add likes table
CREATE TABLE IF NOT EXISTS `likes` (
  `id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
  `post_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_like` (`post_id`, `user_id`),
  CONSTRAINT `fk_like_post` FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_like_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add shared_posts table
CREATE TABLE IF NOT EXISTS `shared_posts` (
  `id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
  `original_post_id` INT NOT NULL,
  `shared_by_user_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `caption` TEXT,
  CONSTRAINT `fk_original_post` FOREIGN KEY (`original_post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_shared_by_user` FOREIGN KEY (`shared_by_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key to comments table if not exists
ALTER TABLE `comments`
ADD CONSTRAINT `fk_comment_post` FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
ADD CONSTRAINT `fk_comment_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;

-- Add trigger to update likes_count in posts table
DELIMITER //
CREATE TRIGGER after_like_insert
AFTER INSERT ON `likes`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `likes_count` = COALESCE(`likes_count`, 0) + 1 
    WHERE `id` = NEW.post_id;
END//

CREATE TRIGGER after_like_delete
AFTER DELETE ON `likes`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `likes_count` = GREATEST(0, COALESCE(`likes_count`, 1) - 1) 
    WHERE `id` = OLD.post_id;
END//

-- Add trigger to update comments_count in posts table
CREATE TRIGGER after_comment_insert
AFTER INSERT ON `comments`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `comments_count` = COALESCE(`comments_count`, 0) + 1 
    WHERE `id` = NEW.post_id;
END//

CREATE TRIGGER after_comment_delete
AFTER DELETE ON `comments`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `comments_count` = GREATEST(0, COALESCE(`comments_count`, 1) - 1) 
    WHERE `id` = OLD.post_id;
END//

-- Add trigger for shared posts
CREATE TRIGGER after_share_insert
AFTER INSERT ON `shared_posts`
FOR EACH ROW
BEGIN
    -- You might want to handle shared post counts differently
    -- This is a placeholder for any additional logic needed
END//

DELIMITER ;
-- Add indexes for better performance on likes table
ALTER TABLE `likes` ADD INDEX `idx_post` (`post_id`);
ALTER TABLE `likes` ADD INDEX `idx_user` (`user_id`);
ALTER TABLE `likes` ADD UNIQUE KEY `unique_like` (`post_id`, `user_id`);
-- Add missing columns to users table
ALTER TABLE `users` ADD COLUMN `avatar` TEXT NULL AFTER `is_online`;
ALTER TABLE `users` ADD COLUMN `bio` TEXT NULL AFTER `avatar`;
ALTER TABLE `users` ADD COLUMN `major` TEXT NULL AFTER `bio`;
ALTER TABLE `users` ADD COLUMN `year` TEXT NULL AFTER `major`;
ALTER TABLE `users` ADD COLUMN `campus` TEXT NULL AFTER `year`;
ALTER TABLE `users` ADD COLUMN `reputation` INT DEFAULT 0 AFTER `campus`;
ALTER TABLE `users` ADD COLUMN `last_seen` INT NULL AFTER `reputation`;



SET FOREIGN_KEY_CHECKS = 1;

COMMIT;*/