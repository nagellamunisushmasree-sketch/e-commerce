import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateProductReportDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  report: string;
}
