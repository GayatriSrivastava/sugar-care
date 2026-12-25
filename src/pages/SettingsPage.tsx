import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Settings, UserPlus, LogOut, Save } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [fullName, setFullName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [fastingMin, setFastingMin] = useState('80');
  const [fastingMax, setFastingMax] = useState('130');
  const [postMin, setPostMin] = useState('90');
  const [postMax, setPostMax] = useState('180');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setTimezone(profile.timezone || 'Asia/Kolkata');
      setFastingMin(String(profile.target_fasting_min));
      setFastingMax(String(profile.target_fasting_max));
      setPostMin(String(profile.target_post_meal_min));
      setPostMax(String(profile.target_post_meal_max));
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        timezone,
        target_fasting_min: Number(fastingMin) || 80,
        target_fasting_max: Number(fastingMax) || 130,
        target_post_meal_min: Number(postMin) || 90,
        target_post_meal_max: Number(postMax) || 180,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);
    await refreshProfile();
    setSavedMsg('Settings saved!');
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="card-surface">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          Settings & Profile
        </h1>
      </div>

      <form onSubmit={handleSave} className="card-surface space-y-4">
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Timezone</label>
          <input
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="pt-2 border-t border-border">
          <h2 className="font-bold text-ink mb-2">Blood Sugar Target Ranges (mg/dL)</h2>
          <p className="text-xs text-muted mb-3">
            Set these according to your treating doctor’s instructions.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted mb-1">Fasting Min</label>
              <input
                type="number"
                value={fastingMin}
                onChange={(e) => setFastingMin(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Fasting Max</label>
              <input
                type="number"
                value={fastingMax}
                onChange={(e) => setFastingMax(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Post-Meal Min</label>
              <input
                type="number"
                value={postMin}
                onChange={(e) => setPostMin(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Post-Meal Max</label>
              <input
                type="number"
                value={postMax}
                onChange={(e) => setPostMax(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
        </div>

        {savedMsg && (
          <div className="p-3 rounded-xl bg-mint text-primary text-sm font-semibold">{savedMsg}</div>
        )}

        <button type="submit" className="btn-primary w-full">
          <Save className="w-5 h-5" />
          Save Settings
        </button>
      </form>

      <div className="card-surface space-y-3">
        <Link to="/family-connect" className="btn-secondary w-full">
          <UserPlus className="w-5 h-5" />
          Family Connection & Invites
        </Link>
        <button onClick={signOut} className="btn-outline w-full text-alert border-alert/30">
          <LogOut className="w-5 h-5" />
          Sign Out
        </button>
      </div>
    </div>
  );
};
