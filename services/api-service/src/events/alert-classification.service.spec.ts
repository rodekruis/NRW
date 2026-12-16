import { addDays, addHours } from 'date-fns';

import { AlertConfigsService } from '@api-service/src/alert-configs/alert-configs.service';
import { AlertConfigResponseDto } from '@api-service/src/alert-configs/dto/alert-config-response.dto';
import {
  AlertClassificationInput,
  AlertClassificationService,
} from '@api-service/src/events/alert-classification.service';
import { FLOOD_CLASSIFICATION_BY_COUNTRY } from '@api-service/src/seed/seed-data/seed-alert-configs.const';
import {
  AlertClass,
  AlertClassificationLevel,
  HazardType,
} from '@api-service/src/shared-enums';
import {
  buildAlert,
  buildSeverityData,
} from '@api-service/test/helpers/alert.helper';

function toClassificationInput({
  alert,
  hazardType = HazardType.floods,
  issuedAt = new Date(),
}: {
  alert: ReturnType<typeof buildAlert>;
  hazardType?: HazardType;
  issuedAt?: Date;
}): AlertClassificationInput {
  return {
    countryCodeIso3: 'ETH',
    hazardType,
    issuedAt,
    severity: alert.severity,
  };
}

const {
  singleThreshold: single,
  low,
  medium: med,
  high,
} = AlertClassificationLevel;

// Severity thresholds: low >= 1.5, med >= 5, high >= 20 (return period). The alert class is the highest level the median reaches.
// Trigger: at least 85% of runs reach the high threshold at the trigger lead time of 7 days (see trigger tests)
const testFloodConfig: Partial<AlertConfigResponseDto> = {
  hazardType: HazardType.floods,
  severityClassLevels: [
    { label: low, threshold: 1.5 },
    { label: med, threshold: 5 },
    { label: high, threshold: 20 },
  ],
  triggerAlertClass: AlertClass.high,
  triggerProbabilityThreshold: 0.85,
  triggerLeadTimeDuration: 'P7D',
};

const testTropicalCycloneConfig: Partial<AlertConfigResponseDto> = {
  hazardType: HazardType.tropicalCyclone,
  severityClassLevels: [{ label: single, threshold: 0 }],
  triggerAlertClass: AlertClass.high,
  triggerProbabilityThreshold: null,
  triggerLeadTimeDuration: 'P3D',
};

const testDroughtConfig: Partial<AlertConfigResponseDto> = {
  hazardType: HazardType.drought,
  severityClassLevels: [{ label: single, threshold: 0.2 }],
  triggerAlertClass: null,
  triggerProbabilityThreshold: null,
};

describe('AlertClassificationService', () => {
  let service: AlertClassificationService;
  let alertConfigsService: AlertConfigsService;

  beforeEach(() => {
    const configsByHazardType: Record<string, AlertConfigResponseDto> = {
      [HazardType.floods]: testFloodConfig as AlertConfigResponseDto,
      [HazardType.drought]: testDroughtConfig as AlertConfigResponseDto,
      [HazardType.tropicalCyclone]:
        testTropicalCycloneConfig as AlertConfigResponseDto,
    };

    alertConfigsService = new AlertConfigsService(null as never);

    jest
      .spyOn(alertConfigsService, 'getAlertConfigs')
      .mockImplementation(({ hazardType }) =>
        Promise.resolve(
          hazardType && configsByHazardType[hazardType]
            ? [configsByHazardType[hazardType]]
            : [],
        ),
      );
    service = new AlertClassificationService(alertConfigsService);
  });

  describe('classifyAlert', () => {
    it('should throw when no config exists for hazard type', async () => {
      const alert = buildAlert();
      await expect(
        service.classifyAlert(
          toClassificationInput({ alert, hazardType: 'unknown' as HazardType }),
        ),
      ).rejects.toThrow(
        "No classification config found for hazard type 'unknown'",
      );
    });

    it('should pass countryCodeIso3 to getAlertConfigs', async () => {
      const alert = buildAlert();
      const input: AlertClassificationInput = {
        countryCodeIso3: 'UGA',
        hazardType: HazardType.floods,
        issuedAt: new Date(),
        severity: alert.severity,
      };

      await service.classifyAlert(input);

      expect(alertConfigsService.getAlertConfigs).toHaveBeenCalledWith({
        countryCodeIso3: 'UGA',
        hazardType: HazardType.floods,
      });
    });

    describe('floods', () => {
      it('should return null alertClass when severity is below all thresholds', async () => {
        const alert = buildAlert({
          severity: buildSeverityData({
            start: new Date('2026-04-01T00:00:00Z'),
            end: new Date('2026-04-02T00:00:00Z'),
            medianValue: 1.0,
            runValues: [0.5, 1.0],
          }),
        });

        const result = await service.classifyAlert(
          toClassificationInput({ alert }),
        );
        expect(result.alertClass).toBeNull();
      });

      it.each([
        {
          scenario: 'low when the median reaches the low threshold',
          medianValue: 2,
          runValues: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
          expectedAlertClass: AlertClass.low,
        },
        {
          scenario:
            'medium when the median reaches the medium threshold, however few runs reach it',
          medianValue: 6,
          runValues: [6, 6, 6, 6, 6, 6, 1, 1, 1, 1],
          expectedAlertClass: AlertClass.medium,
        },
      ])(
        'should return $scenario',
        async ({ medianValue, runValues, expectedAlertClass }) => {
          // Arrange
          const alert = buildAlert({
            severity: buildSeverityData({
              start: new Date('2026-04-01T00:00:00Z'),
              end: new Date('2026-04-02T00:00:00Z'),
              medianValue,
              runValues,
            }),
          });

          // Act
          const result = await service.classifyAlert(
            toClassificationInput({ alert }),
          );

          // Assert
          expect(result.alertClass).toBe(expectedAlertClass);
        },
      );

      it('should return high alertClass for high severity with high probability', async () => {
        const alert = buildAlert({
          severity: buildSeverityData({
            start: new Date('2026-04-01T00:00:00Z'),
            end: new Date('2026-04-02T00:00:00Z'),
            medianValue: 25,
            runValues: [25, 25, 25, 25, 25, 25, 25, 25, 25, 25],
          }),
        });

        const result = await service.classifyAlert(
          toClassificationInput({ alert }),
        );
        expect(result.alertClass).toBe(AlertClassificationLevel.high);
      });

      it('should pick highest alertClass across multiple lead times and compute correct dates', async () => {
        // LT1: Apr 1–2, median=2, all runs=2 → 'low'
        // LT2: Apr 3–5, median=25, all runs=25 → 'high'
        const alert = buildAlert({
          severity: [
            ...buildSeverityData({
              start: new Date('2026-04-01T00:00:00Z'),
              end: new Date('2026-04-02T00:00:00Z'),
              medianValue: 2,
              runValues: [2, 2, 2],
            }),
            ...buildSeverityData({
              start: new Date('2026-04-03T00:00:00Z'),
              end: new Date('2026-04-05T00:00:00Z'),
              medianValue: 25,
              runValues: [25, 25, 25],
            }),
          ],
        });

        const result = await service.classifyAlert(
          toClassificationInput({ alert }),
        );
        expect(result.alertClass).toBe(AlertClassificationLevel.high);
        expect(result.startAt).toEqual(new Date('2026-04-01T00:00:00Z'));
        expect(result.endAt).toEqual(new Date('2026-04-05T00:00:00Z'));
        expect(result.reachesPeakAlertClassAt).toEqual(
          new Date('2026-04-03T00:00:00Z'),
        );
      });

      it('should exclude below-low-threshold intervals from startAt/endAt', async () => {
        // Simulates the pipeline's generic min-threshold (e.g. 1.5yr RP) being
        // more permissive than the country-specific low threshold: the first
        // interval clears the pipeline gate but classifies as null here.
        const alert = buildAlert({
          severity: [
            ...buildSeverityData({
              start: new Date('2026-04-01T00:00:00Z'),
              end: new Date('2026-04-02T00:00:00Z'),
              medianValue: 1.0,
              runValues: [1.0, 1.0, 1.0],
            }),
            ...buildSeverityData({
              start: new Date('2026-04-03T00:00:00Z'),
              end: new Date('2026-04-05T00:00:00Z'),
              medianValue: 25,
              runValues: [25, 25, 25],
            }),
            ...buildSeverityData({
              start: new Date('2026-04-06T00:00:00Z'),
              end: new Date('2026-04-07T00:00:00Z'),
              medianValue: 1.0,
              runValues: [1.0, 1.0, 1.0],
            }),
          ],
        });

        const result = await service.classifyAlert(
          toClassificationInput({ alert }),
        );
        expect(result.alertClass).toBe(AlertClassificationLevel.high);
        expect(result.startAt).toEqual(new Date('2026-04-03T00:00:00Z'));
        expect(result.endAt).toEqual(new Date('2026-04-05T00:00:00Z'));
      });

      describe('trigger', () => {
        // Trigger lead time window for daily floods with P7D: 6 days < peak - issuedAt <= 7 days
        it.each([
          {
            leadTime: 'exactly the trigger lead time',
            peakAt: '2026-04-06T00:00:00Z',
            expected: true,
          },
          {
            leadTime:
              'within one forecast interval before the trigger lead time',
            peakAt: '2026-04-05T12:00:00Z',
            expected: true,
          },
          {
            leadTime: 'one forecast interval before the trigger lead time',
            peakAt: '2026-04-05T00:00:00Z',
            expected: false,
          },
          {
            leadTime: 'too short',
            peakAt: '2026-04-01T00:00:00Z',
            expected: false,
          },
          {
            leadTime: 'too long',
            peakAt: '2026-04-07T00:00:00Z',
            expected: false,
          },
        ])(
          'should be $expected when high alertClass is reached at $leadTime',
          async ({ peakAt, expected }) => {
            // Arrange
            const start = new Date(peakAt);
            const alert = buildAlert({
              severity: buildSeverityData({
                start,
                end: addDays(start, 1),
                medianValue: 25,
                runValues: [25, 25, 25],
              }),
            });

            // Act
            const result = await service.classifyAlert(
              toClassificationInput({
                alert,
                hazardType: HazardType.floods,
                issuedAt: new Date('2026-03-30T00:00:00Z'),
              }),
            );

            // Assert
            expect(result.alertClass).toBe(AlertClassificationLevel.high);
            expect(result.trigger).toBe(expected);
          },
        );

        it('should be false when alertClass is below trigger threshold', async () => {
          const alert = buildAlert({
            severity: buildSeverityData({
              start: new Date('2026-04-01T00:00:00Z'),
              end: new Date('2026-04-02T00:00:00Z'),
              medianValue: 2,
              runValues: [2, 2, 2],
            }),
          });

          const result = await service.classifyAlert(
            toClassificationInput({ alert }),
          );
          expect(result.alertClass).toBe(AlertClassificationLevel.low);
          expect(result.trigger).toBe(false);
        });

        it('should be false when high alertClass is reached at the trigger lead time, but too few runs reach the high threshold', async () => {
          // Arrange: 6 of 10 runs reach the high threshold, the trigger needs 85%
          const alert = buildAlert({
            severity: buildSeverityData({
              start: new Date('2026-04-06T00:00:00Z'),
              end: new Date('2026-04-07T00:00:00Z'),
              medianValue: 25,
              runValues: [25, 25, 25, 25, 25, 25, 1, 1, 1, 1],
            }),
          });

          // Act
          const result = await service.classifyAlert(
            toClassificationInput({
              alert,
              issuedAt: new Date('2026-03-30T00:00:00Z'),
            }),
          );

          // Assert
          expect(result.alertClass).toBe(AlertClassificationLevel.high);
          expect(result.trigger).toBe(false);
        });

        it('should use the first time interval in which enough runs reach the high threshold, not the first high one', async () => {
          // Arrange: high from Apr 2 (before the trigger lead time window), but only from Apr 6 (in the window) with enough runs
          const alert = buildAlert({
            severity: [
              ...buildSeverityData({
                start: new Date('2026-04-02T00:00:00Z'),
                end: new Date('2026-04-03T00:00:00Z'),
                medianValue: 25,
                runValues: [25, 25, 25, 25, 25, 25, 1, 1, 1, 1],
              }),
              ...buildSeverityData({
                start: new Date('2026-04-06T00:00:00Z'),
                end: new Date('2026-04-07T00:00:00Z'),
                medianValue: 25,
                runValues: [25, 25, 25, 25, 25, 25, 25, 25, 25, 25],
              }),
            ],
          });

          // Act
          const result = await service.classifyAlert(
            toClassificationInput({
              alert,
              issuedAt: new Date('2026-03-30T00:00:00Z'),
            }),
          );

          // Assert
          expect(result.reachesPeakAlertClassAt).toEqual(
            new Date('2026-04-02T00:00:00Z'),
          );
          expect(result.trigger).toBe(true);
        });
      });
    });

    describe('tropicalCyclone', () => {
      // Trigger lead time window for 6-hourly tropical cyclones with P3D: 66 hours < peak - issuedAt <= 72 hours
      it.each([
        { hoursAhead: 72, expected: true },
        { hoursAhead: 69, expected: true },
        { hoursAhead: 66, expected: false },
        { hoursAhead: 75, expected: false },
      ])(
        'should give trigger $expected when high alertClass is reached $hoursAhead hours ahead',
        async ({ hoursAhead, expected }) => {
          // Arrange
          const issuedAt = new Date('2026-03-30T00:00:00Z');
          const start = addHours(issuedAt, hoursAhead);
          const alert = buildAlert({
            severity: buildSeverityData({
              start,
              end: addHours(start, 3),
              medianValue: 1,
              runValues: [1, 1, 1],
            }),
          });

          // Act
          const result = await service.classifyAlert(
            toClassificationInput({
              alert,
              hazardType: HazardType.tropicalCyclone,
              issuedAt,
            }),
          );

          // Assert
          expect(result.alertClass).toBe(AlertClassificationLevel.high);
          expect(result.trigger).toBe(expected);
        },
      );
    });

    describe('drought', () => {
      it('should classify as high with no trigger', async () => {
        const alert = buildAlert({
          severity: buildSeverityData({
            start: new Date('2026-04-01T00:00:00Z'),
            end: new Date('2026-07-01T00:00:00Z'),
            medianValue: 0.3,
            runValues: [0.4],
          }),
        });

        const result = await service.classifyAlert(
          toClassificationInput({ alert, hazardType: HazardType.drought }),
        );
        expect(result.alertClass).toBe(AlertClassificationLevel.high);
        expect(result.trigger).toBe(false);
      });
    });
  });
});

// Uses the real ZMB seed config (severity low/medium/high at RP2/RP5/RP10, trigger at 80% of runs at RP10 at P7D).
// GloFAS delivers between 34 and 51 ensemble runs; probability is relative to the runs available.
describe('AlertClassificationService with ZMB flood config', () => {
  const zambiaFloodConfig: Partial<AlertConfigResponseDto> = {
    hazardType: HazardType.floods,
    ...FLOOD_CLASSIFICATION_BY_COUNTRY.ZMB,
  };
  const exceedingReturnPeriod = 20;
  const nonExceedingReturnPeriod = 5;
  const issuedAt = new Date('2026-04-01T00:00:00Z');

  let service: AlertClassificationService;

  beforeEach(() => {
    const alertConfigsService = new AlertConfigsService(null as never);
    jest
      .spyOn(alertConfigsService, 'getAlertConfigs')
      .mockResolvedValue([zambiaFloodConfig as AlertConfigResponseDto]);
    service = new AlertClassificationService(alertConfigsService);
  });

  function buildZambiaClassificationInput({
    exceedingRunCount,
    runCount,
  }: {
    exceedingRunCount: number;
    runCount: number;
  }): AlertClassificationInput {
    const runValues = [
      ...Array<number>(exceedingRunCount).fill(exceedingReturnPeriod),
      ...Array<number>(runCount - exceedingRunCount).fill(
        nonExceedingReturnPeriod,
      ),
    ];
    const sortedRunValues = [...runValues].sort((a, b) => a - b);
    const medianValue = sortedRunValues[Math.floor(runCount / 2)];

    return {
      countryCodeIso3: 'ZMB',
      hazardType: HazardType.floods,
      issuedAt,
      // At the ZMB trigger lead time (P7D)
      severity: buildSeverityData({
        start: new Date('2026-04-08T00:00:00Z'),
        end: new Date('2026-04-09T00:00:00Z'),
        medianValue,
        runValues,
      }),
    };
  }

  it.each([
    {
      exceedingRunCount: 25,
      runCount: 51,
      expectedAlertClass: AlertClass.medium,
      expectedTrigger: false,
    },
    {
      exceedingRunCount: 26,
      runCount: 51,
      expectedAlertClass: AlertClass.high,
      expectedTrigger: false,
    },
    {
      exceedingRunCount: 40,
      runCount: 51,
      expectedAlertClass: AlertClass.high,
      expectedTrigger: false,
    },
    {
      exceedingRunCount: 41,
      runCount: 51,
      expectedAlertClass: AlertClass.high,
      expectedTrigger: true,
    },
    {
      exceedingRunCount: 27,
      runCount: 34,
      expectedAlertClass: AlertClass.high,
      expectedTrigger: false,
    },
    {
      exceedingRunCount: 28,
      runCount: 34,
      expectedAlertClass: AlertClass.high,
      expectedTrigger: true,
    },
  ])(
    'should return $expectedAlertClass alertClass and trigger $expectedTrigger when $exceedingRunCount/$runCount runs exceed RP10 within P7D',
    async ({
      exceedingRunCount,
      runCount,
      expectedAlertClass,
      expectedTrigger,
    }) => {
      // Arrange
      const input = buildZambiaClassificationInput({
        exceedingRunCount,
        runCount,
      });

      // Act
      const result = await service.classifyAlert(input);

      // Assert
      expect(result.alertClass).toBe(expectedAlertClass);
      expect(result.trigger).toBe(expectedTrigger);
    },
  );
});

// Uses the real ETH seed config (severity low/medium/high at RP2/RP5/RP10, trigger at 75% of runs at RP10 at P7D).
describe('AlertClassificationService with ETH flood config', () => {
  const ethiopiaFloodConfig: Partial<AlertConfigResponseDto> = {
    hazardType: HazardType.floods,
    ...FLOOD_CLASSIFICATION_BY_COUNTRY.ETH,
  };
  const issuedAt = new Date('2026-04-01T00:00:00Z');

  let service: AlertClassificationService;

  beforeEach(() => {
    const alertConfigsService = new AlertConfigsService(null as never);
    jest
      .spyOn(alertConfigsService, 'getAlertConfigs')
      .mockResolvedValue([ethiopiaFloodConfig as AlertConfigResponseDto]);
    service = new AlertClassificationService(alertConfigsService);
  });

  function buildEthiopiaClassificationInput({
    medianValue,
    runValues,
    start = new Date('2026-04-03T00:00:00Z'),
  }: {
    medianValue: number;
    runValues: number[];
    start?: Date;
  }): AlertClassificationInput {
    return {
      countryCodeIso3: 'ETH',
      hazardType: HazardType.floods,
      issuedAt,
      severity: buildSeverityData({
        start,
        end: addDays(start, 1),
        medianValue,
        runValues,
      }),
    };
  }

  it.each([
    {
      scenario: 'null when the median stays below the low threshold',
      medianValue: 1.5,
      runValues: [3, 3, 3, 3, 1.5, 1.5, 1, 1, 1, 1],
      expectedAlertClass: null,
    },
    {
      scenario: 'low when the median reaches the low threshold',
      medianValue: 3,
      runValues: [6, 6, 6, 3, 3, 3, 1, 1, 1, 1],
      expectedAlertClass: AlertClass.low,
    },
    {
      scenario:
        'medium when the median reaches the medium threshold, also when fewer than 75% of runs do',
      medianValue: 6,
      runValues: [6, 6, 6, 6, 6, 6, 1, 1, 1, 1],
      expectedAlertClass: AlertClass.medium,
    },
    {
      scenario: 'high when the median reaches the high threshold',
      medianValue: 12,
      runValues: [12, 12, 12, 12, 12, 12, 3, 3, 1, 1],
      expectedAlertClass: AlertClass.high,
    },
  ])(
    'should return $scenario',
    async ({ medianValue, runValues, expectedAlertClass }) => {
      // Arrange
      const input = buildEthiopiaClassificationInput({
        medianValue,
        runValues,
      });

      // Act
      const result = await service.classifyAlert(input);

      // Assert
      expect(result.alertClass).toBe(expectedAlertClass);
    },
  );

  it.each([
    { exceedingRunCount: 7, expectedTrigger: false },
    { exceedingRunCount: 8, expectedTrigger: true },
  ])(
    'should return trigger $expectedTrigger when $exceedingRunCount/10 runs exceed RP10 at P7D',
    async ({ exceedingRunCount, expectedTrigger }) => {
      // Arrange
      const runValues = [
        ...Array<number>(exceedingRunCount).fill(12),
        ...Array<number>(10 - exceedingRunCount).fill(3),
      ];
      const input = buildEthiopiaClassificationInput({
        medianValue: 12,
        runValues,
        start: new Date('2026-04-08T00:00:00Z'),
      });

      // Act
      const result = await service.classifyAlert(input);

      // Assert
      expect(result.alertClass).toBe(AlertClass.high);
      expect(result.trigger).toBe(expectedTrigger);
    },
  );
});
