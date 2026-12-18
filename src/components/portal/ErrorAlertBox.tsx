import React from 'react';
import { ExternalLink, KeyRound } from 'lucide-react';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../../lib/firebase';

interface ErrorAlertBoxProps {
  message: string;
  compact?: boolean;
}

export const ErrorAlertBox: React.FC<ErrorAlertBoxProps> = ({ message, compact = false }) => {
  if (!message) return null;

  const isAuthProviderDisabled =
    message.includes('Email/Password') || message.includes('operation-not-allowed');

  if (isAuthProviderDisabled) {
    return (
      <div
        className={`rounded-xl bg-amber-50 border border-amber-300 text-amber-950 ${
          compact ? 'p-3.5 text-xs' : 'p-4 text-sm'
        } space-y-2.5`}
      >
        <div className="flex items-start gap-2 font-bold text-amber-900">
          <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>One-Time Firebase Setup Needed for Fixed ID + Password</span>
        </div>
        <p className="text-amber-900/90 leading-relaxed">
          Students still log in using only your Fixed ID & Password (no Gmail or phone needed),
          but Firebase requires <strong>Email/Password</strong> enabled once in your project:
        </p>
        <ol className="list-decimal list-inside space-y-1 text-amber-900/90">
          <li>Click the button below to open Firebase Authentication Providers.</li>
          <li>
            Click <strong>Add new provider</strong> → <strong>Email/Password</strong>.
          </li>
          <li>
            Turn <strong>Enable</strong> ON, click <strong>Save</strong>, then retry creating the
            account.
          </li>
        </ol>
        <div className="pt-1">
          <a
            href={FIREBASE_AUTH_PROVIDERS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] transition-colors"
          >
            Open Firebase Auth Settings
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl bg-rose-50 border border-rose-200 text-rose-700 ${
        compact ? 'p-3 text-xs leading-relaxed' : 'p-4 text-sm'
      }`}
    >
      {message}
    </div>
  );
};
