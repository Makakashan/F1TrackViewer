/**
 * Circuits whose road runs between walls for most of the lap. Everywhere else the barriers
 * stand back behind run-off, so race view draws none beside the road unless they are surveyed.
 */
export const WALLED_CIRCUITS: ReadonlySet<string> = new Set([
  "az-2016",
  // Montreal and Miami: checked on satellite imagery, most of the lap has a barrier at its edge.
  "ca-1978",
  "mc-1929",
  "ru-2014",
  "sa-2021",
  "sg-2008",
  "us-2022",
  "us-2023",
]);
