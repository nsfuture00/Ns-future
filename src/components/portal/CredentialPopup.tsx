import React, { useState } from 'react';
import { Check, Copy, KeyRound, MessageCircle, X } from 'lucide-react';
import { INSTITUTE_CONFIG } from '../../config/instituteConfig';

interface CredentialPopupProps {
  title: string;
  roleLabel: 'Student' | 'Teacher';
  name: string;
  loginId: string;
  password: string;
  phone?: string;
  extraDetail?: string;
  mustChangePassword?: boolean;
  onClose: () => void;
}

export const CredentialPopup: React.FC<CredentialPopupProps> = ({
  title,
  roleLabel,
  name,
  loginId,
  password,
  phone,
  extraDetail,
  mustChangePassword = false,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const shareMessage = [
    `Welcome to ${INSTITUTE_CONFIG.name}!`,
    `${roleLabel} Name: ${name}`,
    extraDetail ? extraDetail : null,
    `Fixed Login ID: ${loginId}`,
    `${mustChangePassword ? 'Temporary Password' : 'Password'}: ${password}`,
    `Login Link: ${window.location.origin}/login`,
    mustChangePassword
      ? `Please change your password on first login.`
      : `Sign in directly with your Fixed ID and Password (no Gmail or phone needed).`,
  ]
    .filter(Boolean)
    .join('\n');

  const cleanPhone = (phone || '').replace(/\D/g, '');
  const whatsappTarget =
    cleanPhone.length === 10
      ? `91${cleanPhone}`
      : cleanPhone.length >= 11
      ? cleanPhone
      : INSTITUTE_CONFIG.whatsappNumber;

  const whatsappShareUrl = `https://wa.me/${whatsappTarget}?text=${encodeURIComponent(shareMessage)}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareMessage);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0D1B2A]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#E5E1D8] rounded-2xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] text-[#1E3A8A] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">{title}</h3>
              <p className="text-xs text-[#64748B]">Save or share this Fixed ID & Password now</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-4 space-y-3 text-sm mb-5">
          <div>
            <p className="text-xs text-[#64748B]">{roleLabel} Name</p>
            <p className="font-semibold text-[#0F172A]">{name}</p>
          </div>
          {extraDetail && (
            <div>
              <p className="text-xs text-[#64748B]">Assignment</p>
              <p className="font-medium text-[#334155]">{extraDetail}</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E5E1D8]">
            <div>
              <p className="text-xs text-[#64748B]">Fixed Login ID</p>
              <p className="font-mono font-bold text-[#1E3A8A] select-all">{loginId}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">
                {mustChangePassword ? 'Temp Password' : 'Password'}
              </p>
              <p className="font-mono font-bold text-[#EA580C] select-all">{password}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D8D2C5] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#FAF8F5] cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857]"
          >
            <MessageCircle className="w-4 h-4" />
            Share on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};
