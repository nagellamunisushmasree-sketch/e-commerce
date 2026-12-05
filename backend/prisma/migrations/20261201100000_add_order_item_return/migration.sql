-- AlterTable
ALTER TABLE `OrderItem`
    ADD COLUMN `returnReason` TEXT NULL,
    ADD COLUMN `returnRequestedAt` DATETIME(3) NULL;
