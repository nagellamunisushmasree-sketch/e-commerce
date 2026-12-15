ALTER TABLE `Order`
    ADD COLUMN `paymentMethod` ENUM('COD', 'ONLINE') NOT NULL DEFAULT 'COD';

ALTER TABLE `OrderItem`
    ADD COLUMN `status` ENUM('PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    ADD COLUMN `acceptedAt` DATETIME(3) NULL,
    ADD COLUMN `deliveryDate` DATETIME(3) NULL;

UPDATE `OrderItem` AS item
INNER JOIN `Order` AS orderRecord ON orderRecord.id = item.orderId
SET
    item.status = orderRecord.status,
    item.acceptedAt = orderRecord.acceptedAt,
    item.deliveryDate = orderRecord.deliveryDate;
