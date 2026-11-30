import React from 'react';
import { AlertCircle, Key, ExternalLink } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const ConfigNotice: React.FC = () => {
  const { isConfigured, configStatus } = useAuth();

  if (isConfigured) return null;

  return (
    <div className="mb-6 rounded-2xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-left shadow-lg backdrop-blur-md">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-yellow-400 mt-0.5 shrink-0" />
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-yellow-300">
            Supabase Configuration Required
          </h4>
          <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
            Real authentication and database operations require active Supabase credentials. Missing:
          </p>
          <ul className="mt-1.5 space-y-1 text-xs font-mono text-yellow-200/90 list-disc list-inside">
            {configStatus.missingKeys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-zinc-400 leading-relaxed">
            Create or populate <code className="text-white bg-black/40 px-1.5 py-0.5 rounded">.env</code> with your keys from <strong className="text-zinc-200">Supabase Dashboard &gt; Project Settings &gt; API</strong> and execute the SQL migrations in <code className="text-white bg-black/40 px-1.5 py-0.5 rounded">supabase/migrations/</code>.
          </p>
        </div>
      </div>
    </div>
  );
};
