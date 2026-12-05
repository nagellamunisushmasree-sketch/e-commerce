-- AlterTable
ALTER TABLE `OrderItem`
    ADD COLUMN `returnAcceptedAt` DATETIME(3) NULL,
    ADD COLUMN `returnDate` DATETIME(3) NULL;
