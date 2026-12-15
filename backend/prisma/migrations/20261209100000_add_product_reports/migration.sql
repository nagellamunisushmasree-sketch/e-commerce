CREATE TABLE `ProductReport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `orderItemId` INTEGER NOT NULL,
    `report` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProductReport_createdAt_idx`(`createdAt`),
    INDEX `ProductReport_orderItemId_idx`(`orderItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ProductReport`
    ADD CONSTRAINT `ProductReport_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ProductReport`
    ADD CONSTRAINT `ProductReport_orderItemId_fkey`
    FOREIGN KEY (`orderItemId`) REFERENCES `OrderItem`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
