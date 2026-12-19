import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { ClassLevelDto } from '@api-service/src/alert-configs/dto/class-level.dto';
import {
  AlertClass,
  AlertClassificationLevel,
  HazardType,
} from '@api-service/src/shared-enums';

export class AlertConfigCreateDto {
  @ApiProperty({ example: 'KEN' })
  @IsString()
  public readonly countryCodeIso3: string;

  @ApiProperty({ enum: HazardType, example: HazardType.floods })
  @IsEnum(HazardType)
  public readonly hazardType: HazardType;

  @ApiProperty({ example: 'G5142' })
  @IsString()
  public readonly spatialExtentName: string;

  @ApiProperty({ type: [String], example: ['KEN.10_1'] })
  @IsArray()
  @IsString({ each: true })
  public readonly spatialExtentPlaceCodes: string[];

  @ApiProperty({
    example: [
      {
        'lead-time-spectrum': [
          '0-day',
          '1-day',
          '2-day',
          '3-day',
          '4-day',
          '5-day',
          '6-day',
          '7-day',
        ],
      },
    ],
  })
  @IsArray()
  @IsObject({ each: true })
  public readonly temporalExtents: Record<string, string[] | number[]>[];

  @ApiProperty({
    type: [ClassLevelDto],
    example: [
      { label: AlertClassificationLevel.low, threshold: 100 },
      { label: AlertClassificationLevel.medium, threshold: 200 },
      { label: AlertClassificationLevel.high, threshold: 400 },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClassLevelDto)
  public readonly severityClassLevels: ClassLevelDto[];

  @ApiPropertyOptional({ example: AlertClass.high })
  @IsOptional()
  @IsString()
  public readonly triggerAlertClass?: AlertClass | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 0.75,
    description:
      'Share of ensemble runs (0 to 1) that must reach the lowest severity level of the trigger alert class. Null when the trigger has no probability condition.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  public readonly triggerProbabilityThreshold?: number | null;

  @ApiPropertyOptional({ example: 'P7D' })
  @IsOptional()
  @IsString()
  public readonly triggerLeadTimeDuration?: string | null;
}
