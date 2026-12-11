-- Exposed households as an extra trigger condition (AB#45886). Not yet set for any alert config.
ALTER TABLE "api-service"."alert-config" ADD COLUMN "triggerExposedHouseholds" JSONB;
