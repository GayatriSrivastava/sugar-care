import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { FamilyConnection } from '../types/database';
import { UserPlus, Copy, Check, Link2, ShieldCheck } from 'lucide-react';

export const FamilyConnectPage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [relationship, setRelationship] = useState('Son / Daughter');
  const [myInvites, setMyInvites] = useState<FamilyConnection[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('family_connections')
      .select('*, family_member:profiles!family_connections_family_member_id_fkey(full_name, role)')
      .eq('patient_id', user.id)
      .order('created_at', { ascending: false });
    setMyInvites((data || []) as FamilyConnection[]);
  }, [user]);

  useEffect(() => {
    if (profile?.role === 'patient') {
      loadInvites();
    }
  }, [profile, loadInvites]);

  const generateInvite = async () => {
    if (!user) return;
    setError(null);
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const { error: err } = await supabase.from('family_connections').insert({
      patient_id: user.id,
      invite_code: code,
      relationship: relationship.trim() || 'Family Member',
      status: 'pending',
    });
    if (err) {
      setError(err.message);
    } else {
      setStatusMsg(`Invite code ${code} created! Share it with your family member.`);
      loadInvites();
    }
  };

  const acceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !inviteCode.trim()) return;
    setError(null);
    setStatusMsg(null);

    const { data: found, error: findErr } = await supabase
      .from('family_connections')
      .select('*')
      .eq('invite_code', inviteCode.trim().toUpperCase())
      .eq('status', 'pending')
      .single();

    if (findErr || !found) {
      setError('Invalid or already used invite code.');
      return;
    }

    const { error: updErr } = await supabase
      .from('family_connections')
      .update({
        family_member_id: user.id,
        status: 'accepted',
        updated_at: new Date().toISOString(),
      })
      .eq('id', found.id);

    if (updErr) {
      setError(updErr.message);
    } else {
      setStatusMsg('Connected! You can now view your father’s health dashboard.');
      setInviteCode('');
      await refreshProfile();
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="card-surface">
        <div className="flex items-center gap-3 mb-2">
          <ShieldCheck className="w-6 h-6 text-primary" />
          <h2 className="text-xl font-bold text-ink">Family Connection</h2>
        </div>
        <p className="text-base text-muted">
          Patient health records are private. Only invited family members can view them.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-alert/30 text-alert font-medium">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-4 rounded-xl bg-mint border border-primary/20 text-primary font-medium">
          {statusMsg}
        </div>
      )}

      {profile?.role === 'patient' ? (
        <div className="card-surface space-y-4">
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Invite a Family Member
          </h3>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Relationship</label>
            <input
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="e.g. Son, Daughter, Spouse"
              className="input-field"
            />
          </div>
          <button onClick={generateInvite} className="btn-primary w-full">
            Generate Secure Invite Code
          </button>

          {myInvites.length > 0 && (
            <div className="pt-4 border-t border-border space-y-3">
              <h4 className="font-semibold text-ink">Your Family Invites</h4>
              {myInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-surface border border-border"
                >
                  <div>
                    <div className="font-bold text-ink tracking-wider">{inv.invite_code}</div>
                    <div className="text-sm text-muted">
                      {inv.relationship} •{' '}
                      <span className={inv.status === 'accepted' ? 'text-success font-semibold' : 'text-amber font-semibold'}>
                        {inv.status}
                      </span>
                      {inv.family_member?.full_name ? ` (${inv.family_member.full_name})` : ''}
                    </div>
                  </div>
                  <button
                    onClick={() => copyCode(inv.invite_code)}
                    className="btn-outline px-3 py-2 min-h-[40px] text-sm"
                  >
                    {copied === inv.invite_code ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                    {copied === inv.invite_code ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={acceptInvite} className="card-surface space-y-4">
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <Link2 className="w-5 h-5 text-primary" />
            Enter Invite Code from Father
          </h3>
          <p className="text-sm text-muted">
            Ask your father to generate an invite code from his SugarCare Settings or Family tab.
          </p>
          <input
            type="text"
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            placeholder="e.g. A1B2C3"
            className="input-field uppercase tracking-widest font-bold text-center text-xl"
          />
          <button type="submit" className="btn-primary w-full">
            Connect to Patient Account
          </button>
        </form>
      )}
    </div>
  );
};
