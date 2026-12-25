import React, { useState } from 'react';
import { Bell, Volume2, Info, CheckCircle2 } from 'lucide-react';
import {
  isNotificationSupported,
  requestNotificationPermission,
  playGentleChime,
  showBrowserNotification,
} from '../lib/notifications';

export const RemindersPage: React.FC = () => {
  const [permission, setPermission] = useState<NotificationPermission>(
    isNotificationSupported() ? Notification.permission : 'denied'
  );

  const handleEnable = async () => {
    const res = await requestNotificationPermission();
    setPermission(res);
  };

  const handleTest = async () => {
    playGentleChime();
    await showBrowserNotification(
      'SugarCare Test Reminder',
      'Your reminders and gentle chime are working!'
    );
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="card-surface space-y-3">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <Bell className="w-6 h-6 text-primary" />
          Reminder Center
        </h1>
        <p className="text-sm text-muted">
          Manage browser notifications and gentle reminder chimes for meals, medicines, and blood sugar checks.
        </p>

        <div className="p-4 rounded-xl bg-surface border border-border flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-ink">Browser Notification Status</div>
            <div className="text-sm text-muted capitalize">{permission}</div>
          </div>
          {permission === 'granted' ? (
            <span className="inline-flex items-center gap-1.5 text-success font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" /> Enabled
            </span>
          ) : (
            <button onClick={handleEnable} className="btn-primary">
              Enable Notifications
            </button>
          )}
        </div>

        <button onClick={handleTest} className="btn-secondary w-full">
          <Volume2 className="w-5 h-5" />
          Test Reminder & Gentle Chime
        </button>
      </div>

      <div className="card-surface bg-mint/40 border-primary/20 space-y-2">
        <div className="flex items-center gap-2 font-bold text-primary">
          <Info className="w-5 h-5" />
          Important Note About Background Alarms
        </div>
        <p className="text-sm text-ink leading-relaxed">
          Browser notifications require permission and may behave differently when the app is completely closed depending on your phone’s operating system and battery-saving settings. When SugarCare is open or installed as a PWA, in-app reminders and chimes will alert you directly.
        </p>
      </div>
    </div>
  );
};
