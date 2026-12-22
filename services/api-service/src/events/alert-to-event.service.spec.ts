import { Test } from '@nestjs/testing';
import { Event } from '@prisma/client';

import { AlertClassificationService } from '@api-service/src/events/alert-classification.service';
import {
  AlertToEventService,
  ForecastMetadata,
} from '@api-service/src/events/alert-to-event.service';
import { EventsRepository } from '@api-service/src/events/events.repository';
import { ClassificationResult } from '@api-service/src/events/interfaces/classification-result';
import {
  AlertClass,
  ForecastSource,
  HazardType,
} from '@api-service/src/shared-enums';
import { buildAlert } from '@api-service/test/helpers/alert.helper';

function buildClassificationResult(
  overrides: Partial<ClassificationResult> = {},
): ClassificationResult {
  return {
    alertClassPerTimeInterval: new Map([
      ['2026-04-01T00:00:00Z', AlertClass.high],
    ]),
    alertClass: AlertClass.high,
    startAt: new Date('2026-04-01T00:00:00Z'),
    endAt: new Date('2026-04-02T00:00:00Z'),
    reachesTriggerAlertClassAt: new Date('2026-04-01T00:00:00Z'),
    trigger: true,
    ...overrides,
  };
}

function buildForecastMetadata(
  overrides: Partial<ForecastMetadata> = {},
): ForecastMetadata {
  return {
    countryCodeIso3: 'ETH',
    hazardType: HazardType.floods,
    forecastSources: [ForecastSource.glofasRiverDischarge],
    issuedAt: new Date('2026-03-30T00:00:00Z'),
    ...overrides,
  };
}

describe('AlertToEventService', () => {
  let service: AlertToEventService;
  let classificationService: jest.Mocked<AlertClassificationService>;
  let repository: jest.Mocked<EventsRepository>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AlertToEventService,
        {
          provide: AlertClassificationService,
          useValue: { classifyAlert: jest.fn() },
        },
        {
          provide: EventsRepository,
          useValue: {
            getOpenEventByName: jest.fn(),
            getAlertHistoryForEvent: jest.fn(),
            createEvent: jest.fn(),
            updateEvent: jest.fn(),
            closeOpenEventsByName: jest.fn(),
            closeOpenEventsMissingFromForecast: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(AlertToEventService);
    classificationService = module.get(AlertClassificationService);
    repository = module.get(EventsRepository);
  });

  describe('matchAndStore', () => {
    it('should propagate error when classification throws', async () => {
      classificationService.classifyAlert.mockRejectedValue(
        new Error('No classification config found'),
      );

      await expect(
        service.matchAndStore({
          alert: buildAlert(),
          forecast: buildForecastMetadata(),
        }),
      ).rejects.toThrow('No classification config found');
      expect(repository.createEvent).not.toHaveBeenCalled();
    });

    it('should close existing event and skip creation when alertClass is null', async () => {
      classificationService.classifyAlert.mockResolvedValue(
        buildClassificationResult({ alertClass: null }),
      );

      const alert = buildAlert();
      const forecast = buildForecastMetadata();
      const result = await service.matchAndStore({ alert, forecast });

      expect(result).toBeNull();
      expect(repository.closeOpenEventsByName).toHaveBeenCalledWith({
        eventName: alert.eventName,
        issuedAt: forecast.issuedAt,
      });
      expect(repository.createEvent).not.toHaveBeenCalled();
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('should create a new event when no open event exists', async () => {
      const classification = buildClassificationResult();
      classificationService.classifyAlert.mockResolvedValue(classification);
      repository.getOpenEventByName.mockResolvedValue(null);
      repository.createEvent.mockResolvedValue({ id: 99 } as Event);

      const alert = buildAlert();
      const forecast = buildForecastMetadata();
      const result = await service.matchAndStore({ alert, forecast });

      expect(result).toBe(99);
      expect(repository.createEvent).toHaveBeenCalledWith({
        countryCodeIso3: forecast.countryCodeIso3,
        eventName: alert.eventName,
        hazardType: forecast.hazardType,
        forecastSources: forecast.forecastSources,
        alertClass: AlertClass.high,
        centroid: {
          latitude: alert.centroid.latitude,
          longitude: alert.centroid.longitude,
        },
        startAt: classification.startAt,
        reachesTriggerAt: classification.reachesTriggerAlertClassAt,
        endAt: classification.endAt,
        firstIssuedAt: forecast.issuedAt,
        lastUpdatedAt: forecast.issuedAt,
      });
    });

    it('should set endAt to forecastStaleAt, if forecastEndAt is before that', async () => {
      // Arrange
      const classification = buildClassificationResult({
        endAt: new Date('2026-03-24T23:59:59Z'),
      });
      classificationService.classifyAlert.mockResolvedValue(classification);
      repository.getOpenEventByName.mockResolvedValue(null);
      repository.createEvent.mockResolvedValue({ id: 99 } as Event);
      const forecast = buildForecastMetadata({
        hazardType: HazardType.floods,
        issuedAt: new Date('2026-03-24T12:00:00Z'),
      });

      // Act
      await service.matchAndStore({ alert: buildAlert(), forecast });

      // Assert
      expect(repository.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          endAt: new Date('2026-03-25T14:24:00Z'),
        }),
      );
    });

    it('should set endAt to forecastEndAt, if that is after forecastStaleAt', async () => {
      // Arrange
      const classification = buildClassificationResult({
        endAt: new Date('2026-03-28T23:59:59Z'),
      });
      classificationService.classifyAlert.mockResolvedValue(classification);
      repository.getOpenEventByName.mockResolvedValue(null);
      repository.createEvent.mockResolvedValue({ id: 99 } as Event);
      const forecast = buildForecastMetadata({
        hazardType: HazardType.floods,
        issuedAt: new Date('2026-03-24T12:00:00Z'),
      });

      // Act
      await service.matchAndStore({ alert: buildAlert(), forecast });

      // Assert
      expect(repository.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          endAt: classification.endAt,
        }),
      );
    });

    it('should set event startAt to latest alert startAt when no history is ongoing', async () => {
      const classification = buildClassificationResult({
        startAt: new Date('2026-04-08T00:00:00Z'),
        endAt: new Date('2026-04-06T00:00:00Z'),
      });
      classificationService.classifyAlert
        .mockResolvedValueOnce(classification)
        .mockResolvedValueOnce(
          buildClassificationResult({
            startAt: new Date('2026-04-10T00:00:00Z'),
          }),
        );

      const existingEvent = {
        id: 42,
        created: new Date(),
        updated: new Date(),
        countryCodeIso3: 'ETH',
        eventName: 'station-A',
        hazardType: HazardType.floods,
        forecastSources: [ForecastSource.glofasRiverDischarge],
        alertClass: AlertClass.medium,
        centroid: { latitude: 0.35, longitude: 32.6 },
        startAt: new Date('2026-04-03T00:00:00Z'),
        reachesTriggerAt: null,
        endAt: new Date('2026-04-04T00:00:00Z'),
        firstIssuedAt: new Date('2026-03-28T00:00:00Z'),
        lastUpdatedAt: new Date('2026-03-28T00:00:00Z'),
        closedAt: null,
      };
      repository.getOpenEventByName.mockResolvedValue(existingEvent);
      repository.getAlertHistoryForEvent.mockResolvedValue([
        {
          countryCodeIso3: 'ETH',
          eventName: 'station-A',
          issuedAt: new Date('2026-04-01T00:00:00Z'),
          hazardType: HazardType.floods,
          severityData: [],
        },
      ]);

      const result = await service.matchAndStore({
        alert: buildAlert(),
        forecast: buildForecastMetadata({
          forecastSources: [
            ForecastSource.worldpop,
            ForecastSource.glofasRiverDischarge,
          ],
        }),
      });

      expect(result).toBe(42);
      expect(repository.updateEvent).toHaveBeenCalledWith({
        id: 42,
        data: {
          forecastSources: [
            ForecastSource.worldpop,
            ForecastSource.glofasRiverDischarge,
          ],
          alertClass: AlertClass.high,
          startAt: new Date('2026-04-08T00:00:00Z'),
          reachesTriggerAt: classification.reachesTriggerAlertClassAt,
          endAt: classification.endAt,
          lastUpdatedAt: expect.any(Date),
        },
      });
    });

    it('should set event startAt to first ongoing historical alert startAt when history is ongoing', async () => {
      const classification = buildClassificationResult({
        startAt: new Date('2026-04-08T00:00:00Z'),
      });
      classificationService.classifyAlert
        .mockResolvedValueOnce(classification)
        .mockResolvedValueOnce(
          buildClassificationResult({
            startAt: new Date('2026-04-03T00:00:00Z'),
          }),
        )
        .mockResolvedValueOnce(
          buildClassificationResult({
            startAt: new Date('2026-03-27T00:00:00Z'),
          }),
        );

      const existingEvent = {
        id: 42,
        created: new Date(),
        updated: new Date(),
        countryCodeIso3: 'ETH',
        eventName: 'station-A',
        hazardType: HazardType.floods,
        forecastSources: [ForecastSource.glofasRiverDischarge],
        alertClass: AlertClass.medium,
        centroid: { latitude: 0.35, longitude: 32.6 },
        startAt: new Date('2026-04-01T00:00:00Z'),
        reachesTriggerAt: null,
        endAt: new Date('2026-04-04T00:00:00Z'),
        firstIssuedAt: new Date('2026-03-28T00:00:00Z'),
        lastUpdatedAt: new Date('2026-04-01T00:00:00Z'),
        closedAt: null,
      };
      repository.getOpenEventByName.mockResolvedValue(existingEvent);
      repository.getAlertHistoryForEvent.mockResolvedValue([
        {
          countryCodeIso3: 'ETH',
          eventName: 'station-A',
          issuedAt: new Date('2026-03-30T00:00:00Z'),
          hazardType: HazardType.floods,
          severityData: [],
        },
        {
          countryCodeIso3: 'ETH',
          eventName: 'station-A',
          issuedAt: new Date('2026-04-01T00:00:00Z'),
          hazardType: HazardType.floods,
          severityData: [],
        },
      ]);

      await service.matchAndStore({
        alert: buildAlert(),
        forecast: buildForecastMetadata({
          issuedAt: new Date('2026-04-02T00:00:00Z'),
        }),
      });

      expect(repository.updateEvent).toHaveBeenCalledWith({
        id: 42,
        data: expect.objectContaining({
          startAt: new Date('2026-03-27T00:00:00Z'),
        }),
      });
    });

    it('should not set reachesTriggerAt on a new event when the alert does not trigger', async () => {
      // Arrange
      classificationService.classifyAlert.mockResolvedValue(
        buildClassificationResult({ trigger: false }),
      );
      repository.getOpenEventByName.mockResolvedValue(null);
      repository.createEvent.mockResolvedValue({ id: 99 } as Event);

      // Act
      await service.matchAndStore({
        alert: buildAlert(),
        forecast: buildForecastMetadata(),
      });

      // Assert
      expect(repository.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ reachesTriggerAt: null }),
      );
    });

    // The forecast is issued 2026-03-30
    it.each([
      {
        situation:
          'the event has no trigger and the latest alert does not trigger',
        existingReachesTriggerAt: null,
        latestAlert: {
          trigger: false,
          reachesTriggerAlertClassAt: '2026-04-05T00:00:00Z',
        },
        expected: null,
      },
      {
        situation: 'the event has no trigger and the latest alert triggers',
        existingReachesTriggerAt: null,
        latestAlert: {
          trigger: true,
          reachesTriggerAlertClassAt: '2026-04-06T00:00:00Z',
        },
        expected: '2026-04-06T00:00:00Z',
      },
      {
        situation:
          'the trigger is not reached yet and the latest alert moves it later',
        existingReachesTriggerAt: '2026-04-02T00:00:00Z',
        latestAlert: {
          trigger: false,
          reachesTriggerAlertClassAt: '2026-04-03T00:00:00Z',
        },
        expected: '2026-04-03T00:00:00Z',
      },
      {
        situation:
          'the trigger is not reached yet and the latest alert moves it earlier, closer than the trigger lead time',
        existingReachesTriggerAt: '2026-04-02T00:00:00Z',
        latestAlert: {
          trigger: false,
          reachesTriggerAlertClassAt: '2026-04-01T00:00:00Z',
        },
        expected: '2026-04-01T00:00:00Z',
      },
      {
        situation:
          'the trigger is not reached yet and the latest alert drops below the trigger alert class',
        existingReachesTriggerAt: '2026-04-02T00:00:00Z',
        latestAlert: { trigger: false, reachesTriggerAlertClassAt: null },
        expected: '2026-04-02T00:00:00Z',
      },
      {
        situation: 'the trigger is reached exactly when the forecast is issued',
        existingReachesTriggerAt: '2026-03-30T00:00:00Z',
        latestAlert: {
          trigger: false,
          reachesTriggerAlertClassAt: '2026-03-31T00:00:00Z',
        },
        expected: '2026-03-30T00:00:00Z',
      },
      {
        situation: 'the trigger is reached before the forecast is issued',
        existingReachesTriggerAt: '2026-03-29T00:00:00Z',
        latestAlert: {
          trigger: false,
          reachesTriggerAlertClassAt: '2026-03-30T00:00:00Z',
        },
        expected: '2026-03-29T00:00:00Z',
      },
    ])(
      'should set reachesTriggerAt to $expected when $situation',
      async ({ existingReachesTriggerAt, latestAlert, expected }) => {
        // Arrange
        classificationService.classifyAlert.mockResolvedValue(
          buildClassificationResult({
            trigger: latestAlert.trigger,
            reachesTriggerAlertClassAt:
              latestAlert.reachesTriggerAlertClassAt === null
                ? null
                : new Date(latestAlert.reachesTriggerAlertClassAt),
          }),
        );
        repository.getOpenEventByName.mockResolvedValue({
          id: 42,
          created: new Date(),
          updated: new Date(),
          countryCodeIso3: 'ETH',
          eventName: 'station-A',
          hazardType: HazardType.floods,
          forecastSources: [ForecastSource.glofasRiverDischarge],
          alertClass: AlertClass.high,
          centroid: { latitude: 0.35, longitude: 32.6 },
          startAt: new Date('2026-04-01T00:00:00Z'),
          reachesTriggerAt:
            existingReachesTriggerAt === null
              ? null
              : new Date(existingReachesTriggerAt),
          endAt: new Date('2026-04-02T00:00:00Z'),
          firstIssuedAt: new Date('2026-03-25T00:00:00Z'),
          lastUpdatedAt: new Date('2026-03-29T00:00:00Z'),
          closedAt: null,
        });
        repository.getAlertHistoryForEvent.mockResolvedValue([]);

        // Act
        await service.matchAndStore({
          alert: buildAlert(),
          forecast: buildForecastMetadata(),
        });

        // Assert
        expect(repository.updateEvent).toHaveBeenCalledWith({
          id: 42,
          data: expect.objectContaining({
            reachesTriggerAt: expected === null ? null : new Date(expected),
          }),
        });
      },
    );
  });
});
