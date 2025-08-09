import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FileText, Download } from "lucide-react";
import type { Project } from "@/types/schema";

interface ProjectInfoProps {
  project: Project;
  onProjectChange: (project: Project) => void;
  onGenerateReport: () => void;
  hasData: boolean;
}

export function ProjectInfo({ project, onProjectChange, onGenerateReport, hasData }: ProjectInfoProps) {
  const handleInputChange = (field: keyof Project, value: string) => {
    onProjectChange({ ...project, [field]: value });
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          Project Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name</Label>
            <Input
              id="projectName"
              value={project.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Enter project name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="projectNumber">Project Number</Label>
            <Input
              id="projectNumber"
              value={project.projectNumber || ''}
              onChange={(e) => handleInputChange('projectNumber', e.target.value)}
              placeholder="Enter project number"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="clientName">Client Name</Label>
            <Input
              id="clientName"
              value={project.clientName || ''}
              onChange={(e) => handleInputChange('clientName', e.target.value)}
              placeholder="Enter client name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="engineer">Engineer</Label>
            <Input
              id="engineer"
              value={project.engineer || ''}
              onChange={(e) => handleInputChange('engineer', e.target.value)}
              placeholder="Enter engineer name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              value={project.location || ''}
              onChange={(e) => handleInputChange('location', e.target.value)}
              placeholder="Enter project location"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={project.date || ''}
              onChange={(e) => handleInputChange('date', e.target.value)}
            />
          </div>
        </div>
        
        <div className="pt-4 border-t">
          <Button 
            onClick={onGenerateReport}
            disabled={!hasData}
            className="w-full"
            variant="default"
          >
            <Download className="h-4 w-4 mr-2" />
            Generate PDF Report
          </Button>
          {!hasData && (
            <p className="text-sm text-muted-foreground text-center mt-2">
              Add loads and system parameters to generate report
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}