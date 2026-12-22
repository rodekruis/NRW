import { HazardType, MockScenario } from '@nrw-e2e/nrw/helpers/enums';

/**
 * Named database states, each defined once.
 *
 * The mock data doubles as demo data, so it changes over time. Expected
 * values that specs assert on live here, so a mock-data change means
 * updating this file only.
 */
export type Scenario = {
  countryCodes: string[];
  mockScenario: MockScenario;
  hazardTypes?: HazardType[];
  /** Forecast issue time of the mock events, and the "now" of the API and the browser. */
  viewTime: Date;
};

export type ExposedAdminAreaRow = {
  name: string;
  exposedPopulation: string;
};

export type ExposedAdminAreaLevel = {
  /** As shown in "Total exposed {label}:" */
  label: string;
  rowCount: number;
  firstRow: ExposedAdminAreaRow;
};

const viewTime = new Date('2026-09-22T00:00:00Z');

export const noEvents = {
  countryCodes: ['MWI', 'UGA'],
  mockScenario: MockScenario.noEvents,
  viewTime,
} satisfies Scenario;

export const unsupportedCountries = {
  countryCodes: ['MWI'],
  mockScenario: MockScenario.noEvents,
  viewTime,
} satisfies Scenario & Record<string, unknown>;

export const singleEvent = {
  countryCodes: ['MWI'],
  mockScenario: MockScenario.events,
  hazardTypes: [HazardType.floods],
  viewTime,
  event: {
    eventName: 'Chikwawa',
    heading: 'Flood - Chikwawa',
    chips: ['High', 'Starts: 28 Sep 2026', 'Trigger: 28 Sep 2026'],
    start: 'In 6 days, 28 Sep 2026',
    trigger: 'In 6 days, 28 Sep 2026',
    timestamps: 'First detected on: 22 Sep 2026, Updated on: 22 Sep 2026',
    advisory: 'Trigger threshold met - follow agreed protocol',
    riverDischarge: {
      returnPeriod: '20 year return period',
      stationCode: 'G5694',
    },
    dataSourceTitles: [
      'Forecast river discharge',
      'Flood depth maps',
      'Population counts',
    ],
    defaultLayerLabels: ['Exposed population', 'Flood depth'],
    exposedAdminAreas: {
      label: 'traditional authorities',
      rowCount: 3,
      firstRow: { name: 'TA Katunga', exposedPopulation: '950' },
    } satisfies ExposedAdminAreaLevel,
  },
} satisfies Scenario & Record<string, unknown>;

export const drillDown = {
  countryCodes: ['ETH'],
  mockScenario: MockScenario.events,
  hazardTypes: [HazardType.floods],
  viewTime,
  event: {
    eventName: 'Adaitu',
    // Only one region is exposed, so the event opens at zones.
    initialLevel: {
      label: 'zones',
      rowCount: 3,
      firstRow: { name: 'Gabi /Zone 3', exposedPopulation: '3.2K' },
    } satisfies ExposedAdminAreaLevel,
    // A layer that is on by default, as shown in the layer panel.
    defaultLayerLabel: 'Exposed population',
    drilledInto: {
      name: 'Gabi /Zone 3',
      placeCode: 'ET0203',
      selectedAreaLabel: 'Gabi /Zone 3 Zone',
      level: {
        label: 'woredas',
        rowCount: 3,
        firstRow: { name: 'Gewane', exposedPopulation: '2.7K' },
      } satisfies ExposedAdminAreaLevel,
    },
    deepestLevel: { name: 'Gewane', placeCode: 'ET020303' },
  },
} satisfies Scenario & Record<string, unknown>;

export const multipleEvents = {
  countryCodes: ['UGA'],
  mockScenario: MockScenario.events,
  hazardTypes: [HazardType.floods],
  viewTime,
  // In display order: by start date.
  events: [
    { eventName: 'Mitano (84267)', chips: ['Low', 'Starts: 23 Sep 2026'] },
    {
      eventName: 'Mpologoma at Budumba (82217)',
      chips: ['Medium', 'Starts: 25 Sep 2026'],
    },
    {
      eventName: 'Mayanja (83218)',
      chips: ['High', 'Starts: 27 Sep 2026', 'Trigger: 27 Sep 2026'],
    },
    // High, but beyond the trigger lead time, so it does not trigger.
    {
      eventName: 'Manafwa at Butaleja (82212)',
      chips: ['High', 'Starts: 28 Sep 2026'],
    },
  ],
} satisfies Scenario & Record<string, unknown>;

/** Every country any scenario needs, so the database is reset only once per run. */
export const allScenarioCountryCodes = [
  ...new Set(
    [
      noEvents,
      unsupportedCountries,
      singleEvent,
      drillDown,
      multipleEvents,
    ].flatMap((scenario) => scenario.countryCodes),
  ),
];
