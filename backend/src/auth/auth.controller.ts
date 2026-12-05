
import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ClientRegisterDto } from './dto/client-register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/otp.dto';
import { OtpService } from './otp.service';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private otpService: OtpService,
  ) {}

  // Login routes only start the OTP step. The token is returned by otp/verify.
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.otpService.requestOtp({ identifier: dto.username, password: dto.password });
  }

  @Post('otp/verify')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto);
  }

  @Post('client/register')
  register(@Body() dto: ClientRegisterDto) {
    return this.authService.register(dto);
  }
}
