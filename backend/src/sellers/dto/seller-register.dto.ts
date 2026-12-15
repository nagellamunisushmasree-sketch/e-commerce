
import {
    IsEmail,
    IsNotEmpty,
    IsOptional,
    IsString,
    Matches,
    MinLength,
} from 'class-validator';

export class SellerRegisterDto {
    @IsString()
    @IsNotEmpty()
    fullName: string;
    
    @IsEmail()
    email: string;

    @IsString()
    @Matches(/^[6-9]\d{9}$/, {
        message: 'Enter a valid 10-digit mobile number',
    })
    mobile: string;

    @IsString()
    @MinLength(8)
    password: string;

    @IsString()
    @Matches(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/, {
        message: 'Enter a valid GST number',
    })
    gstNumber: string;

    @IsOptional()
    @IsString()
    address?: string;
}
