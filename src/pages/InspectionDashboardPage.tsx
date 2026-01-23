import React, { useMemo, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// Type for the component node.
type ComponentNode = {
  name: "Section" | "Checkbox" | "TextArea" | "ImageUpload" | "TextField";
  options?: Record<string, any>;
  children?: ComponentNode[];
};

type TabConfig = {
  label: string;
  content: ComponentNode[];
};

type InspectionSchema = {
  name: string;
  components: Array<{
    name: "Tabs";
    options: { tabs: TabConfig[] };
  }>;
};

const inspectionSchema: InspectionSchema = {
  name: "Inspection Dashboard",
  components: [
    {
      name: "Tabs",
      options: {
        tabs: [
          {
            label: "Morning Checks",
            content: [
              {
                name: "Section",
                options: { title: "Driver / Cleaner Update" },
                children: [
                  { name: "Checkbox", options: { label: "All Drivers" } },
                  { name: "Checkbox", options: { label: "All Helpers" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Vehicle Exterior Damage" },
                children: [
                  { name: "TextArea", options: { placeholder: "Enter each damage point in a new line" } },
                  { name: "ImageUpload", options: { label: "Upload Damage Images" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Vehicle Interior Damage" },
                children: [
                  { name: "TextArea", options: { placeholder: "Enter interior damages" } },
                  { name: "ImageUpload", options: { label: "Upload Interior Images" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Driver Complaints" },
                children: [
                  { name: "TextArea", options: { placeholder: "List driver complaints" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Odometer Reading" },
                children: [
                  { name: "TextField", options: { placeholder: "Enter odometer value" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Missing Complaints (Blankets, Pillows)" },
                children: [
                  { name: "TextArea", options: { placeholder: "Enter missing items" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Tools" },
                children: [
                  { name: "Checkbox", options: { label: "All Tools Available" } },
                  { name: "TextArea", options: { placeholder: "If missing, specify here" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Stepney" },
                children: [
                  { name: "Checkbox", options: { label: "Stepney Checked" } },
                ],
              },
              {
                name: "Section",
                options: { title: "AC Belt / Mesh Cleaning" },
                children: [
                  { name: "Checkbox", options: { label: "Checked & Cleaned" } },
                  { name: "TextArea", options: { placeholder: "Remarks" } },
                ],
              },
            ],
          },
          {
            label: "Evening Checks",
            content: [
              {
                name: "Section",
                options: { title: "Driver / Cleaner Update" },
                children: [
                  { name: "Checkbox", options: { label: "All Drivers" } },
                  { name: "Checkbox", options: { label: "All Helpers" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Cleanliness (Exterior + Interior)" },
                children: [
                  { name: "Checkbox", options: { label: "Exterior Clean" } },
                  { name: "Checkbox", options: { label: "Interior Clean" } },
                  { name: "ImageUpload", options: { label: "Upload Cleaning Proof" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Water Bottle" },
                children: [
                  { name: "Checkbox", options: { label: "Available" } },
                ],
              },
              {
                name: "Section",
                options: { title: "AdBlue Check" },
                children: [
                  { name: "TextField", options: { placeholder: "Enter AdBlue Level" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Stepney" },
                children: [
                  { name: "Checkbox", options: { label: "Stepney Checked" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Tools" },
                children: [
                  { name: "Checkbox", options: { label: "All Tools Available" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Washroom Water Level" },
                children: [
                  { name: "Checkbox", options: { label: "Adequate Water Level" } },
                  { name: "TextArea", options: { placeholder: "Remarks if low" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Blankets, Pillows, Covers" },
                children: [
                  { name: "TextArea", options: { placeholder: "List missing items" } },
                ],
              },
              {
                name: "Section",
                options: { title: "Miscellaneous" },
                children: [
                  { name: "TextArea", options: { placeholder: "Other issues" } },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
};

function keyFor(tab: string, section: string, node: ComponentNode, idx: number) {
  return `${tab}::${section}::${node.name}::${idx}`;
}

import { useLocation } from "react-router-dom";

export default function InspectionDashboardPage() {
  const tabs = useMemo(() => inspectionSchema.components[0].options.tabs, []);
  const location = useLocation();
  // Check location.state for 'tab' or query param 'tab'
  const initialTab = location.state?.tab || new URLSearchParams(location.search).get('tab') || tabs[0]?.label || "tab-0";

  // Filter tabs if a specific tab is requested via state/search (and it exists)
  const visibleTabs = useMemo(() => {
    const requested = location.state?.tab || new URLSearchParams(location.search).get('tab');
    if (requested) {
      const found = tabs.find(t => t.label === requested);
      if (found) return [found];
    }
    return tabs;
  }, [tabs, location.state, location.search]);

  const [values, setValues] = useState<Record<string, any>>({});

  const handleChange = (k: string, v: any) => setValues((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{inspectionSchema.name}</h1>
        <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => console.log("inspection.submit", values)}>
          Save Checklist
        </Button>
      </div>

      <Tabs defaultValue={initialTab} key={initialTab} className="space-y-6">
        <TabsList className="mb-6 border-b border-gray-200 flex gap-8 bg-transparent px-0">
          {tabs.map((t) => (
            <TabsTrigger
              key={t.label}
              value={t.label}
              className="pb-3 px-0 text-base font-semibold rounded-none border-b-2 transition-all border-transparent text-muted-foreground 
               data-[state=active]:border-blue-600 hover:text-blue-700"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>



        {visibleTabs.map((t) => (
          <TabsContent key={t.label} value={t.label}>
            <div className="grid gap-4">
              {t.content.map((section, sIdx) => (
                <Card key={`${t.label}-${sIdx}`}>
                  <CardHeader>
                    <CardTitle className="text-lg">{section.options?.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-4">
                      {section.children?.map((node, i) => {
                        const k = keyFor(t.label, section.options?.title ?? `section-${sIdx}`, node, i);
                        if (node.name === "Checkbox") {
                          const checked = Boolean(values[k]);
                          return (
                            <div key={k} className="flex items-center space-x-2">
                              <Checkbox id={k} checked={checked} onCheckedChange={(v) => handleChange(k, Boolean(v))} />
                              <Label htmlFor={k}>{node.options?.label}</Label>
                            </div>
                          );
                        }
                        if (node.name === "TextArea") {
                          return (
                            <div key={k} className="grid gap-2">
                              {node.options?.label && <Label htmlFor={k}>{node.options.label}</Label>}
                              <Textarea
                                id={k}
                                placeholder={node.options?.placeholder || ""}
                                value={values[k] ?? ""}
                                onChange={(e) => handleChange(k, e.target.value)}
                              />
                            </div>
                          );
                        }
                        if (node.name === "TextField") {
                          return (
                            <div key={k} className="grid gap-2">
                              {node.options?.label && <Label htmlFor={k}>{node.options.label}</Label>}
                              <Input
                                id={k}
                                placeholder={node.options?.placeholder || ""}
                                value={values[k] ?? ""}
                                onChange={(e) => handleChange(k, e.target.value)}
                              />
                            </div>
                          );
                        }
                        if (node.name === "ImageUpload") {
                          const files: File[] = values[k] || [];
                          return (
                            <div key={k} className="grid gap-2">
                              <Label htmlFor={k}>{node.options?.label || "Upload Images"}</Label>
                              <Input
                                id={k}
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) => handleChange(k, e.target.files ? Array.from(e.target.files) : [])}
                              />
                              {files.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-1 text-sm text-muted-foreground">
                                  {files.map((f, idx) => (
                                    <span key={`${k}-f-${idx}`} className="rounded bg-muted px-2 py-1">
                                      {f.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div >
  );
}