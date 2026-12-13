-- Align users.role enum with Phase 1 domain roles (MEMBER, ADMIN) without dropping data
ALTER TABLE `users` MODIFY COLUMN `role` ENUM('USER', 'MEMBER', 'ADMIN') NOT NULL DEFAULT 'MEMBER';
UPDATE `users` SET `role` = 'MEMBER' WHERE `role` = 'USER';
ALTER TABLE `users` MODIFY COLUMN `role` ENUM('MEMBER', 'ADMIN') NOT NULL DEFAULT 'MEMBER';
