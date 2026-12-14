import { getUtcIsoWeek } from '@api-service/src/utils/utc-iso-week.helper';

describe('getUtcIsoWeek', () => {
  it('should return the ISO week of a date', () => {
    // Arrange
    const date = new Date('2026-03-24T00:00:00Z');

    // Act
    const week = getUtcIsoWeek(date);

    // Assert
    expect(week).toBe(13);
  });

  it('should return week 53 for the last days of a year that has one, including those in the next calendar year', () => {
    // Arrange
    const dates = [
      new Date('2026-12-28T00:00:00Z'),
      new Date('2027-01-03T00:00:00Z'),
    ];

    // Act
    const weeks = dates.map(getUtcIsoWeek);

    // Assert
    expect(weeks).toEqual([53, 53]);
  });

  // Around a week boundary in UTC, local time east or west of UTC falls in the other week.
  it('should use the UTC calendar date on both sides of a week boundary', () => {
    // Arrange
    const sundayLateEveningUtc = new Date('2027-01-03T23:30:00Z');
    const mondayEarlyMorningUtc = new Date('2027-01-04T00:30:00Z');

    // Act
    const weeks = [sundayLateEveningUtc, mondayEarlyMorningUtc].map(
      getUtcIsoWeek,
    );

    // Assert
    expect(weeks).toEqual([53, 1]);
  });
});
