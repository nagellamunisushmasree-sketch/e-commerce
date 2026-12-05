import { IsNotEmpty, IsString, IsUUID, Matches, MinLength } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class VerifyOtpDto {
  @IsUUID()
  challengeId: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}
