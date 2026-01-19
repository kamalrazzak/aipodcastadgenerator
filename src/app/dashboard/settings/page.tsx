'use client';

import { useState } from 'react';
import { Header } from '@/components/dashboard';
import {
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
} from '@/components/ui';
import { Save, Key, Zap, AlertTriangle } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    qaThreshold: '85',
    maxIterations: '5',
    demoMode: process.env.NEXT_PUBLIC_DEMO_MODE === 'true',
  });

  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    // In a real app, this would save to the backend
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="min-h-screen">
      <Header title="Settings" description="Configure your ad generator" showNewProject={false} />

      <div className="p-6 max-w-3xl space-y-6">
        {/* API Configuration */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-neon-cyan" />
              <CardTitle>API Configuration</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <div>
                <p className="font-medium">OpenAI API</p>
                <p className="text-sm text-muted-foreground">GPT-4, Vision</p>
              </div>
              <Badge variant="green">Connected</Badge>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <div>
                <p className="font-medium">Google AI API</p>
                <p className="text-sm text-muted-foreground">Gemini, Veo</p>
              </div>
              <Badge variant="green">Connected</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              API keys are configured via environment variables. See .env.example for details.
            </p>
          </CardContent>
        </Card>

        {/* Generation Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-neon-magenta" />
              <CardTitle>Generation Settings</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="QA Threshold (0-100)"
              type="number"
              min="0"
              max="100"
              value={settings.qaThreshold}
              onChange={(e) => setSettings({ ...settings, qaThreshold: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Ads must score above this threshold to be considered complete. Higher values
              produce more polished output but require more iterations.
            </p>

            <Input
              label="Max Iterations"
              type="number"
              min="1"
              max="10"
              value={settings.maxIterations}
              onChange={(e) => setSettings({ ...settings, maxIterations: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Maximum number of refinement cycles before accepting the best result.
            </p>
          </CardContent>
        </Card>

        {/* Demo Mode */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-neon-orange" />
              <CardTitle>Demo Mode</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Use Mock Providers</p>
                <p className="text-sm text-muted-foreground">
                  Enable to test without making API calls
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.demoMode}
                  onChange={(e) => setSettings({ ...settings, demoMode: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-neon-cyan/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-neon-cyan" />
              </label>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Demo mode uses realistic mock responses instead of real AI providers. Useful for
              development and testing.
            </p>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex items-center gap-4">
          <Button onClick={handleSave}>
            <Save className="w-4 h-4 mr-2" />
            Save Settings
          </Button>
          {saved && (
            <span className="text-sm text-neon-green">Settings saved successfully!</span>
          )}
        </div>
      </div>
    </div>
  );
}
