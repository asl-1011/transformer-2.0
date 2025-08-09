import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, Zap, Lightbulb, AlertTriangle } from "lucide-react";
import type { Load } from "@/types/schema";

interface LoadInputProps {
  loads: Load[];
  onLoadsChange: (loads: Load[]) => void;
}

const LoadTypeConfig = {
  essential: { label: "Essential", icon: Zap, color: "bg-error" },
  non_essential: { label: "Non-Essential", icon: AlertTriangle, color: "bg-warning" },
  lighting: { label: "Lighting", icon: Lightbulb, color: "bg-accent" }
};

export function LoadInput({ loads, onLoadsChange }: LoadInputProps) {
  const [newLoad, setNewLoad] = useState<Partial<Load>>({
    name: "",
    type: "essential",
    quantity: 1
  });

  const addLoad = () => {
    if (!newLoad.name || (!newLoad.kw && !newLoad.hp)) return;
    
    const load: Load = {
      id: Date.now().toString(),
      name: newLoad.name,
      type: newLoad.type as Load["type"],
      kw: newLoad.kw,
      hp: newLoad.hp,
      quantity: newLoad.quantity || 1
    };
    
    onLoadsChange([...loads, load]);
    setNewLoad({ name: "", type: "essential", quantity: 1 });
  };

  const removeLoad = (id: string) => {
    onLoadsChange(loads.filter(load => load.id !== id));
  };

  const getLoadsByType = (type: Load["type"]) => loads.filter(load => load.type === type);

  const renderLoadSection = (type: Load["type"]) => {
    const typeLoads = getLoadsByType(type);
    const config = LoadTypeConfig[type];
    const Icon = config.icon;
    
    return (
      <div key={type} className="space-y-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <h4 className="font-medium">{config.label}</h4>
          <Badge variant="outline" className="ml-auto">
            {typeLoads.length} loads
          </Badge>
        </div>
        
        <div className="grid gap-2">
          {typeLoads.map((load) => (
            <div
              key={load.id}
              className="flex items-center justify-between p-3 border rounded-lg bg-card/50"
            >
              <div className="flex-1">
                <div className="font-medium">{load.name}</div>
                <div className="text-sm text-muted-foreground">
                  {load.kw ? `${load.kw} kW` : `${load.hp} HP`}
                  {load.quantity && load.quantity > 1 && ` × ${load.quantity}`}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeLoad(load.id)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" />
          Load Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add New Load Form */}
        <div className="grid gap-4 p-4 border rounded-lg bg-gradient-subtle">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="load-name">Load Name</Label>
              <Input
                id="load-name"
                placeholder="e.g. Air Conditioner"
                value={newLoad.name}
                onChange={(e) => setNewLoad({ ...newLoad, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="load-type">Type</Label>
              <Select
                value={newLoad.type}
                onValueChange={(value) => setNewLoad({ ...newLoad, type: value as Load["type"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(LoadTypeConfig).map(([key, config]) => (
                    <SelectItem key={key} value={key}>
                      {config.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="load-kw">Power (kW)</Label>
              <Input
                id="load-kw"
                type="number"
                placeholder="0"
                value={newLoad.kw || ""}
                onChange={(e) => setNewLoad({ 
                  ...newLoad, 
                  kw: e.target.value ? parseFloat(e.target.value) : undefined,
                  hp: undefined
                })}
              />
            </div>
            <div>
              <Label htmlFor="load-hp">Or HP</Label>
              <Input
                id="load-hp"
                type="number"
                placeholder="0"
                value={newLoad.hp || ""}
                onChange={(e) => setNewLoad({ 
                  ...newLoad, 
                  hp: e.target.value ? parseFloat(e.target.value) : undefined,
                  kw: undefined
                })}
              />
            </div>
            <div>
              <Label htmlFor="load-quantity">Quantity</Label>
              <Input
                id="load-quantity"
                type="number"
                min="1"
                value={newLoad.quantity || 1}
                onChange={(e) => setNewLoad({ 
                  ...newLoad, 
                  quantity: parseInt(e.target.value) || 1
                })}
              />
            </div>
          </div>
          
          <Button onClick={addLoad} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Add Load
          </Button>
        </div>

        {/* Existing Loads */}
        <div className="space-y-6">
          {Object.keys(LoadTypeConfig).map((type) => 
            renderLoadSection(type as Load["type"])
          )}
        </div>
      </CardContent>
    </Card>
  );
}
