export interface TransformerSpec {
  kva: number;
  length: number; // mm
  width: number;  // mm
  height: number; // mm
  weight: number; // kg
  oilVolume: number; // liters
}

export const TRANSFORMER_SPECS: TransformerSpec[] = [
  { kva: 25, length: 1200, width: 800, height: 1200, weight: 350, oilVolume: 45 },
  { kva: 50, length: 1300, width: 900, height: 1300, weight: 500, oilVolume: 70 },
  { kva: 100, length: 1500, width: 1000, height: 1400, weight: 750, oilVolume: 110 },
  { kva: 160, length: 1600, width: 1100, height: 1500, weight: 1100, oilVolume: 160 },
  { kva: 200, length: 1700, width: 1150, height: 1550, weight: 1300, oilVolume: 190 },
  { kva: 315, length: 1900, width: 1250, height: 1650, weight: 1800, oilVolume: 280 },
  { kva: 400, length: 2000, width: 1300, height: 1700, weight: 2200, oilVolume: 350 },
  { kva: 500, length: 2100, width: 1350, height: 1750, weight: 2600, oilVolume: 420 },
  { kva: 630, length: 2200, width: 1400, height: 1800, weight: 3100, oilVolume: 520 },
  { kva: 800, length: 2300, width: 1450, height: 1850, weight: 3700, oilVolume: 650 },
  { kva: 1000, length: 2500, width: 1500, height: 1900, weight: 4300, oilVolume: 780 },
  { kva: 1250, length: 2700, width: 1600, height: 2000, weight: 5200, oilVolume: 950 },
  { kva: 1600, length: 2900, width: 1700, height: 2100, weight: 6500, oilVolume: 1200 },
  { kva: 2000, length: 3100, width: 1800, height: 2200, weight: 7800, oilVolume: 1450 },
  { kva: 2500, length: 3300, width: 1900, height: 2300, weight: 9500, oilVolume: 1750 },
];