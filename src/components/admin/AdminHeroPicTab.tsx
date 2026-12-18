import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { INSTITUTE_CONFIG } from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  resetSiteHeroSettings,
  saveSiteHeroSettings,
  uploadHeroPhotoToStorage,
} from '../../services/portalService';
import type { SiteHeroSettings, UserAccount } from '../../types/portal';

const BUILTIN_HERO_PHOTOS = [
  {
    label: 'Default Coaching Classroom',
    url: '/src/assets/images/hero_online_coaching_1796977943401.jpg',
  },
  {
    label: 'Topper Trophy Celebration',
    url: '/src/assets/images/topper_celebration_trophy_1797359444940.jpg',
  },
  {
    label: 'Topper Award Ceremony',
    url: '/src/assets/images/topper_celebration_award_1797359445742.jpg',
  },
  {
    label: 'Science & Physics Classroom',
    url: '/src/assets/images/faculty_physics_science_1796977944193.jpg',
  },
  {
    label: 'Mathematics Live Session',
    url: '/src/assets/images/faculty_mathematics_1796977945222.jpg',
  },
  {
    label: 'English & Humanities Class',
    url: '/src/assets/images/faculty_english_humanities_1796977943848.jpg',
  },
  {
    label: 'Star Achiever Spotlight (Girl)',
    url: '/src/assets/images/topper_student_girl_1796977944273.jpg',
  },
  {
    label: 'Star Achiever Spotlight (Boy)',
    url: '/src/assets/images/topper_student_boy_1796977946319.jpg',
  },
];

interface AdminHeroPicTabProps {
  actor: UserAccount;
  currentSettings: SiteHeroSettings | null;
  onRefresh: () => Promise<void>;
}

export const AdminHeroPicTab: React.FC<AdminHeroPicTabProps> = ({
  actor,
  currentSettings,
  onRefresh,
}) => {
  const [photoUrl, setPhotoUrl] = useState(
    currentSettings?.photoUrl || INSTITUTE_CONFIG.heroImage
  );
  const [caption, setCaption] = useState(
    currentSettings?.caption ?? INSTITUTE_CONFIG.tagline
  );
  const [badgeText, setBadgeText] = useState(
    currentSettings?.badgeText ?? 'CLASS 6–10'
  );
  const [file, setFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setPhotoUrl(currentSettings?.photoUrl || INSTITUTE_CONFIG.heroImage);
    setCaption(currentSettings?.caption ?? INSTITUTE_CONFIG.tagline);
    setBadgeText(currentSettings?.badgeText ?? 'CLASS 6–10');
    setPreviewError(false);
  }, [currentSettings]);

  useEffect(() => {
    if (!file) {
      setLocalPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);
    setPreviewError(false);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const activePreviewUrl = localPreviewUrl || photoUrl.trim() || INSTITUTE_CONFIG.heroImage;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setConfirmReset(false);
    setSaving(true);

    try {
      let finalUrl = photoUrl.trim();
      if (file) {
        finalUrl = await uploadHeroPhotoToStorage(file);
      } else if (
        !finalUrl.startsWith('https://') &&
        !finalUrl.startsWith('/src/assets/images/')
      ) {
        throw new Error(
          'Please choose an image file to upload, pick a built-in gallery photo, or paste a valid https:// image URL.'
        );
      }

      await saveSiteHeroSettings({
        photoUrl: finalUrl,
        caption,
        badgeText,
        actor,
      });

      setFile(null);
      setPhotoUrl(finalUrl);
      setSuccessMsg('Homepage hero banner photo saved and live on the website.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        formatFriendlyError(
          err,
          'Could not save the website hero picture. Ensure Firebase Storage is enabled or paste an https:// image link.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setResetting(true);
    try {
      await resetSiteHeroSettings(actor);
      setFile(null);
      setPhotoUrl(INSTITUTE_CONFIG.heroImage);
      setCaption(INSTITUTE_CONFIG.tagline);
      setBadgeText('CLASS 6–10');
      setConfirmReset(false);
      setSuccessMsg('Homepage hero picture reset back to the default coaching photo.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        formatFriendlyError(err, 'Unable to reset hero picture right now.')
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Website Homepage Hero Banner Picture
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Control the main picture, bottom caption, and corner label shown on the public landing page.
            </p>
          </div>
          {currentSettings?.updatedAt && (
            <p className="text-xs text-[#64748B]">
              Last updated by <strong className="text-[#0F172A]">{currentSettings.updatedByName}</strong>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 items-start">
          {/* Live Preview mirroring LandingPage hero frame */}
          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#334155]">
              Live Website Preview
            </p>
            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#D8D2C5] bg-[#13294B]">
              {!previewError ? (
                <>
                  <img
                    src={activePreviewUrl}
                    alt="Website hero preview"
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewError(true)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0D1B2A]/85 via-[#0D1B2A]/35 to-transparent pointer-events-none" />
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-3 text-xs text-[#E2E8F0]">
                    <span className="font-semibold truncate">{caption.trim()}</span>
                    {badgeText.trim() && (
                      <span className="font-mono text-[#FBBF24] shrink-0">
                        {badgeText.trim()}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0D1B2A] to-[#1E3A8A] text-white">
                  <GraduationCap className="w-10 h-10 mb-2 text-[#FBBF24]" />
                  <p className="font-display text-base font-bold">Image preview unavailable</p>
                  <p className="text-xs text-[#CBD5E1] mt-1">
                    Check the image URL or upload another JPG / PNG photo.
                  </p>
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#64748B]">
              {file
                ? `Selected local file "${file.name}" — click Save Website Hero Pic to publish.`
                : currentSettings
                ? 'Showing custom saved website photo.'
                : 'Currently displaying the default institute photo.'}
            </p>
          </div>

          {/* Controls Form */}
          <form onSubmit={handleSave} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Upload New Photo (JPG / PNG)
                </label>
                <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#D8D2C5] bg-[#FAF8F5] text-xs font-medium text-[#334155] cursor-pointer hover:bg-[#F3EFE6] transition-colors">
                  <Upload className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                  <span className="truncate">
                    {file ? file.name : 'Choose photo from device'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] || null;
                      setFile(picked);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Or Choose Built-in Gallery Photo
                </label>
                <select
                  value={
                    !file && BUILTIN_HERO_PHOTOS.some((p) => p.url === photoUrl)
                      ? photoUrl
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setFile(null);
                      setPhotoUrl(e.target.value);
                      setPreviewError(false);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                >
                  <option value="">Custom HTTPS URL or Uploaded File</option>
                  {BUILTIN_HERO_PHOTOS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Or Paste HTTPS Image Link
              </label>
              <div className="relative">
                <ImageIcon className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={1000}
                  value={photoUrl}
                  onChange={(e) => {
                    setFile(null);
                    setPhotoUrl(e.target.value);
                    setPreviewError(false);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  placeholder="https://..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Bottom Caption Text
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="e.g. Strong Foundation for a Bright Future"
                  className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Corner Label
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="e.g. CLASS 6–10"
                  className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm font-mono text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                {currentSettings && !confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-white text-xs font-semibold text-[#475569] hover:bg-[#FAF8F5] cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Default Photo
                  </button>
                )}
                {confirmReset && (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={() => void handleResetToDefault()}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                    >
                      {resetting ? 'Resetting...' : 'Confirm Reset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving Photo...' : 'Save Website Hero Pic'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Quick Visual Preset Strip */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <h3 className="font-display text-sm font-bold text-[#0F172A] mb-3">
          Quick Select Built-in Institute Photos
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BUILTIN_HERO_PHOTOS.map((preset) => {
            const selected = !file && photoUrl.trim() === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  setFile(null);
                  setPhotoUrl(preset.url);
                  setPreviewError(false);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${
                  selected
                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25 bg-[#FFF7ED]'
                    : 'border-[#E5E1D8] bg-[#FAF8F5] hover:border-[#C8C1B4]'
                }`}
              >
                <div className="aspect-[16/10] bg-[#EFECE6] overflow-hidden">
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  />
                </div>
                <p className="px-2.5 py-2 text-[11px] font-semibold text-[#0F172A] truncate">
                  {preset.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
