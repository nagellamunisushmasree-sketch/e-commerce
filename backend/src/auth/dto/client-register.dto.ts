
import { IsEmail, IsString, MinLength } from 'class-validator';

export class ClientRegisterDto {
  @IsString()
  @MinLength(3)
  username: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}
