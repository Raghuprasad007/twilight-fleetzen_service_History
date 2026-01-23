import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft } from 'lucide-react';
import { createInspectionForm, getInspectionForms, InspectionForm, copyFormDataToNewVersion } from '@/utils/inspectionApi';
import { useAuth } from '@/contexts/AuthContext';

export default function NewInspectionFormPage() {
  const navigate = useNavigate();
  const { opsTeamId } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('none');
  const [saving, setSaving] = useState(false);

  // Fetch existing forms to use as templates
  const { data: existingForms = [] } = useQuery<InspectionForm[]>({ 
    queryKey: ['inspection_forms'], 
    queryFn: getInspectionForms 
  });

  // Filter forms to show only non-archived forms as templates
  const availableTemplates = existingForms.filter(form => form.status !== 'Archived');

  const canSave = title.trim().length > 0 && !saving;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      console.log('🔄 Creating new form:', { title: title.trim(), template });
      
      // Create the new form
      const form = await createInspectionForm({
        name: title.trim(),
        description: description.trim(),
        created_by: opsTeamId || undefined,
      });
      
      console.log('✅ Created new form:', form.form_version_id);
      
      // If a template is selected, copy the template data
      if (template !== 'none') {
        const selectedTemplate = availableTemplates.find(t => t.form_version_id === template);
        if (selectedTemplate) {
          console.log('📋 Copying template data from:', selectedTemplate.form_version_id);
          await copyFormDataToNewVersion(selectedTemplate.form_version_id, form.form_version_id);
          console.log('✅ Template data copied successfully');
        }
      }
      
      navigate(`/inspections/forms/${encodeURIComponent(form.form_version_id)}/builder`);
    } catch (error) {
      console.error('❌ Error creating form:', error);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => navigate('/inspections/forms')}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          
        </Button>
        <h1 className="text-2xl font-semibold">New Inspection Form</h1>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-2">
            <label className="text-sm font-medium">Title <span className="text-red-500">*</span></label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Form title" />
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-medium">Description</label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" />
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-medium">Copy from Template</label>
            <Select value={template} onValueChange={setTemplate}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {availableTemplates.map((form) => (
                  <SelectItem key={form.form_version_id} value={form.form_version_id}>
                    {form.name} (v{form.version}) - {form.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-3 pt-2">
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={!canSave} onClick={handleSave}>Save Inspection Form</Button>
            <Button variant="outline" onClick={() => navigate('/inspections/forms')}>Cancel</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}