UPDATE `OrderItem` AS orderItem
INNER JOIN `Product` AS product ON product.id = orderItem.productId
INNER JOIN `User` AS itemOwner
    ON itemOwner.id = orderItem.adminId
    AND itemOwner.role = 'ADMIN'
SET orderItem.adminId = (
    SELECT sellerProfile.userId
    FROM `SellerProfile` AS sellerProfile
    INNER JOIN `User` AS seller ON seller.id = sellerProfile.userId
    WHERE sellerProfile.fullName = 'NagellaMuniSushmaSree'
      AND sellerProfile.status = 'APPROVED'
      AND seller.role = 'SELLER'
)
WHERE product.adminId IN (
    SELECT admin.id
    FROM `User` AS admin
    WHERE admin.role = 'ADMIN'
)
OR product.adminId = (
    SELECT sellerProfile.userId
    FROM `SellerProfile` AS sellerProfile
    INNER JOIN `User` AS seller ON seller.id = sellerProfile.userId
    WHERE sellerProfile.fullName = 'NagellaMuniSushmaSree'
      AND sellerProfile.status = 'APPROVED'
      AND seller.role = 'SELLER'
);

UPDATE `Product` AS product
INNER JOIN `User` AS originalOwner
    ON originalOwner.id = product.adminId
    AND originalOwner.role = 'ADMIN'
SET product.adminId = (
    SELECT sellerProfile.userId
    FROM `SellerProfile` AS sellerProfile
    INNER JOIN `User` AS seller ON seller.id = sellerProfile.userId
    WHERE sellerProfile.fullName = 'NagellaMuniSushmaSree'
      AND sellerProfile.status = 'APPROVED'
      AND seller.role = 'SELLER'
);
