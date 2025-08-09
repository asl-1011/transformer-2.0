import { useState } from "react";
import { LoadInput } from "@/components/LoadInput";
import { SystemParameters } from "@/components/SystemParameters";
import { ResultsDisplay } from "@/components/ResultsDisplay";
import { ProjectInfo } from "@/components/ProjectInfo";
import { Toaster } from "@/components/ui/toaster";
import { useToast } from "@/hooks/use-toast";
import { Calculator, Zap } from "lucide-react";
import type { Load, CalculationInputs, Project } from "@/types/schema";
import { downloadPDFReport } from "@/utils/reportGenerator";

const Index = () => {
  const { toast } = useToast();
  const [loads, setLoads] = useState<Load[]>([]);
  const [project, setProject] = useState<Project>({
    name: "",
    date: new Date().toISOString().split('T')[0]
  });
  const [inputs, setInputs] = useState<CalculationInputs>({
    primaryVoltage: 11000,
    secondaryVoltage: 415,
    faultLevelKVA: 250000,
    futureAdditionPercentage: 20
  });

  const handleGenerateReport = () => {
    if (loads.length === 0) {
      toast({
        title: "No loads available",
        description: "Please add some loads before generating a report.",
        variant: "destructive",
      });
      return;
    }

    if (!inputs.primaryVoltage || !inputs.secondaryVoltage || !inputs.faultLevelKVA) {
      toast({
        title: "Missing system parameters",
        description: "Please fill in all required system parameters.",
        variant: "destructive",
      });
      return;
    }

    try {
      downloadPDFReport({
        project,
        loads,
        futureAdditionPercentage: inputs.futureAdditionPercentage,
        areaSqM: inputs.areaSqM,
        unitLoadWPerSqM: inputs.unitLoadWPerSqM,
        primaryVoltage: inputs.primaryVoltage,
        secondaryVoltage: inputs.secondaryVoltage,
        faultLevelKVA: inputs.faultLevelKVA,
      });
      
      toast({
        title: "Report generated successfully",
        description: "Your electrical load calculation report has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Error generating report",
        description: "Please try again or check your data.",
        variant: "destructive",
      });
    }
  };

  const hasValidData = loads.length > 0 && !!inputs.primaryVoltage && !!inputs.secondaryVoltage && !!inputs.faultLevelKVA;

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <div className="bg-gradient-technical text-technical-foreground shadow-technical">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/20 rounded-lg">
              <Calculator className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">Transformer Sizing Calculator</h1>
              <p className="text-technical-foreground/80">Professional electrical transformer selection and protection design</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Input Section */}
          <div className="lg:col-span-1 space-y-6">
            <ProjectInfo 
              project={project}
              onProjectChange={setProject}
              onGenerateReport={handleGenerateReport}
              hasData={hasValidData}
            />
            <SystemParameters 
              inputs={inputs} 
              onInputsChange={setInputs} 
            />
            <LoadInput 
              loads={loads} 
              onLoadsChange={setLoads} 
            />
          </div>

          {/* Results Section */}
          <div className="lg:col-span-2">
            <ResultsDisplay
              loads={loads}
              primaryVoltage={inputs.primaryVoltage}
              secondaryVoltage={inputs.secondaryVoltage}
              faultLevelKVA={inputs.faultLevelKVA}
              futureAdditionPercentage={inputs.futureAdditionPercentage}
              areaSqM={inputs.areaSqM}
              unitLoadWPerSqM={inputs.unitLoadWPerSqM}
            />
          </div>
        </div>
      </div>
      <Toaster />
    </div>
  );
};

export default Index;
