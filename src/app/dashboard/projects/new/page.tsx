'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/dashboard';
import { Button, Input, Textarea, Select, Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { ArrowRight, Sparkles, FileText, Wand2 } from 'lucide-react';

const emotionOptions = [
  { value: 'TRUST', label: 'Trust - Build confidence and reliability' },
  { value: 'URGENCY', label: 'Urgency - Create time-sensitive desire' },
  { value: 'CURIOSITY', label: 'Curiosity - Spark interest and intrigue' },
  { value: 'RELIEF', label: 'Relief - Solve a painful problem' },
  { value: 'EXCITEMENT', label: 'Excitement - Generate enthusiasm' },
];

const lengthOptions = [
  { value: 'THIRTY_SEC', label: '30 seconds - Quick and punchy' },
  { value: 'FORTY_FIVE_SEC', label: '45 seconds - Balanced story' },
  { value: 'SIXTY_SEC', label: '60 seconds - Full narrative' },
];

const styleOptions = [
  { value: 'HOST_READ', label: 'Host-Read - Personal recommendation style' },
  { value: 'PRODUCED', label: 'Produced - Polished, professional' },
];

type ScriptMode = 'generate' | 'custom';

export default function NewProjectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scriptMode, setScriptMode] = useState<ScriptMode>('custom');

  const [formData, setFormData] = useState({
    brand: '',
    product: '',
    offer: '',
    icp: '',
    pricePoint: '',
    primaryObjection: '',
    desiredEmotion: 'TRUST',
    adLength: 'THIRTY_SEC',
    style: 'HOST_READ',
    customScript: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.brand.trim()) newErrors.brand = 'Brand name is required';
    if (!formData.product.trim()) newErrors.product = 'Product name is required';

    if (scriptMode === 'generate') {
      if (!formData.offer.trim()) newErrors.offer = 'Offer description is required';
      if (!formData.icp.trim()) newErrors.icp = 'Target audience is required';
    } else {
      if (!formData.customScript.trim()) newErrors.customScript = 'Script is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setLoading(true);
    try {
      const payload = {
        ...formData,
        scriptMode,
        // If custom script, we don't need all the generation fields
        ...(scriptMode === 'custom' && {
          offer: formData.offer || 'Custom script provided',
          icp: formData.icp || 'Not specified',
        }),
      };

      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create project');
      }

      const { project } = await response.json();
      router.push(`/dashboard/projects/${project.id}`);
    } catch (error) {
      console.error('Failed to create project:', error);
      setErrors({ submit: error instanceof Error ? error.message : 'Failed to create project' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Header title="New Project" description="Create a new podcast ad" showNewProject={false} />

      <div className="p-6 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Script Mode Toggle */}
          <Card>
            <CardHeader>
              <CardTitle>How would you like to create your ad?</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setScriptMode('custom')}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    scriptMode === 'custom'
                      ? 'border-neon-cyan bg-neon-cyan/10'
                      : 'border-border hover:border-white/20'
                  }`}
                >
                  <FileText className={`w-6 h-6 mb-2 ${scriptMode === 'custom' ? 'text-neon-cyan' : 'text-muted-foreground'}`} />
                  <p className="font-medium">Use My Script</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Paste your own script for QA and refinement
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setScriptMode('generate')}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    scriptMode === 'generate'
                      ? 'border-neon-magenta bg-neon-magenta/10'
                      : 'border-border hover:border-white/20'
                  }`}
                >
                  <Wand2 className={`w-6 h-6 mb-2 ${scriptMode === 'generate' ? 'text-neon-magenta' : 'text-muted-foreground'}`} />
                  <p className="font-medium">Generate Script</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    AI creates the script from your brief
                  </p>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Brand & Product */}
          <Card>
            <CardHeader>
              <CardTitle>Brand & Product</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Brand Name"
                name="brand"
                value={formData.brand}
                onChange={handleChange}
                placeholder="e.g., Acme Inc"
                error={errors.brand}
              />
              <Input
                label="Product Name"
                name="product"
                value={formData.product}
                onChange={handleChange}
                placeholder="e.g., Acme Pro Toolkit"
                error={errors.product}
              />
              {scriptMode === 'generate' && (
                <Textarea
                  label="Offer"
                  name="offer"
                  value={formData.offer}
                  onChange={handleChange}
                  placeholder="What's the specific offer? e.g., Get 20% off with code PODCAST"
                  error={errors.offer}
                />
              )}
            </CardContent>
          </Card>

          {/* Custom Script Input */}
          {scriptMode === 'custom' && (
            <Card>
              <CardHeader>
                <CardTitle>Your Script</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  label="Paste your podcast ad script"
                  name="customScript"
                  value={formData.customScript}
                  onChange={handleChange}
                  placeholder="Hey everyone, I want to tell you about something that's genuinely changed my workflow..."
                  error={errors.customScript}
                  className="min-h-[200px] font-mono"
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  {formData.customScript.split(/\s+/).filter(Boolean).length} words
                </p>
              </CardContent>
            </Card>
          )}

          {/* Target Audience - Only for generate mode */}
          {scriptMode === 'generate' && (
            <Card>
              <CardHeader>
                <CardTitle>Target Audience</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  label="Ideal Customer Profile (ICP)"
                  name="icp"
                  value={formData.icp}
                  onChange={handleChange}
                  placeholder="Describe your ideal customer. e.g., Busy professionals aged 25-45 who want to save time on household tasks"
                  error={errors.icp}
                />
                <Input
                  label="Price Point (optional)"
                  name="pricePoint"
                  value={formData.pricePoint}
                  onChange={handleChange}
                  placeholder="e.g., $29/month or $299 one-time"
                />
                <Textarea
                  label="Primary Objection to Overcome (optional)"
                  name="primaryObjection"
                  value={formData.primaryObjection}
                  onChange={handleChange}
                  placeholder="What's the main reason people hesitate? e.g., They think it's too expensive for what it offers"
                />
              </CardContent>
            </Card>
          )}

          {/* Creative Direction */}
          <Card>
            <CardHeader>
              <CardTitle>Creative Direction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select
                label="Desired Emotion"
                name="desiredEmotion"
                value={formData.desiredEmotion}
                onChange={handleChange}
                options={emotionOptions}
              />
              <Select
                label="Ad Length"
                name="adLength"
                value={formData.adLength}
                onChange={handleChange}
                options={lengthOptions}
              />
              <Select
                label="Style"
                name="style"
                value={formData.style}
                onChange={handleChange}
                options={styleOptions}
              />
            </CardContent>
          </Card>

          {/* Submit */}
          {errors.submit && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
              <p className="text-sm text-red-500">{errors.submit}</p>
            </div>
          )}

          <div className="flex items-center gap-4">
            <Button type="submit" loading={loading} size="lg">
              <Sparkles className="w-4 h-4 mr-2" />
              Create Project
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
