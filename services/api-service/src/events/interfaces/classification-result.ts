import { AlertClass } from '@api-service/src/shared-enums';

export interface ClassificationResult {
  readonly alertClassPerTimeInterval: ReadonlyMap<string, AlertClass | null>;
  readonly alertClass: AlertClass | null;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly reachesTriggerAlertClassAt: Date | null;
  readonly trigger: boolean;
}
