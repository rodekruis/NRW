import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, Min } from 'class-validator';

export class ExposedHouseholdsTriggerDto {
  @ApiProperty({
    example: 1000,
    description: 'Minimum number of exposed households for a trigger.',
  })
  @IsInt()
  @Min(0)
  public readonly threshold: number;

  @ApiProperty({
    example: 4.5,
    description: 'Used to convert exposed population to households.',
  })
  @IsNumber()
  @IsPositive()
  public readonly averageHouseholdSize: number;
}
