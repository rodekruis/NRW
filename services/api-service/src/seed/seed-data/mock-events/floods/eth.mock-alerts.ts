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
        1.5: 152.77,
        2: 230.3,
        5: 421.12,
        10: 547.45,
        20: 668.64,
        50: 825.5,
        100: 943.04,
        200: 1060.16,
        500: 1214.67,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET020105',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 525,
          },
          {
            placeCode: 'ET020106',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 68,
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
            value: 3722,
          },
          {
            placeCode: 'ET020305',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 619,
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
            value: 161,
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
            value: 680,
          },
          {
            placeCode: 'ET0203',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 4341,
          },
          {
            placeCode: 'ET0206',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 201,
          },
          {
            placeCode: 'ET02',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 5222,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 5222,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1053',
            // Ongoing: above its return period from day 0
            medianDischarge: 325.71,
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
        1.5: 212.27,
        2: 302.8,
        5: 525.57,
        10: 673.07,
        20: 814.56,
        50: 997.69,
        100: 1134.93,
        200: 1271.66,
        500: 1452.06,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET020101',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 36731,
          },
          {
            placeCode: 'ET020103',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 25095,
          },
          {
            placeCode: 'ET020402',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 9,
          },
          {
            placeCode: 'ET030308',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 3,
          },
          {
            placeCode: 'ET030422',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 10,
          },
          {
            placeCode: 'ET0201',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 61826,
          },
          {
            placeCode: 'ET0204',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 9,
          },
          {
            placeCode: 'ET0303',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 3,
          },
          {
            placeCode: 'ET0304',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 10,
          },
          {
            placeCode: 'ET02',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 61835,
          },
          {
            placeCode: 'ET03',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 13,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 61848,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1045',
            // Scenario 'rising': crosses several return periods (1.5, 2, 5) before peaking, then recedes
            waterDischarge: [
              { day: 0, median: 191.14 },
              { day: 1, median: 257.72 },
              { day: 2, median: 414.56 },
              { day: 3, median: 414.56 },
              { day: 4, median: 598.81 },
              { day: 5, median: 598.81 },
              { day: 6, median: 598.81 },
              { day: 7, median: 414.56 },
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
        1.5: 123.41,
        2: 132.34,
        5: 154.31,
        10: 168.85,
        20: 182.81,
        50: 200.86,
        100: 214.4,
        200: 227.88,
        500: 245.67,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET030202',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 9153,
          },
          {
            placeCode: 'ET030203',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 10867,
          },
          {
            placeCode: 'ET030204',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 26,
          },
          {
            placeCode: 'ET0302',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 20046,
          },
          {
            placeCode: 'ET03',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 20046,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 20046,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G4965',
            // Raised from the sweep value (263.06) towards the top of the narrow 10-year band (253.96-272.17),
            // so that with a narrower range day 7 stays above ETH's minimum exceedance probability
            medianDischarge: 181.14,
            // Starts at exactly the ETH trigger lead time (P7D), so that it triggers
            onset: { startDay: 7, dischargeBeforeStart: 111.07 },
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
        1.5: 1053.3,
        2: 1126.45,
        5: 1306.48,
        10: 1425.68,
        20: 1540.02,
        50: 1688.01,
        100: 1798.92,
        200: 1909.41,
        500: 2055.2,
      },
      exposure: {
        adminAreas: [
          {
            placeCode: 'ET120102',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 3250,
          },
          {
            placeCode: 'ET120103',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 34267,
          },
          {
            placeCode: 'ET120206',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 5688,
          },
          {
            placeCode: 'ET120407',
            adminLevel: 3,
            layer: LayerName.exposedPopulation,
            value: 4181,
          },
          {
            placeCode: 'ET1201',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 37517,
          },
          {
            placeCode: 'ET1202',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 5688,
          },
          {
            placeCode: 'ET1204',
            adminLevel: 2,
            layer: LayerName.exposedPopulation,
            value: 4181,
          },
          {
            placeCode: 'ET12',
            adminLevel: 1,
            layer: LayerName.exposedPopulation,
            value: 47386,
          },
          {
            placeCode: 'ET',
            adminLevel: 0,
            layer: LayerName.exposedPopulation,
            value: 47386,
          },
        ],
        geoFeatures: [
          buildBasicGlofasStationGeoFeature({
            issuedAt,
            geoFeatureId: 'G1603',
            // Raised from the sweep value (2389.89) towards the top of the narrow 10-year band (2290.23-2489.55),
            // so that with a narrower range all days stay above ETH's minimum exceedance probability
            medianDischarge: 1528.8,
            // Reaches 'high' 6 days ahead, just closer than the ETH trigger lead time (P7D), so that it does not trigger
            onset: { startDay: 6, dischargeBeforeStart: 947.97 },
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
