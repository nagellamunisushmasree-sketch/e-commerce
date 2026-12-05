ALTER TABLE `User`
    ADD COLUMN `email` VARCHAR(191) NULL,
    ADD UNIQUE INDEX `User_email_key`(`email`);
