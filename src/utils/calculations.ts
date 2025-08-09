// --- Constants & Types ---
import type { Load } from "../types/schema";
import { TRANSFORMER_SPECS, type TransformerSpec } from "../data/transformer-data";
import { standard_ratings } from "../data/protection"

type MaterialType = 'copper' | 'aluminum';

export const POWER_FACTOR = 0.97;
export const HP_TO_KW_FACTOR = 0.746;
export const SAFETY_FACTOR = 1;

// --- Conversion Utilities ---
export function hpToKw(hp: number): number {
  return hp * HP_TO_KW_FACTOR;
}

export function kwToKvar(kw: number): number {
  return kw * Math.tan(Math.acos(POWER_FACTOR));
}

// --- Load Power Calculation ---
export function calculateLoadPower(load: Load): { kw: number; kvar: number } {
  let kw = load.kw ?? 0;
  if (load.hp && load.hp > 0) {
    kw = hpToKw(load.hp);
  }
  const kvar = kwToKvar(kw);
  return { kw, kvar };
}

// --- Diversity Factor Calculation ---
export function calculateSmartDiversityFactor(loads: Load[], loadType: Load["type"]): Load[] {
  return loads.map(load => {
    const quantity = load.quantity || 1;
    let diversityFactor = 1.0;
    if (loadType !== "essential" && quantity > 1) {
      const running = Math.floor(quantity / 2) + (quantity % 2);
      diversityFactor = running / quantity;
    }
    return { ...load, diversityFactor };
  });
}

// --- Demand Calculation ---
export function calculateDemand(loads: Load[]): {
  essentialKw: number;
  nonEssentialKw: number;
  lightingKw: number;
  totalDemand: number;
} {
  let essentialKw = 0;
  let nonEssentialKw = 0;
  let lightingKw = 0;

  const categories = {
    essential: calculateSmartDiversityFactor(loads.filter(l => l.type === "essential"), "essential"),
    non_essential: calculateSmartDiversityFactor(loads.filter(l => l.type === "non_essential"), "non_essential"),
    lighting: calculateSmartDiversityFactor(loads.filter(l => l.type === "lighting"), "lighting"),
  };

  const allLoads = [...categories.essential, ...categories.non_essential, ...categories.lighting];

  for (const load of allLoads) {
    const { kw } = calculateLoadPower(load);
    const quantity = load.quantity || 1;
    const demandKw = kw * quantity * (load.diversityFactor ?? 1);

    switch (load.type) {
      case "essential":
        essentialKw += demandKw;
        break;
      case "non_essential":
        nonEssentialKw += demandKw;
        break;
      case "lighting":
        lightingKw += demandKw;
        break;
    }
  }

  const totalDemand = essentialKw + nonEssentialKw + lightingKw;
  return { essentialKw, nonEssentialKw, lightingKw, totalDemand };
}

// --- Transformer Selection ---
export function calculateOptimalTransformer(
  demandKw: number,
  futureAdditionPercentage: number = 20
): {
  futureAddition: number;
  totalRequired: number;
  recommendedTransformer: TransformerSpec & { utilization: number };
  adjustedFuturePercentage: number;
} {
  const min = 15, max = 40;
  let adjusted = Math.max(min, Math.min(max, futureAdditionPercentage));
  const futureAddition = demandKw * (adjusted / 100);
  let totalKw = demandKw + futureAddition;
  let totalRequired = (totalKw / POWER_FACTOR) * SAFETY_FACTOR;

  let selected = TRANSFORMER_SPECS.find(spec => spec.kva >= totalRequired)
    ?? TRANSFORMER_SPECS[TRANSFORMER_SPECS.length - 1];

  const index = TRANSFORMER_SPECS.findIndex(spec => spec.kva === selected.kva);
  if (index > 0 && totalRequired <= TRANSFORMER_SPECS[index - 1].kva) {
    selected = TRANSFORMER_SPECS[index - 1];
  }

  const utilization = (totalRequired / selected.kva) * 100;

  return {
    futureAddition,
    totalRequired,
    adjustedFuturePercentage: adjusted,
    recommendedTransformer: {
      ...selected,
      utilization,
    },
  };
}

// --- Transformer Selection with Largest Motor Rule ---
export function selectMinimumTransformer({
  currentDemandKw,
  areaSqM,
  unitLoadWPerSqM,
  loads,
  futureAdditionPercentage = 20,
}: {
  currentDemandKw?: number;
  areaSqM?: number;
  unitLoadWPerSqM?: number;
  loads?: Load[];
  futureAdditionPercentage?: number;
}): {
  reason: string;
  result: ReturnType<typeof calculateOptimalTransformer>;
  unitLoadEstimateKw?: number;
  largestMotorKva?: number;
} {
  const unitLoadEstimateKw = areaSqM && unitLoadWPerSqM
    ? estimateLoadByUnitLoad(areaSqM, unitLoadWPerSqM)
    : 0;

  const baseKw = currentDemandKw ?? unitLoadEstimateKw;
  const baseResult = calculateOptimalTransformer(baseKw, futureAdditionPercentage);

  let largestHp = 0;
  loads?.forEach(load => {
    if (load.hp && load.hp > largestHp) largestHp = load.hp;
  });

  const motorKva = largestHp * 2.5;
  const kvaNeeded = Math.max(baseResult.totalRequired, motorKva);

  const transformer = TRANSFORMER_SPECS.find(spec => spec.kva >= kvaNeeded)
    ?? TRANSFORMER_SPECS[TRANSFORMER_SPECS.length - 1];

  const utilization = (baseKw / transformer.kva) * 100;

  return {
    reason: kvaNeeded === motorKva
      ? "Based on largest motor HP × 2.5"
      : "Based on demand + future addition",
    unitLoadEstimateKw: unitLoadEstimateKw || undefined,
    largestMotorKva: largestHp ? motorKva : undefined,
    result: {
      ...baseResult,
      totalRequired: kvaNeeded,
      recommendedTransformer: {
        ...transformer,
        utilization,
      },
    },
  };
}

// --- Area Load Estimation ---
export function estimateLoadByUnitLoad(area: number, unitLoad: number): number {
  return (area * unitLoad) / 1000;
}

// --- Transformer Status Helpers ---
export function getTransformerUtilization(kva: number, requiredKw: number): number {
  return (requiredKw / kva) * 100;
}

export function getTransformerStatus(util: number): "optimal" | "under" | "over" {
  if (util > 100) return "over";
  if (util >= 70 && util <= 90) return "optimal";
  return "under";
}

// --- Primary & Secondary Current Calculation ---
export function calculateTransformerCurrents(
  kva: number,
  primaryVoltage: number,
  secondaryVoltage: number,
  faultLevelKVA?: number, // optional
  impedancePercent?: number // optional, e.g., 5% impedance
): {
  primaryCurrent: number;
  secondaryCurrent: number;
  primaryFaultCurrent?: number;
  secondaryFaultCurrent?: number;
} {
  const sqrt3 = Math.sqrt(3);
  const apparentPower = kva * 1000;

  // Rated currents
  const primaryCurrent = apparentPower / (sqrt3 * primaryVoltage);
  const secondaryCurrent = apparentPower / (sqrt3 * secondaryVoltage);

  let primaryFaultCurrent: number | undefined = undefined;
  let secondaryFaultCurrent: number | undefined = undefined;

  // Calculate primary fault current based on fault level KVA if provided
  if (faultLevelKVA) {
    const faultPowerVA = faultLevelKVA * 1000;
    primaryFaultCurrent = faultPowerVA / (sqrt3 * primaryVoltage);
  }

  // Calculate secondary fault current using impedance % if provided
  if (impedancePercent && impedancePercent > 0) {
    const ratedSecondaryCurrent = (kva * 1000) / (sqrt3 * secondaryVoltage);
    secondaryFaultCurrent = ratedSecondaryCurrent / (impedancePercent / 100);
  }

  return {
    primaryCurrent: parseFloat(primaryCurrent.toFixed(2)),
    secondaryCurrent: parseFloat(secondaryCurrent.toFixed(2)),
    ...(primaryFaultCurrent !== undefined && {
      primaryFaultCurrent: parseFloat(primaryFaultCurrent.toFixed(2)),
    }),
    ...(secondaryFaultCurrent !== undefined && {
      secondaryFaultCurrent: parseFloat(secondaryFaultCurrent.toFixed(2)),
    }),
  };
}



export function getProtectionDevices(kva: number, primaryV: number, secondaryV: number, faultLevelKVA: number , impedancePercent: number) {

  const { primaryCurrent, secondaryCurrent, primaryFaultCurrent ,secondaryFaultCurrent } = calculateTransformerCurrents(kva, primaryV, secondaryV, faultLevelKVA,  impedancePercent);

  const secondaryFuseLimit = secondaryCurrent / 3;
  const requiredSecondaryProtectionCurrent = secondaryCurrent * 1.5;

  // --- Primary Side ---
  const primaryFuse = standard_ratings.fuses.hrc_fuse_ratings_amps.find(f => f >= primaryCurrent * 1.5);
  const primarySwitch = standard_ratings.switches.load_break_switches_amps.find(s => s >= primaryCurrent * 2);

  // --- Secondary Side ---
  let secondaryFuse: number | undefined = undefined;
  let secondarySwitch: number | undefined = undefined;
  let mccb: number | undefined = undefined;
  let mccbSetting: number | undefined = undefined;

  // ACB selection (always included now)
  const acb = standard_ratings.acb.acb_standard_ratings_amps.find(a => a >= secondaryCurrent);
  const acbSetting = secondaryCurrent; // ACB setting at full load current

  if (kva < 1000) {
    // Try Fuse + Switch
    const fuseCandidate = standard_ratings.fuses.lt_fuse_ratings_amps.find(f => f >= requiredSecondaryProtectionCurrent);
    if (fuseCandidate && fuseCandidate <= secondaryFuseLimit) {
      secondaryFuse = fuseCandidate;
      secondarySwitch = standard_ratings.switches.load_break_switches_amps.find(s => s >= secondaryCurrent * 2);
    } else {
      // Use MCCB instead
      mccb = standard_ratings.mccb.mccb_standard_ratings_amps.find(m => m >= requiredSecondaryProtectionCurrent);
      mccbSetting = requiredSecondaryProtectionCurrent;
    }
  }

  return {
    primaryCurrent,
    primaryFaultCurrent,
    secondaryFaultCurrent,
    secondaryCurrent,
    primaryFuse,
    primarySwitch,
    secondaryFuse,
    secondarySwitch,
    mccb,
    mccbSetting,
    acb,
    acbSetting,
    note:
      kva < 1000
        ? (secondaryFuse
          ? "Using Switch + Fuse combo within safe limit. ACB is also provided."
          : `Using MCCB (fuse exceeds FLC/3); set MCCB at ${requiredSecondaryProtectionCurrent.toFixed(0)} A. ACB is also provided.`)
        : "ACB is mandatory for ≥1000 kVA transformers.",
  };
}

// --- Busbar Selection ---
export function selectBusbarByDimensions(
  fullLoadCurrent: number,
  material: MaterialType
) {
  const currentDensity = material === 'copper' ? 1.2 : 0.8;
  const requiredArea = fullLoadCurrent / currentDensity;

  const standardBusbarSizes = [
    { width: 25, thickness: 3 },
    { width: 25, thickness: 6 },
    { width: 32, thickness: 6 },
    { width: 40, thickness: 6 },
    { width: 50, thickness: 6 },
    { width: 60, thickness: 6 },
    { width: 75, thickness: 6 },
    { width: 80, thickness: 8 },
    { width: 100, thickness: 10 },
  ];

  const busbar = standardBusbarSizes.find(({ width, thickness }) =>
    width * thickness >= requiredArea
  );

  return {
    material,
    fullLoadCurrent,
    currentDensity,
    requiredArea: parseFloat(requiredArea.toFixed(2)),
    selectedBusbar: busbar
      ? { ...busbar, area: busbar.width * busbar.thickness }
      : undefined,
    note: busbar
      ? `✅ Selected ${busbar.width}×${busbar.thickness} mm (${busbar.width * busbar.thickness} mm²) ${material} busbar.`
      : `⚠️ No standard busbar size ≥ ${requiredArea.toFixed(0)} mm².`,
  };
}

// --- Neutral Busbar Sizing ---
type LoadType = 'industrial_balanced' | 'mixed_commercial' | 'data_center';

export function calculateNeutralBusbar(
  phaseCurrent: number,
  loadType: LoadType,
  material: MaterialType = 'copper'
) {
  const neutralPercentages = {
    industrial_balanced: 50,
    mixed_commercial: 85, // Average of 70-100%
    data_center: 125 // Average of 100-150%
  };

  const neutralPercentage = neutralPercentages[loadType];
  const neutralCurrent = (phaseCurrent * neutralPercentage) / 100;
  const neutralBusbar = selectBusbarByDimensions(neutralCurrent, material);

  return {
    loadType,
    neutralPercentage,
    neutralCurrent: parseFloat(neutralCurrent.toFixed(2)),
    neutralBusbar,
    recommendation: `${neutralPercentage}% of phase current (${neutralCurrent.toFixed(1)}A) for ${loadType.replace('_', ' ')} loads`
  };
}

// --- Transformer Earthing Calculation ---
export function calculateTransformerEarthingArea({
  shortCircuitKA,
  faultClearingTimeSec = 1,
  material = 'copper'
}: {
  shortCircuitKA: number;
  faultClearingTimeSec?: number;
  material?: 'copper' | 'aluminum';
}) {
  const kValues = {
    copper: 118,
    aluminum: 76
  };

  const k = kValues[material];
  if (!k) throw new Error(`Unsupported material: ${material}`);

  const area_mm2 = (shortCircuitKA * 1000 * Math.sqrt(faultClearingTimeSec)) / k;

  return {
    shortCircuitKA,
    faultClearingTimeSec,
    material,
    area_mm2: parseFloat(area_mm2.toFixed(2)),
    recommendedSize: getStandardEarthingSize(area_mm2),
    kValue: k
  };
}

// Optional: Suggest standard earthing size
function getStandardEarthingSize(area: number): string {
  if (area <= 50) return '50 mm²';
  if (area <= 70) return '70 mm²';
  if (area <= 95) return '95 mm²';
  if (area <= 120) return '120 mm²';
  if (area <= 150) return '150 mm²';
  if (area <= 185) return '185 mm²';
  return '≥ 240 mm² (verify with IS standard)';
}
