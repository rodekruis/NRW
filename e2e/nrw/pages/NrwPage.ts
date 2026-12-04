import { Page } from '@playwright/test';

import { LayerName } from '@nrw-e2e/nrw/helpers/enums';
import { EventDetail } from '@nrw-e2e/nrw/pages/components/EventDetail';
import { EventsPanel } from '@nrw-e2e/nrw/pages/components/EventsPanel';
import { ExposedAdminAreas } from '@nrw-e2e/nrw/pages/components/ExposedAdminAreas';
import { LayerPanel } from '@nrw-e2e/nrw/pages/components/LayerPanel';
import { Notices } from '@nrw-e2e/nrw/pages/components/Notices';
import { NrwMap } from '@nrw-e2e/nrw/pages/components/NrwMap';

/**
 * Page object for the standalone NRW page.
 *
 * Components hold the locators and actions, one per region of the screen.
 */
export class NrwPage {
  readonly page: Page;
  readonly eventsPanel: EventsPanel;
  readonly eventDetail: EventDetail;
  readonly exposedAdminAreas: ExposedAdminAreas;
  readonly map: NrwMap;
  readonly layerPanel: LayerPanel;
  readonly notices: Notices;

  constructor(page: Page) {
    this.page = page;
    this.notices = new Notices(page);
    this.eventsPanel = new EventsPanel(page);
    this.eventDetail = new EventDetail(page);
    this.exposedAdminAreas = new ExposedAdminAreas(page);
    this.map = new NrwMap(page);
    this.layerPanel = new LayerPanel(page);
  }

  async goto({
    countryCodes,
    eventId,
    layers,
    expectMap = true,
  }: {
    countryCodes: string[];
    eventId?: number;
    layers?: LayerName[];
    /** A full page error replaces the map. */
    expectMap?: boolean;
  }): Promise<void> {
    const searchParams = new URLSearchParams({
      countries: countryCodes.join(','),
    });
    if (eventId !== undefined) {
      searchParams.set('event', String(eventId));
    }
    if (layers !== undefined) {
      searchParams.set('layers', layers.join(','));
    }
    await this.page.goto(`/?${searchParams.toString()}`);
    if (expectMap) {
      await this.waitForMapLoaded();
    }
  }

  async waitForMapLoaded(): Promise<void> {
    await this.map.canvas.waitFor({ state: 'visible' });
    await this.page.waitForLoadState('networkidle');
  }
}
