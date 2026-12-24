/**
 * The example company's year, and what the home works out from it — every figure the pictures and *Try a question* draw.
 *
 * **Worked out, not typed beside its source**, so the report in the picture is the sum of the bills in the picture. The
 * three factors are the seeded emission-factor set's, and the spec holds them to it: the page is prerendered and reads
 * no api (`architecture.md` §14.2), so a factor published later on A-05 does not reach it, which is why the page says its
 * figures are an example.
 */
const GRID_TONNES_PER_MWH = 0.594645;
const ROAD_DIESEL_TONNES_PER_MWH = 0.270972;
const DIESEL_MWH_PER_LITRE = 0.0100333;

const KILOWATT_HOURS_PER_MEGAWATT_HOUR = 1000;

/** One decimal, as the example report prints an amount. */
const toTenth = (value: number): number => Math.round(value * 10) / 10;

/** What a year's electricity comes to in the report: the energy, and the emissions that follow from it. */
export function electricityFigures(kilowattHours: number): {
  readonly megawattHours: number;
  readonly tonnes: number;
} {
  const megawattHours = kilowattHours / KILOWATT_HOURS_PER_MEGAWATT_HOUR;
  return { megawattHours: toTenth(megawattHours), tonnes: toTenth(megawattHours * GRID_TONNES_PER_MWH) };
}

const BILLS = { kilowattHours: 48_200, dieselLitres: 3150, people: 14, waterCubicMetres: 212 } as const;

const powerMwh = BILLS.kilowattHours / KILOWATT_HOURS_PER_MEGAWATT_HOUR;
const fuelMwh = BILLS.dieselLitres * DIESEL_MWH_PER_LITRE;
const powerTonnes = powerMwh * GRID_TONNES_PER_MWH;
const fuelTonnes = fuelMwh * ROAD_DIESEL_TONNES_PER_MWH;

export const SAMPLE_REPORT = {
  ...BILLS,
  accidents: 0,
  fines: 0,
  powerMwh: toTenth(powerMwh),
  fuelMwh: toTenth(fuelMwh),
  energyMwh: toTenth(powerMwh + fuelMwh),
  powerTonnes: toTenth(powerTonnes),
  fuelTonnes: toTenth(fuelTonnes),
  tonnes: toTenth(powerTonnes + fuelTonnes),
  /** One month's bill, in the closing picture. */
  monthlyKilowattHours: 4180,
} as const;
