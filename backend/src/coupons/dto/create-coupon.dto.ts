import {
    IsString,
    IsNotEmpty,
    IsEnum,
    IsNumber,
    IsOptional,
    IsBoolean,
    IsInt,
    Min,
    Max,
    IsDateString,
} from 'class-validator';


import {
    CouponDiscountType,
    CouponApplicableTo,
} from '../../generated/prisma/client';

export class CreateCouponDto {
    @IsString()
    @IsNotEmpty()
    code: string;


    @IsEnum(CouponDiscountType)
    discountType: CouponDiscountType;

    @IsNumber()
    @Min(0)
    discountValue: number;

    @IsNumber()
    @Min(0)
    minimumOrderAmount: number;

    @IsEnum(CouponApplicableTo)
    applicableTo: CouponApplicableTo;

    @IsOptional()
    @IsString()
    applicableCategory?: string;

    @IsInt()
    @Min(1)
    usageLimitPerCustomer: number;

    @IsOptional()
    @IsInt()
    @Min(1)
    totalUsageLimit?: number;

    @IsOptional()
    @IsDateString()
    startDate?: string;

    @IsOptional()
    @IsDateString()
    endDate?: string;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;

    @IsOptional()
    @IsBoolean()
    autoApply?: boolean;

    @IsOptional()
    @IsBoolean()
    weekendsOnly?: boolean;
}