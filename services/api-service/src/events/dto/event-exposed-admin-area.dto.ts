import { ApiProperty } from '@nestjs/swagger';

import { LayerName } from '@api-service/src/shared-enums';

class AdminAreaExposureDto {
  @ApiProperty({
    enum: LayerName,
    example: LayerName.exposedPopulation,
  })
  public readonly layerName: LayerName;

  @ApiProperty({ example: 20_000, type: Number, nullable: true })
  public readonly total: number | null; // TODO, make non-nullable again when possible.

  @ApiProperty({ example: 5_000 })
  public readonly exposed: number;

  @ApiProperty({
    example: 1_111,
    type: Number,
    nullable: true,
    description:
      'Exposed population converted to households, using the average household size of the alert config. Null when no household size is configured or the layer is not exposed population.',
  })
  public readonly exposedHouseholds: number | null;
}

export class ExposedAdminAreaDto {
  @ApiProperty({ example: 'KEN_01_001' })
  public readonly placeCode: string;

  @ApiProperty({ example: 1 })
  public readonly adminLevel: number;

  @ApiProperty({ example: 'Region A' })
  public readonly name: string;

  @ApiProperty({ type: [AdminAreaExposureDto] })
  public readonly exposure: AdminAreaExposureDto[];
}
