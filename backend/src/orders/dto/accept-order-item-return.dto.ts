import { IsString, Matches } from 'class-validator';

export class AcceptOrderItemReturnDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'returnDate must be YYYY-MM-DD' })
  returnDate: string;
}
