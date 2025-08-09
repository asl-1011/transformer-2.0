import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  Calculator, 
  Zap, 
  Shield, 
  Activity, 
  TrendingUp, 
  AlertCircle,
  CheckCircle,
  AlertTriangle
} from "lucide-react";
import type { Load, ProtectionDevice } from "@/types/schema";
import { 
  calculateDemand, 
  selectMinimumTransformer, 
  getProtectionDevices,
  getTransformerStatus,
  selectBusbarByDimensions,
  calculateNeutralBusbar,
  calculateTransformerEarthingArea
} from "@/utils/calculations";

interface ResultsDisplayProps {
  loads: Load[];
  primaryVoltage: number;
  secondaryVoltage: number;
  faultLevelKVA: number;
  futureAdditionPercentage: number;
  areaSqM?: number;
  unitLoadWPerSqM?: number;
}

export function ResultsDisplay({ 
  loads, 
  primaryVoltage, 
  secondaryVoltage, 
  faultLevelKVA, 
  futureAdditionPercentage,
  areaSqM,
  unitLoadWPerSqM 
}: ResultsDisplayProps) {
  if (!primaryVoltage || !secondaryVoltage || !faultLevelKVA) {
    return (
      <Card className="shadow-card">
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Enter system parameters to see calculations</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const demand = calculateDemand(loads);
  const transformerSelection = selectMinimumTransformer({
    currentDemandKw: demand.totalDemand,
    areaSqM,
    unitLoadWPerSqM,
    loads,
    futureAdditionPercentage
  });
  
const protection = getProtectionDevices(
  transformerSelection.result.recommendedTransformer.kva,
  primaryVoltage,
  secondaryVoltage,
  faultLevelKVA,
  5 // impedancePercent
);


  const copperBusbar = selectBusbarByDimensions(protection.secondaryCurrent, 'copper');
  const aluminumBusbar = selectBusbarByDimensions(protection.secondaryCurrent, 'aluminum');

  // Neutral busbar calculations for different load types
  const neutralBusbarIndustrial = calculateNeutralBusbar(protection.secondaryCurrent, 'industrial_balanced', 'copper');
  const neutralBusbarCommercial = calculateNeutralBusbar(protection.secondaryCurrent, 'mixed_commercial', 'copper');
  const neutralBusbarDataCenter = calculateNeutralBusbar(protection.secondaryCurrent, 'data_center', 'copper');

  // Transformer earthing calculation using primary fault current
  const earthingCalc = calculateTransformerEarthingArea({
    shortCircuitKA: protection.primaryFaultCurrent ? protection.primaryFaultCurrent / 1000 : faultLevelKVA / (Math.sqrt(3) * primaryVoltage / 1000),
    faultClearingTimeSec: 1,
    material: 'copper'
  });
  const neturalEarthingCalc = calculateTransformerEarthingArea({
    shortCircuitKA: protection.primaryFaultCurrent ? protection.secondaryFaultCurrent / 1000 : faultLevelKVA / (Math.sqrt(3) * primaryVoltage / 1000),
    faultClearingTimeSec: 1,
    material: 'copper'
  });


  const utilization = transformerSelection.result.recommendedTransformer.utilization;
  const status = getTransformerStatus(utilization);

  const getStatusIcon = () => {
    switch (status) {
      case "optimal": return <CheckCircle className="h-4 w-4 text-success" />;
      case "over": return <AlertCircle className="h-4 w-4 text-error" />;
      case "under": return <AlertTriangle className="h-4 w-4 text-warning" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case "optimal": return "text-success";
      case "over": return "text-error";
      case "under": return "text-warning";
    }
  };

  return (
    <div className="space-y-6">
      {/* Load Demand Summary */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Load Demand Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-gradient-subtle rounded-lg">
              <div className="text-2xl font-bold text-error">{demand.essentialKw.toFixed(1)}</div>
              <div className="text-sm text-muted-foreground">Essential kW</div>
            </div>
            <div className="text-center p-3 bg-gradient-subtle rounded-lg">
              <div className="text-2xl font-bold text-warning">{demand.nonEssentialKw.toFixed(1)}</div>
              <div className="text-sm text-muted-foreground">Non-Essential kW</div>
            </div>
            <div className="text-center p-3 bg-gradient-subtle rounded-lg">
              <div className="text-2xl font-bold text-accent">{demand.lightingKw.toFixed(1)}</div>
              <div className="text-sm text-muted-foreground">Lighting kW</div>
            </div>
            <div className="text-center p-3 bg-gradient-primary text-primary-foreground rounded-lg">
              <div className="text-2xl font-bold">{demand.totalDemand.toFixed(1)}</div>
              <div className="text-sm opacity-90">Total kW</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transformer Selection */}
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Recommended Transformer
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-3xl font-bold text-primary">
                {transformerSelection.result.recommendedTransformer.kva} kVA
              </div>
              <div className="text-sm text-muted-foreground">
                {transformerSelection.reason}
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 mb-2">
                {getStatusIcon()}
                <span className={`font-medium ${getStatusColor()}`}>
                  {utilization.toFixed(1)}% Utilization
                </span>
              </div>
              <Progress value={Math.min(utilization, 100)} className="w-32" />
            </div>
          </div>
          
          <Separator />
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="font-medium">Dimensions</div>
              <div className="text-muted-foreground">
                {transformerSelection.result.recommendedTransformer.length} × {transformerSelection.result.recommendedTransformer.width} × {transformerSelection.result.recommendedTransformer.height} mm
              </div>
            </div>
            <div>
              <div className="font-medium">Weight</div>
              <div className="text-muted-foreground">
                {transformerSelection.result.recommendedTransformer.weight} kg
              </div>
            </div>
            <div>
              <div className="font-medium">Oil Volume</div>
              <div className="text-muted-foreground">
                {transformerSelection.result.recommendedTransformer.oilVolume} L
              </div>
            </div>
            <div>
              <div className="font-medium">Future Addition</div>
              <div className="text-muted-foreground">
                {transformerSelection.result.futureAddition.toFixed(1)} kW
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Protection Devices */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Protection Devices
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Primary Side */}
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Primary Side ({primaryVoltage}V)
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                  <span>Current</span>
                  <Badge variant="outline">{protection.primaryCurrent} A</Badge>
                </div>
                {protection.primaryFaultCurrent && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>Fault Current</span>
                    <Badge variant="outline">{protection.primaryFaultCurrent} A</Badge>
                  </div>
                )}
                {protection.primaryFuse && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>HRC Fuse</span>
                    <Badge variant="secondary">{protection.primaryFuse} A</Badge>
                  </div>
                )}
                {protection.primarySwitch && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>Load Break Switch</span>
                    <Badge variant="secondary">{protection.primarySwitch} A</Badge>
                  </div>
                )}
              </div>
            </div>

            {/* Secondary Side */}
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Secondary Side ({secondaryVoltage}V)
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                  <span>Current</span>
                  <Badge variant="outline">{protection.secondaryCurrent} A</Badge>
                </div>
                {protection.secondaryFuse && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>LT Fuse</span>
                    <Badge variant="secondary">{protection.secondaryFuse} A</Badge>
                  </div>
                )}
                {protection.secondarySwitch && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>Load Break Switch</span>
                    <Badge variant="secondary">{protection.secondarySwitch} A</Badge>
                  </div>
                )}
                {protection.mccb && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>MCCB</span>
                    <Badge variant="secondary">
                      {protection.mccb} A ({protection.mccbSetting?.toFixed(0)} A setting)
                    </Badge>
                  </div>
                )}
                {protection.acb && (
                  <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <span>ACB</span>
                    <Badge variant="secondary">
                      {protection.acb} A ({protection.acbSetting?.toFixed(0)} A setting)
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div className="p-3 bg-accent/10 border border-accent/20 rounded-lg">
            <p className="text-sm text-accent-foreground">{protection.note}</p>
          </div>
        </CardContent>
      </Card>

      {/* Busbar Selection */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Busbar Selection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="font-medium text-technical-blue">Copper Busbar</h4>
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Current Density:</span>
                  <span className="font-mono">{copperBusbar.currentDensity} A/mm²</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Required Area:</span>
                  <span className="font-mono">{copperBusbar.requiredArea} mm²</span>
                </div>
                {copperBusbar.selectedBusbar && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Selected Size:</span>
                    <span className="font-mono">{copperBusbar.selectedBusbar.width}×{copperBusbar.selectedBusbar.thickness} mm</span>
                  </div>
                )}
                <p className="text-sm mt-2">{copperBusbar.note}</p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-medium text-technical-blue">Aluminum Busbar</h4>
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Current Density:</span>
                  <span className="font-mono">{aluminumBusbar.currentDensity} A/mm²</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Required Area:</span>
                  <span className="font-mono">{aluminumBusbar.requiredArea} mm²</span>
                </div>
                {aluminumBusbar.selectedBusbar && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Selected Size:</span>
                    <span className="font-mono">{aluminumBusbar.selectedBusbar.width}×{aluminumBusbar.selectedBusbar.thickness} mm</span>
                  </div>
                )}
                <p className="text-sm mt-2">{aluminumBusbar.note}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Neutral Busbar Selection */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Neutral Busbar Selection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-muted/30 p-4 rounded-lg">
              <h3 className="font-medium text-sm mb-3">Industrial Balanced (50%)</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Neutral Current:</span>
                  <span className="font-medium">{neutralBusbarIndustrial.neutralCurrent}A</span>
                </div>
                {neutralBusbarIndustrial.neutralBusbar.selectedBusbar && (
                  <div className="flex justify-between">
                    <span>Recommended:</span>
                    <span className="font-medium">
                      {neutralBusbarIndustrial.neutralBusbar.selectedBusbar.width}×{neutralBusbarIndustrial.neutralBusbar.selectedBusbar.thickness}mm
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-muted/30 p-4 rounded-lg">
              <h3 className="font-medium text-sm mb-3">Mixed Commercial (85%)</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Neutral Current:</span>
                  <span className="font-medium">{neutralBusbarCommercial.neutralCurrent}A</span>
                </div>
                {neutralBusbarCommercial.neutralBusbar.selectedBusbar && (
                  <div className="flex justify-between">
                    <span>Recommended:</span>
                    <span className="font-medium">
                      {neutralBusbarCommercial.neutralBusbar.selectedBusbar.width}×{neutralBusbarCommercial.neutralBusbar.selectedBusbar.thickness}mm
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-muted/30 p-4 rounded-lg">
              <h3 className="font-medium text-sm mb-3">Data Center (125%)</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Neutral Current:</span>
                  <span className="font-medium">{neutralBusbarDataCenter.neutralCurrent}A</span>
                </div>
                {neutralBusbarDataCenter.neutralBusbar.selectedBusbar && (
                  <div className="flex justify-between">
                    <span>Recommended:</span>
                    <span className="font-medium">
                      {neutralBusbarDataCenter.neutralBusbar.selectedBusbar.width}×{neutralBusbarDataCenter.neutralBusbar.selectedBusbar.thickness}mm
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transformer Earthing */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Transformer Earthing Calculation
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Short Circuit Current:</span>
                  <span className="font-medium">{earthingCalc.shortCircuitKA.toFixed(2)} kA</span>
                </div>
                <div className="flex justify-between">
                  <span>Fault Clearing Time:</span>
                  <span className="font-medium">{earthingCalc.faultClearingTimeSec}s</span>
                </div>
                <div className="flex justify-between">
                  <span>Material:</span>
                  <span className="font-medium capitalize">{earthingCalc.material}</span>
                </div>
                <div className="flex justify-between">
                  <span>K Value:</span>
                  <span className="font-medium">{earthingCalc.kValue}</span>
                </div>
              </div>
            </div>

            <div className="bg-muted/30 p-4 rounded-lg">
              <h3 className="font-medium text-sm mb-3">Earthing Requirements</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Calculated Area:</span>
                  <span className="font-medium">{earthingCalc.area_mm2} mm²</span>
                </div>
                <div className="flex justify-between">
                  <span>Standard Size:</span>
                  <span className="font-medium text-primary">{earthingCalc.recommendedSize}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Based on IS 3043 for fault current withstand capability
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transformer  nueral Earthing */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Transformer netural Earthing
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Short Circuit Current:</span>
                  <span className="font-medium">{neturalEarthingCalc.shortCircuitKA.toFixed(2)} kA</span>
                </div>
                <div className="flex justify-between">
                  <span>Fault Clearing Time:</span>
                  <span className="font-medium">{neturalEarthingCalc.faultClearingTimeSec}s</span>
                </div>
                <div className="flex justify-between">
                  <span>Material:</span>
                  <span className="font-medium capitalize">{neturalEarthingCalc.material}</span>
                </div>
                <div className="flex justify-between">
                  <span>K Value:</span>
                  <span className="font-medium">{neturalEarthingCalc.kValue}</span>
                </div>
              </div>
            </div>

            <div className="bg-muted/30 p-4 rounded-lg">
              <h3 className="font-medium text-sm mb-3">Earthing Requirements</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Calculated Area:</span>
                  <span className="font-medium">{neturalEarthingCalc.area_mm2} mm²</span>
                </div>
                <div className="flex justify-between">
                  <span>Standard Size:</span>
                  <span className="font-medium text-primary">{neturalEarthingCalc.recommendedSize}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Based on IS 3043 for fault current withstand capability
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}