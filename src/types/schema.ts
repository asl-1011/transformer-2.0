export interface Load {
  id: string;
  name: string;
  type: "essential" | "non_essential" | "lighting";
  kw?: number;
  hp?: number;
  quantity?: number;
  diversityFactor?: number;
  description?: string;
}

export interface Project {
  id?: string;
  name: string;
  projectNumber?: string;
  clientName?: string;
  engineer?: string;
  location?: string;
  date?: string;
}

export interface TransformerResult {
  futureAddition: number;
  totalRequired: number;
  recommendedTransformer: {
    kva: number;
    utilization: number;
    length: number;
    width: number;
    height: number;
    weight: number;
    oilVolume: number;
  };
  adjustedFuturePercentage: number;
}

export interface ProtectionDevice {
  primaryCurrent: number;
  primaryFaultCurrent?: number;
  secondaryCurrent: number;
  primaryFuse?: number;
  primarySwitch?: number;
  secondaryFuse?: number;
  secondarySwitch?: number;
  mccb?: number;
  mccbSetting?: number;
  acb?: number;
  acbSetting?: number;
  note: string;
}

export interface CalculationInputs {
  primaryVoltage: number;
  secondaryVoltage: number;
  faultLevelKVA: number;
  futureAdditionPercentage: number;
  areaSqM?: number;
  unitLoadWPerSqM?: number;
}