import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings } from "lucide-react";
import type { CalculationInputs } from "@/types/schema";

interface SystemParametersProps {
  inputs: CalculationInputs;
  onInputsChange: (inputs: CalculationInputs) => void;
}

export function SystemParameters({ inputs, onInputsChange }: SystemParametersProps) {
  const updateInput = (field: keyof CalculationInputs, value: number | undefined) => {
    onInputsChange({ ...inputs, [field]: value });
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-primary" />
          System Parameters
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="primary-voltage">Primary Voltage (V)</Label>
            <Input
              id="primary-voltage"
              type="number"
              placeholder="11000"
              value={inputs.primaryVoltage || ""}
              onChange={(e) => updateInput("primaryVoltage", parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label htmlFor="secondary-voltage">Secondary Voltage (V)</Label>
            <Input
              id="secondary-voltage"
              type="number"
              placeholder="415"
              value={inputs.secondaryVoltage || ""}
              onChange={(e) => updateInput("secondaryVoltage", parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="fault-level">Fault Level (kVA)</Label>
            <Input
              id="fault-level"
              type="number"
              placeholder="250000"
              value={inputs.faultLevelKVA || ""}
              onChange={(e) => updateInput("faultLevelKVA", parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label htmlFor="future-addition">Future Addition (%)</Label>
            <Input
              id="future-addition"
              type="number"
              min="15"
              max="40"
              placeholder="20"
              value={inputs.futureAdditionPercentage || ""}
              onChange={(e) => updateInput("futureAdditionPercentage", parseFloat(e.target.value) || 20)}
            />
          </div>
        </div>
        
        <div className="p-3 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Alternative: Unit Load Method</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="area">Area (sq.m)</Label>
              <Input
                id="area"
                type="number"
                placeholder="1000"
                value={inputs.areaSqM || ""}
                onChange={(e) => updateInput("areaSqM", parseFloat(e.target.value) || undefined)}
              />
            </div>
            <div>
              <Label htmlFor="unit-load">Unit Load (W/sq.m)</Label>
              <Input
                id="unit-load"
                type="number"
                placeholder="50"
                value={inputs.unitLoadWPerSqM || ""}
                onChange={(e) => updateInput("unitLoadWPerSqM", parseFloat(e.target.value) || undefined)}
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}