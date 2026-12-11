import { Injectable } from '@nestjs/common';
import { Event } from '@prisma/client';
import { max } from 'date-fns';

import { AlertCreateDto } from '@api-service/src/alerts/dto/alert-create.dto';
import { AlertClassificationService } from '@api-service/src/events/alert-classification.service';
import { getForecastStaleAt } from '@api-service/src/events/const/forecast-staleness.const';
import {
  EventAlertHistoryRecord,
  EventsRepository,
} from '@api-service/src/events/events.repository';
import { ClassificationResult } from '@api-service/src/events/interfaces/classification-result';
import { ForecastSource, HazardType } from '@api-service/src/shared-enums';

export interface ForecastMetadata {
  readonly countryCodeIso3: string;
  readonly hazardType: HazardType;
  readonly forecastSources: ForecastSource[];
  readonly issuedAt: Date;
}

@Injectable()
export class AlertToEventService {
  public constructor(
    private readonly eventsRepository: EventsRepository,
    private readonly alertClassificationService: AlertClassificationService,
  ) {}

  public async matchAndStore({
    alert,
    forecast,
  }: {
    alert: AlertCreateDto;
    forecast: ForecastMetadata;
  }): Promise<number | null> {
    const classification = await this.alertClassificationService.classifyAlert({
      countryCodeIso3: forecast.countryCodeIso3,
      hazardType: forecast.hazardType,
      issuedAt: forecast.issuedAt,
      severity: alert.severity,
      exposureAdminAreas: alert.exposure.adminAreas,
    });

    if (classification.alertClass === null) {
      // If below any threshold, then close open event (if any) and do not create new event
      // This can happen if the minimum threshold the pipeline employs is more conservative than the actual alert thresholds.
      await this.eventsRepository.closeOpenEventsByName({
        eventName: alert.eventName,
        issuedAt: forecast.issuedAt,
      });
      return null;
    }

    const existingOpenEvent = await this.eventsRepository.getOpenEventByName(
      alert.eventName,
    );

    if (existingOpenEvent) {
      await this.updateExistingEvent({
        existingEvent: existingOpenEvent,
        latestAlert: classification,
        forecast,
      });
      return existingOpenEvent.id;
    } else {
      const event = await this.createNewEvent({
        alert,
        forecast,
        classification,
      });
      return event.id;
    }
  }

  private async createNewEvent({
    alert,
    forecast,
    classification,
  }: {
    alert: AlertCreateDto;
    forecast: ForecastMetadata;
    classification: ClassificationResult;
  }): Promise<Event> {
    return this.eventsRepository.createEvent({
      countryCodeIso3: forecast.countryCodeIso3,
      eventName: alert.eventName,
      hazardType: forecast.hazardType,
      forecastSources: forecast.forecastSources,
      alertClass: classification.alertClass!,
      trigger: classification.trigger,
      centroid: {
        latitude: alert.centroid.latitude,
        longitude: alert.centroid.longitude,
      },
      startAt: classification.startAt,
      reachesPeakAlertClassAt: classification.reachesPeakAlertClassAt,
      endAt: this.resolveEndAt({ classification, forecast }),
      firstIssuedAt: forecast.issuedAt,
      lastUpdatedAt: forecast.issuedAt,
    });
  }

  private async updateExistingEvent({
    existingEvent,
    latestAlert,
    forecast,
  }: {
    existingEvent: Pick<Event, 'id' | 'firstIssuedAt' | 'trigger'>;
    latestAlert: ClassificationResult;
    forecast: ForecastMetadata;
  }): Promise<void> {
    const startAt = await this.resolveStartAtFromAlertHistory({
      existingEvent,
      latestAlert,
      latestIssuedAt: forecast.issuedAt,
    });

    await this.eventsRepository.updateEvent({
      id: existingEvent.id,
      data: {
        forecastSources: forecast.forecastSources,
        alertClass: latestAlert.alertClass!,
        // Once given, the trigger stays until the event closes, as only the forecast at the exact trigger lead time gives a trigger
        trigger: existingEvent.trigger || latestAlert.trigger,
        startAt,
        reachesPeakAlertClassAt: latestAlert.reachesPeakAlertClassAt,
        endAt: this.resolveEndAt({ classification: latestAlert, forecast }),
        lastUpdatedAt: forecast.issuedAt,
      },
    });
  }

  // An event stays visible at least until its forecast is stale, as a newer forecast may still extend it.
  // E.g. a floods forecast issued 24 Mar 12:00, above threshold on 24 Mar only, gives endAt 25 Mar 14:24 instead of 24 Mar 23:59.
  private resolveEndAt({
    classification,
    forecast,
  }: {
    classification: ClassificationResult;
    forecast: ForecastMetadata;
  }): Date {
    const forecastEndAt = classification.endAt;
    const forecastStaleAt = getForecastStaleAt({
      hazardType: forecast.hazardType,
      issuedAt: forecast.issuedAt,
    });
    return max([forecastEndAt, forecastStaleAt]);
  }

  private async resolveStartAtFromAlertHistory({
    existingEvent,
    latestAlert,
    latestIssuedAt,
  }: {
    existingEvent: { id: number; firstIssuedAt: Date };
    latestAlert: ClassificationResult;
    latestIssuedAt: Date;
  }): Promise<Date> {
    const historicalAlertsForEvent =
      await this.eventsRepository.getAlertHistoryForEvent({
        eventId: existingEvent.id,
        firstIssuedAt: existingEvent.firstIssuedAt,
        latestIssuedAt,
      });

    const historicalIssuedAndStart = await Promise.all(
      historicalAlertsForEvent.map(async (historicalAlert) => ({
        issuedAt: historicalAlert.issuedAt,
        startAt: (await this.classifyHistoricalAlert(historicalAlert)).startAt, // NOTE: this basically reclassifies all alerts again, just to get the startAt, but is "cleaner" than writing new code to just get startAt
      })),
    );

    const firstOngoingHistoricalAlert = historicalIssuedAndStart.find(
      (historicalAlert) => historicalAlert.issuedAt > historicalAlert.startAt,
    );

    if (firstOngoingHistoricalAlert) {
      return firstOngoingHistoricalAlert.startAt;
    }

    return latestAlert.startAt;
  }

  private async classifyHistoricalAlert(
    historicalAlert: EventAlertHistoryRecord,
  ): Promise<ClassificationResult> {
    return this.alertClassificationService.classifyAlert({
      countryCodeIso3: historicalAlert.countryCodeIso3,
      hazardType: historicalAlert.hazardType,
      issuedAt: historicalAlert.issuedAt,
      severity: historicalAlert.severityData.map((severity) => ({
        timeInterval: {
          start: new Date(severity.timeInterval.start),
          end: new Date(severity.timeInterval.end),
        },
        ensembleMemberType: severity.ensembleMemberType,
        severityKey: severity.severityKey,
        severityValue: severity.severityValue,
      })),
      // Only startAt is used from historical alerts, which does not depend on exposure
      exposureAdminAreas: [],
    });
  }

  public async closeEventsMissingFromForecast({
    hazardType,
    countryCodeIso3,
    excludeEventNames,
    issuedAt,
  }: {
    hazardType: HazardType;
    countryCodeIso3: string;
    excludeEventNames: string[];
    issuedAt: Date;
  }): Promise<void> {
    await this.eventsRepository.closeOpenEventsMissingFromForecast({
      hazardType,
      countryCodeIso3,
      excludeEventNames,
      issuedAt,
    });
  }
}
