import { expect, test, useScenario } from '@nrw-e2e/nrw/fixtures';
import { unsupportedCountries } from '@nrw-e2e/nrw/scenarios';

useScenario(unsupportedCountries);

const [unsupportedCountryCode] = unsupportedCountries.unsupportedCountryCodes;

test('supported and unsupported countries: shows a notice until it is dismissed and still loads the map', async ({
  nrwPage,
}) => {
  await test.step('open with a supported and an unsupported country', async () => {
    await nrwPage.goto({
      countryCodes: [
        ...unsupportedCountries.countryCodes,
        unsupportedCountryCode,
      ],
    });

    await expect(nrwPage.notices.unsupportedCountriesNotice).toBeVisible();
    await expect(nrwPage.notices.invalidCountryError).toBeHidden();
    await expect(nrwPage.map.canvas).toBeVisible();
  });

  await test.step('dismiss the notice', async () => {
    await nrwPage.notices.dismissUnsupportedCountriesNotice();

    await expect(nrwPage.notices.unsupportedCountriesNotice).toBeHidden();
    await expect(nrwPage.map.canvas).toBeVisible();
  });
});

test('only supported countries: shows no notice', async ({ nrwPage }) => {
  // Act
  await nrwPage.goto({ countryCodes: unsupportedCountries.countryCodes });

  // Assert
  await expect(nrwPage.notices.unsupportedCountriesNotice).toBeHidden();
  await expect(nrwPage.notices.invalidCountryError).toBeHidden();
});

test('single unsupported country: shows a full page error instead of the map', async ({
  nrwPage,
}) => {
  // Act
  await nrwPage.goto({
    countryCodes: [unsupportedCountryCode],
    expectMap: false,
  });

  // Assert
  await expect(nrwPage.notices.invalidCountryError).toBeVisible();
  await expect(nrwPage.notices.invalidCountryError).toContainText(
    'Something went wrong',
  );
  await expect(nrwPage.map.canvas).toHaveCount(0);
  await expect(nrwPage.eventsPanel.heading).toHaveCount(0);
});
