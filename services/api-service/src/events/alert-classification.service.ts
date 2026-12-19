import { Injectable, NotFoundException } from '@nestjs/common';
import { isAfter, subHours } from 'date-fns';

import { AlertConfigsService } from '@api-service/src/alert-configs/alert-configs.service';
import { AlertConfigResponseDto } from '@api-service/src/alert-configs/dto/alert-config-response.dto';
import { ClassLevelDto } from '@api-service/src/alert-configs/dto/class-level.dto';
import { SeverityDto } from '@api-service/src/alerts/dto/severity.dto';
import { getForecastIntervalHours } from '@api-service/src/events/const/forecast-staleness.const';
import { ClassificationResult } from '@api-service/src/events/interfaces/classification-result';
import {
  AlertClass,
  AlertClassificationLevel,
  EnsembleMemberType,
  HazardType,
} from '@api-service/src/shared-enums';

const ALERT_CLASS_ORDER: Record<AlertClass, number> = {
  [AlertClass.low]: 1,
  [AlertClass.medium]: 2,
  [AlertClass.high]: 3,
};

const ALERT_CLASS_BY_SEVERITY_LEVEL: Record<
  AlertClassificationLevel,
  AlertClass
> = {
  // A single severity level does not differentiate between alert classes, so it gives 'high' for now
  [AlertClassificationLevel.singleThreshold]: AlertClass.high,
  [AlertClassificationLevel.low]: AlertClass.low,
  [AlertClassificationLevel.medium]: AlertClass.medium,
  [AlertClassificationLevel.high]: AlertClass.high,
};

interface TimeIntervalGroup {
  readonly start: string;
  readonly end: string;
  readonly medianValue: number;
  readonly ensembleRunValues: number[];
}

export interface AlertClassificationInput {
  readonly countryCodeIso3: string;
  readonly hazardType: HazardType;
  readonly issuedAt: Date;
  readonly severity: SeverityDto[];
}

@Injectable()
export class AlertClassificationService {
  public constructor(
    private readonly alertConfigsService: AlertConfigsService,
  ) {}

  public async classifyAlert(
    classificationInput: AlertClassificationInput,
  ): Promise<ClassificationResult> {
    const config = await this.alertConfigsService.getAlertConfigs({
      countryCodeIso3: classificationInput.countryCodeIso3,
      hazardType: classificationInput.hazardType,
    });
    if (!config[0]) {
      throw new NotFoundException(
        `No classification config found for hazard type '${classificationInput.hazardType}'`,
      );
    }

    return this.classify({
      severityData: classificationInput.severity,
      issuedAt: classificationInput.issuedAt,
      config: config[0],
    });
  }

  private classify({
    severityData,
    issuedAt,
    config,
  }: {
    severityData: SeverityDto[];
    issuedAt: Date;
    config: AlertConfigResponseDto;
  }): ClassificationResult {
    const timeIntervalGroups = this.groupByTimeInterval(severityData);
    const alertClassPerTimeInterval = new Map<string, AlertClass | null>();
    const sortedSeverityLevels = this.sortByThresholdDescending(
      config.severityClassLevels,
    );

    let earliestStart: Date | undefined;
    let latestEnd: Date | undefined;

    for (const group of timeIntervalGroups) {
      const alertClassForTimeInterval = this.computeAlertClassForTimeInterval({
        group,
        sortedSeverityLevels,
      });
      alertClassPerTimeInterval.set(group.start, alertClassForTimeInterval);

      // Only time-intervals above some threshold contribute to event bounds so that startAt/endAt reflect the country-specific low threshold, not the pipeline's generic minimum severity.
      if (alertClassForTimeInterval === null) {
        continue;
      }

      const start = new Date(group.start);
      const end = new Date(group.end);
      if (!earliestStart || start < earliestStart) {
        earliestStart = start;
      }
      if (!latestEnd || end > latestEnd) {
        latestEnd = end;
      }
    }

    const alertClass = this.getHighestAlertClass(
      alertClassPerTimeInterval.values(),
    );

    const reachesPeakAlertClassAt = this.computeReachesPeakAlertClassAt({
      alertClassPerTimeInterval,
      overallAlertClass: alertClass,
      fallback: earliestStart!,
    });

    const trigger = this.computeTrigger({
      timeIntervalGroups,
      alertClassPerTimeInterval,
      sortedSeverityLevels,
      issuedAt,
      config,
    });

    // startAt/endAt are only consumed later when alertClass !== null, which guarantees at least one above-threshold time-interval and thus defined start/end.
    return {
      alertClassPerTimeInterval,
      alertClass,
      startAt: earliestStart!,
      endAt: latestEnd!,
      reachesPeakAlertClassAt,
      trigger,
    };
  }

  private groupByTimeInterval(
    severityData: SeverityDto[],
  ): TimeIntervalGroup[] {
    const groups = new Map<
      string,
      { ensembleRunValues: number[]; medianValue?: number }
    >();

    for (const entry of severityData) {
      const key = `${entry.timeInterval.start.toISOString()}|${entry.timeInterval.end.toISOString()}`;
      const group = groups.get(key) ?? { ensembleRunValues: [] };

      if (entry.ensembleMemberType === EnsembleMemberType.median) {
        group.medianValue = entry.severityValue;
      } else {
        group.ensembleRunValues.push(entry.severityValue);
      }

      groups.set(key, group);
    }

    return [...groups.entries()].map(
      ([key, { medianValue, ensembleRunValues: ensembleRunValues }]) => {
        const [start, end] = key.split('|');
        return {
          start,
          end,
          medianValue: medianValue!,
          ensembleRunValues,
        };
      },
    );
  }

  // The alert class is based on severity only: the highest severity level the median reaches.
  // This is the same as requiring at least half of the runs to reach the level. Probability only plays a role in the trigger.
  private computeAlertClassForTimeInterval({
    group,
    sortedSeverityLevels,
  }: {
    group: TimeIntervalGroup;
    sortedSeverityLevels: ClassLevelDto[];
  }): AlertClass | null {
    const highestSeverityLevelReached = sortedSeverityLevels.find(
      (level) => group.medianValue >= level.threshold,
    );
    if (!highestSeverityLevelReached) {
      return null;
    }
    return ALERT_CLASS_BY_SEVERITY_LEVEL[highestSeverityLevelReached.label];
  }

  private computeProbability({
    runValues,
    severityThreshold,
  }: {
    runValues: number[];
    severityThreshold: number;
  }): number {
    if (runValues.length === 0) {
      return 0;
    }
    const exceedCount = runValues.filter((v) => v >= severityThreshold).length;
    return exceedCount / runValues.length;
  }

  // Only used by EventFloodsDetailsService, but lives here so the probability it exposes
  // cannot drift from classification semantics: % of runs exceeding the threshold of the
  // severity level the median reaches, which is also the level that sets the alert class.
  public computeExceedanceProbability({
    medianValue,
    runValues,
    severityLevels,
  }: {
    medianValue: number;
    runValues: number[];
    severityLevels: ClassLevelDto[];
  }): number | null {
    if (runValues.length === 0) {
      return null;
    }
    const resolvedLevel = this.sortByThresholdDescending(severityLevels).find(
      (level) => medianValue >= level.threshold,
    );
    if (!resolvedLevel) {
      return null;
    }
    return this.computeProbability({
      runValues,
      severityThreshold: resolvedLevel.threshold,
    });
  }

  private getHighestAlertClass(
    alertClasses: Iterable<AlertClass | null>,
  ): AlertClass | null {
    let highestAlertClass: AlertClass | null = null;
    let highestAlertClassOrder = -1;

    for (const alertClass of alertClasses) {
      if (alertClass === null) continue;

      const alertClassOrder = ALERT_CLASS_ORDER[alertClass];

      if (alertClassOrder > highestAlertClassOrder) {
        highestAlertClass = alertClass;
        highestAlertClassOrder = alertClassOrder;
      }
    }

    return highestAlertClass;
  }

  private computeReachesPeakAlertClassAt({
    alertClassPerTimeInterval,
    overallAlertClass,
    fallback,
  }: {
    alertClassPerTimeInterval: Map<string, AlertClass | null>;
    overallAlertClass: AlertClass | null;
    fallback: Date;
  }): Date {
    if (overallAlertClass === null) {
      return fallback;
    }

    let earliest: Date | undefined;
    for (const [timeIntervalStart, alertClass] of alertClassPerTimeInterval) {
      if (alertClass === overallAlertClass) {
        const date = new Date(timeIntervalStart);
        if (!earliest || date < earliest) {
          earliest = date;
        }
      }
    }
    return earliest ?? fallback;
  }

  private computeTrigger({
    timeIntervalGroups,
    alertClassPerTimeInterval,
    sortedSeverityLevels,
    issuedAt,
    config,
  }: {
    timeIntervalGroups: TimeIntervalGroup[];
    alertClassPerTimeInterval: Map<string, AlertClass | null>;
    sortedSeverityLevels: ClassLevelDto[];
    issuedAt: Date;
    config: AlertConfigResponseDto;
  }): boolean {
    if (!config.triggerAlertClass) {
      return false;
    }

    const reachesTriggerAt = this.computeReachesTriggerAt({
      timeIntervalGroups,
      alertClassPerTimeInterval,
      sortedSeverityLevels,
      triggerAlertClass: config.triggerAlertClass,
      triggerProbabilityThreshold: config.triggerProbabilityThreshold ?? null,
    });
    if (!reachesTriggerAt) {
      return false;
    }

    if (config.triggerLeadTimeDuration) {
      return this.isWithinTriggerLeadTimeWindow({
        reachesTriggerAt,
        issuedAt,
        triggerLeadTimeDuration: config.triggerLeadTimeDuration,
        hazardType: config.hazardType,
      });
    }

    return true;
  }

  // The earliest time interval that reaches the trigger alert class and, if the trigger has a probability
  // condition (e.g. from the EAP), in which enough runs reach the lowest severity level of that alert class.
  private computeReachesTriggerAt({
    timeIntervalGroups,
    alertClassPerTimeInterval,
    sortedSeverityLevels,
    triggerAlertClass,
    triggerProbabilityThreshold,
  }: {
    timeIntervalGroups: TimeIntervalGroup[];
    alertClassPerTimeInterval: Map<string, AlertClass | null>;
    sortedSeverityLevels: ClassLevelDto[];
    triggerAlertClass: AlertClass;
    triggerProbabilityThreshold: number | null;
  }): Date | null {
    const triggerOrder = ALERT_CLASS_ORDER[triggerAlertClass];
    const triggerSeverityLevel = sortedSeverityLevels.findLast(
      (level) =>
        ALERT_CLASS_ORDER[ALERT_CLASS_BY_SEVERITY_LEVEL[level.label]] >=
        triggerOrder,
    );
    if (!triggerSeverityLevel) {
      return null;
    }

    let earliest: Date | null = null;
    for (const group of timeIntervalGroups) {
      const alertClass = alertClassPerTimeInterval.get(group.start) ?? null;
      if (alertClass === null || ALERT_CLASS_ORDER[alertClass] < triggerOrder) {
        continue;
      }

      if (triggerProbabilityThreshold !== null) {
        const probability = this.computeProbability({
          runValues: group.ensembleRunValues,
          severityThreshold: triggerSeverityLevel.threshold,
        });
        if (probability < triggerProbabilityThreshold) {
          continue;
        }
      }

      const start = new Date(group.start);
      if (!earliest || start < earliest) {
        earliest = start;
      }
    }
    return earliest;
  }

  // Only the forecast at the exact trigger lead time gives a trigger, so that the lead time the user sees matches the EAP.
  // The window spans one forecast interval before the trigger lead time (e.g. more than 6 and at most 7 days ahead for daily floods with P7D;
  // more than 66 and at most 72 hours ahead for 6-hourly tropical cyclones with P3D), so a steadily approaching trigger falls in it in exactly one forecast.
  // Triggers first forecast closer than the window never trigger.
  private isWithinTriggerLeadTimeWindow({
    reachesTriggerAt,
    issuedAt,
    triggerLeadTimeDuration,
    hazardType,
  }: {
    reachesTriggerAt: Date;
    issuedAt: Date;
    triggerLeadTimeDuration: string;
    hazardType: HazardType;
  }): boolean {
    const windowEnd = this.addIsoDuration({
      base: issuedAt,
      duration: triggerLeadTimeDuration,
    });
    const windowStart = subHours(
      windowEnd,
      getForecastIntervalHours(hazardType),
    );
    return (
      isAfter(reachesTriggerAt, windowStart) &&
      !isAfter(reachesTriggerAt, windowEnd)
    );
  }

  private addIsoDuration({
    base,
    duration,
  }: {
    base: Date;
    duration: string;
  }): Date {
    const match = duration.match(
      /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/,
    );
    if (!match) {
      return base;
    }

    const result = new Date(base);
    const years = parseInt(match[1] ?? '0', 10);
    const months = parseInt(match[2] ?? '0', 10);
    const days = parseInt(match[3] ?? '0', 10);
    const hours = parseInt(match[4] ?? '0', 10);
    const minutes = parseInt(match[5] ?? '0', 10);
    const seconds = parseInt(match[6] ?? '0', 10);

    result.setFullYear(result.getFullYear() + years);
    result.setMonth(result.getMonth() + months);
    result.setDate(result.getDate() + days);
    result.setHours(result.getHours() + hours);
    result.setMinutes(result.getMinutes() + minutes);
    result.setSeconds(result.getSeconds() + seconds);

    return result;
  }

  private sortByThresholdDescending(
    levels: readonly ClassLevelDto[],
  ): ClassLevelDto[] {
    return [...levels].sort((a, b) => b.threshold - a.threshold);
  }
}
