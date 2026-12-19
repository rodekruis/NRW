-- The alert class is now based on severity only (the severity level the median reaches); probability is a trigger condition only (AB#41119).
-- Prisma does not rerun an applied migration: once deployed, change alert configs with a new migration.

ALTER TABLE "api-service"."alert-config" ADD COLUMN "triggerProbabilityThreshold" DOUBLE PRECISION;

-- The highest probability class threshold is the one that applies to the trigger alert class ('high').
-- A threshold of 0 (drought, tropical cyclone, compound floods) means no probability condition.
UPDATE "api-service"."alert-config"
SET "triggerProbabilityThreshold" = NULLIF((
  SELECT MAX((level->>'threshold')::DOUBLE PRECISION)
  FROM jsonb_array_elements("probabilityClassLevels") AS level
), 0), "updated" = CURRENT_TIMESTAMP
WHERE "triggerAlertClass" IS NOT NULL;

-- ZMB replaces its probability classes (60, 70, 80% of runs at RP10) with severity classes; the trigger keeps 80% at RP10.
UPDATE "api-service"."alert-config"
SET "severityClassLevels" = '[{"label": "low", "threshold": 2}, {"label": "medium", "threshold": 5}, {"label": "high", "threshold": 10}]'::jsonb, "updated" = CURRENT_TIMESTAMP
WHERE "countryCodeIso3" = 'ZMB' AND "hazardType" = 'floods';

ALTER TABLE "api-service"."alert-config" DROP COLUMN "probabilityClassLevels";
