import {
  buildBasicGlofasStationGeoFeature,
  MockFloodAlert,
} from '@api-service/src/seed/seed-data/mock-events/floods/mock-flood-alert-builders.helper';
import {
  ETH_ADAITU_FLOOD_DEPTH_BASE64,
  ETH_ADDIS_ZEMEN_FLOOD_DEPTH_BASE64,
  ETH_GAMBELLA_FLOOD_DEPTH_BASE64,
  ETH_TENDAHO_FLOOD_DEPTH_BASE64,
} from '@api-service/src/seed/seed-data/mock-events/floods/mock-flood-rasters.const';
import { LayerName } from '@api-service/src/shared-enums';

export function buildEthiopiaFloodAlerts(issuedAt: Date): MockFloodAlert[] {
  return [
    {
      eventName: 'Adaitu',
      centroid: { latitude: 10.7846, longitude: 40.7136 },
      stationThresholds: {
        1.5: 1065.3,
        2: 1148.63,
        5: 1353.69,
        10: 1489.46,
        20: 1619.7,
        50: 1788.27,
        100: 1914.59,
        200: 2040.45,
        500: 2206.5,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET020105',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 574,
          },
          {
            placeCode: 'ET020106',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 129,
          },
          {
            placeCode: 'ET020112',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 87,
          },
          {
            placeCode: 'ET020303',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 3958,
          },
          {
            placeCode: 'ET020305',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 654,
          },
          {
            placeCode: 'ET020308',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 0,
          },
          {
            placeCode: 'ET020602',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 27,
          },
          {
            placeCode: 'ET020603',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 165,
          },
          {
            placeCode: 'ET020604',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 13,
          },
          {
            placeCode: 'ET0201',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 790,
          },
          {
            placeCode: 'ET0203',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 4612,
          },
          {
            placeCode: 'ET0206',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 205,
          },
          {
            placeCode: 'ET02',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 5607,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 5607,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1053',
            // Ongoing: above its return period from day 0
            medianDischarge: 1251.16,
            // Narrower than default, to stay above ETH's minimum exceedance probability on all alert days
            rangeScale: 0.4,
          }),
        ],
        rasters: [
          {
            layer: LayerName.floodDepth,
            valueGreyscale: ETH_ADAITU_FLOOD_DEPTH_BASE64,
            extent: {
              xmin: 39.926251377414005,
              ymin: 9.657900000009406,
              xmax: 41.241251381045615,
              ymax: 11.769566666674152,
            },
          },
        ],
      },
    },
    {
      eventName: 'Tendaho',
      centroid: { latitude: 11.7504, longitude: 40.6902 },
      stationThresholds: {
        1.5: 1060.57,
        2: 1143.1,
        5: 1346.22,
        10: 1480.71,
        20: 1609.7,
        50: 1776.68,
        100: 1901.8,
        200: 2026.47,
        500: 2190.95,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET020101',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 36779,
          },
          {
            placeCode: 'ET020103',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 25977,
          },
          {
            placeCode: 'ET020402',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 10,
          },
          {
            placeCode: 'ET030308',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 30,
          },
          {
            placeCode: 'ET030422',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 12,
          },
          {
            placeCode: 'ET0201',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 62756,
          },
          {
            placeCode: 'ET0204',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 10,
          },
          {
            placeCode: 'ET0303',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 30,
          },
          {
            placeCode: 'ET0304',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 12,
          },
          {
            placeCode: 'ET02',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 62766,
          },
          {
            placeCode: 'ET03',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 42,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 62808,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1045',
            // Scenario 'rising': crosses several return periods (1.5, 2, 5) before peaking, then recedes
            waterDischarge: [
              { day: 0, median: 955 },
              { day: 1, median: 1102 },
              { day: 2, median: 1245 },
              { day: 3, median: 1245 },
              { day: 4, median: 1413 },
              { day: 5, median: 1413 },
              { day: 6, median: 1413 },
              { day: 7, median: 1245 },
            ],
            // Narrower than default, to stay above ETH's minimum exceedance probability on all alert days
            rangeScale: 0.35,
          }),
        ],
        rasters: [
          {
            layer: LayerName.floodDepth,
            valueGreyscale: ETH_TENDAHO_FLOOD_DEPTH_BASE64,
            extent: {
              xmin: 39.53625137633695,
              ymin: 11.179566666674688,
              xmax: 41.61875138208815,
              ymax: 12.232066666673731,
            },
          },
        ],
      },
    },
    {
      eventName: 'Nr. ADDIS ZEMEN',
      centroid: { latitude: 11.963, longitude: 37.8419 },
      stationThresholds: {
        1.5: 194.65,
        2: 206.3,
        5: 234.98,
        10: 253.96,
        20: 272.17,
        50: 295.74,
        100: 313.4,
        200: 331,
        500: 354.22,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET030202',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 9273,
          },
          {
            placeCode: 'ET030203',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 11536,
          },
          {
            placeCode: 'ET030204',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 51,
          },
          {
            placeCode: 'ET0302',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 20860,
          },
          {
            placeCode: 'ET03',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 20860,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 20860,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G4965',
            // Raised from the sweep value (263.06) towards the top of the narrow 10-year band (253.96-272.17),
            // so that with a narrower range day 7 stays above ETH's minimum exceedance probability
            medianDischarge: 270,
            // Starts at exactly the ETH trigger lead time (P7D), so that it triggers
            onset: { startDay: 7, dischargeBeforeStart: 175.19 },
            rangeScale: 0.2,
          }),
        ],
        rasters: [
          {
            layer: LayerName.floodDepth,
            valueGreyscale: ETH_ADDIS_ZEMEN_FLOOD_DEPTH_BASE64,
            extent: {
              xmin: 37.48541803733987,
              ymin: 11.680400000007566,
              xmax: 38.21458470602026,
              ymax: 12.36790000000694,
            },
          },
        ],
      },
    },
    {
      eventName: 'Gambella',
      centroid: { latitude: 8.345, longitude: 34.0627 },
      stationThresholds: {
        1.5: 1641.08,
        2: 1768.61,
        5: 2082.44,
        10: 2290.23,
        20: 2489.55,
        50: 2747.54,
        100: 2940.87,
        200: 3133.49,
        500: 3387.62,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET120102',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 3386,
          },
          {
            placeCode: 'ET120103',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 35401,
          },
          {
            placeCode: 'ET120206',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 5786,
          },
          {
            placeCode: 'ET120407',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 4368,
          },
          {
            placeCode: 'ET1201',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 38787,
          },
          {
            placeCode: 'ET1202',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 5786,
          },
          {
            placeCode: 'ET1204',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 4368,
          },
          {
            placeCode: 'ET12',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 48941,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 48941,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1603',
            // Raised from the sweep value (2389.89) towards the top of the narrow 10-year band (2290.23-2489.55),
            // so that with a narrower range all days stay above ETH's minimum exceedance probability
            medianDischarge: 2470,
            // Reaches 'high' 6 days ahead, just closer than the ETH trigger lead time (P7D), so that it does not trigger
            onset: { startDay: 6, dischargeBeforeStart: 1476.97 },
            rangeScale: 0.3,
          }),
        ],
        rasters: [
          {
            layer: LayerName.floodDepth,
            valueGreyscale: ETH_GAMBELLA_FLOOD_DEPTH_BASE64,
            extent: {
              xmin: 33.46125135955974,
              ymin: 8.027900000010888,
              xmax: 34.60875136272877,
              ymax: 8.709566666676935,
            },
          },
        ],
      },
    },
  ];
}
