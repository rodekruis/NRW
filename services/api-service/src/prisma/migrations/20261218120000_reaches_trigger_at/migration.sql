-- Replace the trigger flag and the peak alert class date with the date the trigger alert class is reached, set only for events with a trigger.
-- All alert configs use 'high' as the trigger alert class, which is the highest alert class, so the peak alert class date of a triggered event is the date it reaches the trigger alert class.

ALTER TABLE "api-service"."event" ADD COLUMN "reachesTriggerAt" TIMESTAMP(3);

UPDATE "api-service"."event" SET "reachesTriggerAt" = "reachesPeakAlertClassAt" WHERE "trigger" = true;

ALTER TABLE "api-service"."event" DROP COLUMN "trigger",
DROP COLUMN "reachesPeakAlertClassAt";
