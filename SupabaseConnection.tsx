import React, { useState, useEffect } from 'react';
import { Database, CheckCircle2, AlertCircle, Copy, Check, Server, ArrowRight, RefreshCw, Sliders, Play } from 'lucide-react';

interface SupabaseStatus {
  isConfigured: boolean;
  isConnected: boolean;
  isMirroringEnabled: boolean;
  connectionError: string | null;
  activeUrl: string;
  activeAnonKey: string;
  source: 'runtime' | 'environment';
  availableTables: string[];
}

interface SupabaseConnectionProps {
  theme: 'light' | 'dark';
}

export default function SupabaseConnection({ theme }: SupabaseConnectionProps) {
  // Credentials input state
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  
  // Status state
  const [status, setStatus] = useState<SupabaseStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; schemaAlert?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'manager' | 'sql_helper'>('manager');

  // Sync state
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncResponse, setSyncResponse] = useState<any>(null);

  // Fetch status on mount
  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/supabase/status');
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      console.error('Error fetching Supabase status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Handle connection test
  const handleTestConnection = async (save: boolean) => {
    if (!url || !anonKey) return;
    setTestLoading(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/supabase/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, anonKey, save })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult({ success: true, message: data.message, schemaAlert: data.schemaAlert });
        fetchStatus();
      } else {
        setTestResult({ success: false, message: data.error || 'Failed to connect' });
      }
    } catch (err) {
      setTestResult({ success: false, message: 'Server connection timeout or network issue.' });
    } finally {
      setTestLoading(false);
    }
  };

  // Toggle mirroring
  const handleToggleMirroring = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/supabase/toggle-mirror', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      });
      if (res.ok) {
        fetchStatus();
      }
    } catch (err) {
      console.error('Failed to toggle mirroring:', err);
    }
  };

  // Sync existing data
  const handleMigrateData = async () => {
    setSyncLoading(true);
    setSyncResponse(null);
    try {
      const res = await fetch('/api/supabase/sync-all', { method: 'POST' });
      const data = await res.json();
      setSyncResponse(data);
      fetchStatus();
    } catch (err) {
      setSyncResponse({ success: false, message: 'Network or timeout error migrating data.' });
    } finally {
      setSyncLoading(false);
    }
  };

  const sqlScript = `-- SQL Schema Setup for BumpSure Supabase Integration
-- Run this script in your Supabase SQL Editor!

-- 0. App State Table (REQUIRED) - this is the app's actual primary database.
-- All app data (profiles, logs, chats, etc.) is stored as one JSON blob here
-- so the app works correctly on serverless hosts like Vercel.
CREATE TABLE IF NOT EXISTS public.app_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read/write access for demo" ON public.app_state FOR ALL USING (true) WITH CHECK (true);

-- The tables below are OPTIONAL. They are used only by the "Sync Now" mirror
-- button, which copies a readable, per-table view of your data into normal
-- Supabase tables (handy for browsing in the Supabase Table Editor). The app
-- does not read from these tables - table 0 above is the source of truth.

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  country_code TEXT,
  state TEXT,
  city TEXT,
  pregnancy_week INTEGER,
  due_date TEXT,
  partner_code TEXT,
  medical_history JSONB DEFAULT '{}'::jsonb,
  preferred_language TEXT DEFAULT 'English',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Emergency Contacts Table
CREATE TABLE IF NOT EXISTS public.emergency_contacts (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_type TEXT,
  name TEXT,
  email TEXT,
  phone_number TEXT,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Health Logs Table
CREATE TABLE IF NOT EXISTS public.health_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  log_type TEXT NOT NULL,
  value TEXT NOT NULL,
  notes TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Kick Patterns Table
CREATE TABLE IF NOT EXISTS public.kick_patterns (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  session_start TIMESTAMPTZ NOT NULL,
  session_end TIMESTAMPTZ NOT NULL,
  total_kicks INTEGER NOT NULL,
  average_interval INTEGER DEFAULT 0,
  alert_triggered BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Community Stories Table
CREATE TABLE IF NOT EXISTS public.community_stories (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  display_name TEXT,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT false,
  likes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Support Tickets Table
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  category TEXT,
  subject TEXT,
  description TEXT,
  status TEXT DEFAULT 'Open',
  priority TEXT DEFAULT 'Medium',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Wearable Syncs Table
CREATE TABLE IF NOT EXISTS public.wearable_syncs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  device_name TEXT,
  steps INTEGER,
  heart_rate_avg INTEGER,
  sleep_hours_total NUMERIC,
  synced_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kick_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wearable_syncs ENABLE ROW LEVEL SECURITY;

-- Permissive policies for demo sandbox access
CREATE POLICY "Allow public read/write access for demo" ON public.profiles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.emergency_contacts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.health_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.kick_patterns FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.community_stories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.support_tickets FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write access for demo" ON public.wearable_syncs FOR ALL USING (true) WITH CHECK (true);`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sqlScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div id="supabase-connection-suite" className={`p-5 rounded-2xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-sm'} space-y-4`}>
      {/* HEADER */}
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <h3 className="font-bold text-sm text-rose-500 flex items-center space-x-2">
            <Database className="w-4 h-4 text-emerald-500" />
            <span>Supabase Cloud Integration Hub</span>
          </h3>
          <p className="text-[11px] text-zinc-500">
            Ditch local database JSON simulation and sync your BumpSure dashboard data to a real production-ready Supabase cloud project!
          </p>
        </div>
        <button
          onClick={fetchStatus}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-950 transition text-zinc-500"
          title="Refresh Status"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-rose-500' : ''}`} />
        </button>
      </div>

      {/* TABS */}
      <div className="flex border-b border-slate-100 dark:border-zinc-800 text-xs">
        <button
          onClick={() => setActiveTab('manager')}
          className={`pb-2 px-3 font-semibold border-b-2 transition ${activeTab === 'manager' ? 'border-rose-500 text-rose-500' : 'border-transparent text-zinc-400'}`}
        >
          Connection Manager
        </button>
        <button
          onClick={() => setActiveTab('sql_helper')}
          className={`pb-2 px-3 font-semibold border-b-2 transition ${activeTab === 'sql_helper' ? 'border-rose-500 text-rose-500' : 'border-transparent text-zinc-400'}`}
        >
          SQL Schema Helper
        </button>
      </div>

      {activeTab === 'manager' ? (
        <div className="space-y-4">
          {/* CURRENT CONNECTION STATE */}
          {status && (
            <div className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${status.isConnected ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-rose-500/5 border-rose-500/15'}`}>
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2">
                  <span className="font-bold">Connection Status:</span>
                  {status.isConnected ? (
                    <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>LIVE CONNECTED</span>
                    </span>
                  ) : (
                    <span className="flex items-center space-x-1 text-rose-600 dark:text-rose-400 font-bold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>DISCONNECTED</span>
                    </span>
                  )}
                </div>

                {status.isConfigured && (
                  <div className="space-y-1 text-[11px] text-zinc-500 font-mono">
                    <p>Endpoint: <span className="text-zinc-700 dark:text-zinc-300">{status.activeUrl}</span></p>
                    <p>Key Mask: <span className="text-zinc-700 dark:text-zinc-300">{status.activeAnonKey}</span></p>
                    <p>Source: <span className="text-zinc-700 dark:text-zinc-300 uppercase font-bold text-[9px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">{status.source}</span></p>
                  </div>
                )}

                {status.connectionError && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center space-x-1 mt-1 bg-amber-500/10 p-1.5 rounded-lg border border-amber-500/20">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Diagnostics: {status.connectionError}</span>
                  </p>
                )}
              </div>

              {status.isConnected && (
                <div className="flex flex-col gap-2 shrink-0 md:text-right">
                  <label className="flex items-center space-x-2 md:justify-end cursor-pointer">
                    <input
                      type="checkbox"
                      checked={status.isMirroringEnabled}
                      onChange={(e) => handleToggleMirroring(e.target.checked)}
                      className="rounded text-rose-500 focus:ring-rose-500 w-3.5 h-3.5"
                    />
                    <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">Dual-Write Mirroring</span>
                  </label>
                  <span className="text-[9px] text-zinc-400">Syncs sandbox changes to Supabase in real-time</span>
                </div>
              )}
            </div>
          )}

          {/* DYNAMIC CONNECTION FORM */}
          <div className="space-y-3 p-4 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800">
            <h4 className="font-bold text-xs text-slate-800 dark:text-zinc-200 flex items-center space-x-1.5">
              <Server className="w-3.5 h-3.5 text-rose-500" />
              <span>Connect Dynamic Credentials</span>
            </h4>
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              Want to connect right away without modifying the environment file? Input your public API details below to set up a session-secured sandbox pipeline:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 mb-1">SUPABASE URL</label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="e.g., https://yourproject.supabase.co"
                  className={`w-full p-2 text-xs rounded-lg border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-white border-slate-200'}`}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 mb-1">SUPABASE ANON KEY</label>
                <input
                  type="password"
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="Paste anon public key..."
                  className={`w-full p-2 text-xs rounded-lg border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-white' : 'bg-white border-slate-200'}`}
                />
              </div>
            </div>

            <div className="flex space-x-2 pt-2">
              <button
                type="button"
                disabled={testLoading || !url || !anonKey}
                onClick={() => handleTestConnection(false)}
                className="px-3.5 py-1.5 rounded-lg border text-xs font-bold hover:bg-slate-100 dark:hover:bg-zinc-900 transition disabled:opacity-50"
              >
                {testLoading ? 'Testing...' : 'Test Connection'}
              </button>
              <button
                type="button"
                disabled={testLoading || !url || !anonKey}
                onClick={() => handleTestConnection(true)}
                className="flex-1 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition flex items-center justify-center space-x-1 disabled:opacity-50"
              >
                <span>Save & Connect Project</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {testResult && (
              <div className={`p-3 rounded-lg border text-xs flex items-start space-x-2 ${testResult.success ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-800 dark:text-emerald-300' : 'bg-rose-500/5 border-rose-500/10 text-rose-800 dark:text-rose-300'}`}>
                {testResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />}
                <div className="space-y-0.5">
                  <p className="font-bold">{testResult.message}</p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">{testResult.details || (testResult.success ? 'Live connection synced and ready!' : 'Please check your inputs and try again.')}</p>
                </div>
              </div>
            )}
          </div>

          {/* BACKUP / SYNC UTILITIES */}
          {status?.isConnected && (
            <div className="p-4 rounded-xl border border-rose-500/10 bg-rose-500/5 space-y-3">
              <div className="flex justify-between items-start">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-xs text-rose-500 flex items-center space-x-1.5">
                    <Sliders className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Data Migration & Cloud Backup</span>
                  </h4>
                  <p className="text-[10px] text-zinc-500">
                    Sync and mirror existing database entries from local sandbox JSON storage into your cloud Supabase.
                  </p>
                </div>
                <button
                  onClick={handleMigrateData}
                  disabled={syncLoading}
                  className="px-3.5 py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-lg transition flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
                  <span>Start Full Migration</span>
                </button>
              </div>

              {syncResponse && (
                <div className={`p-3 rounded-lg border text-[11px] leading-relaxed space-y-2 ${syncResponse.success ? 'bg-emerald-500/5 border-emerald-500/10' : 'bg-rose-500/5 border-rose-500/10'}`}>
                  <p className={`font-bold ${syncResponse.success ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {syncResponse.message}
                  </p>
                  {syncResponse.results && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                      {Object.entries(syncResponse.results).map(([table, details]: [string, any]) => (
                        <div key={table} className="p-1.5 bg-white/40 dark:bg-zinc-900/40 rounded border border-zinc-200/50 dark:border-zinc-800 font-mono text-[9px]">
                          <span className="block font-bold text-zinc-600 dark:text-zinc-300">{table}:</span>
                          <span className={details.status === 'success' ? 'text-emerald-500 font-bold' : details.status === 'skipped' ? 'text-zinc-400' : 'text-rose-500 font-bold'}>
                            {details.status.toUpperCase()} {details.count ? `(${details.count} records)` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            In order for BumpSure to push data to your Supabase project, you must set up the proper tables and RLS permissions in your Supabase SQL editor. Copy and execute the clean DDL script below:
          </p>

          <div className="relative">
            <pre className="p-3 rounded-lg bg-zinc-950 text-[10px] text-zinc-300 font-mono overflow-x-auto max-h-60 border border-zinc-800 leading-relaxed select-all whitespace-pre-wrap">
              {sqlScript}
            </pre>
            <button
              onClick={copyToClipboard}
              className="absolute top-2 right-2 p-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white rounded-lg transition flex items-center space-x-1 text-[10px]"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy SQL</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl flex items-start space-x-2 text-xs text-amber-800 dark:text-amber-400">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <strong className="block font-bold">Why are Row Level Security (RLS) policies needed?</strong>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                By default, Supabase secures tables from public anonymous access. The permissive policies included in this script allow seamless reading and writing for development and sandbox testing purposes.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
