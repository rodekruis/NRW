-- Remove South Sudan (SSD), which is no longer a supported country.
-- Alerts and events only store the country code, so they are deleted explicitly; alert child rows cascade.
-- On a database without SSD, nothing changes.

DELETE FROM "api-service"."alert" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."event" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."static-raster-data" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."geo-feature" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."alert-config" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."admin-area" WHERE "countryCodeIso3" = 'SSD';
DELETE FROM "api-service"."country" WHERE "countryCodeIso3" = 'SSD';
