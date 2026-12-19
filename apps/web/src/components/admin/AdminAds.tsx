import { useState, type FormEvent } from 'react';
import { CheckCircle2, Megaphone, ShieldAlert } from 'lucide-react';
import type { AdSlotSettings, PlatformCatalogState } from '@arcadex/types';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { catalogService } from '@arcadex/utilities';

interface AdminAdsProps {
  state: PlatformCatalogState;
  actorName: string;
}

export default function AdminAds({ state, actorName }: AdminAdsProps) {
  const [settings, setSettings] = useState<AdSlotSettings>(() => ({ ...state.adSettings }));
  const [saved, setSaved] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    catalogService.updateAdSettings(settings, actorName);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#20213A]">Advertising Settings</h2>
        <p className="text-sm text-[#585B7A]">
          Prepare future website and HTML5 game ad slots. Advertising scripts are NOT loaded in the MVP.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-[#F3E2A2] bg-[#FFF8DF] p-4 text-xs leading-relaxed text-[#6B5003]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>Ads Inactive by Design:</strong> Saving values here stores your future
          configuration safely without injecting AdSense or H5 ad SDK scripts into visitor pages.
          Obtain privacy/consent review before enabling ads in production.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B0EBDA] bg-[#E5F9F2] px-4 py-3 text-sm font-semibold text-[#0E7452]">
          <CheckCircle2 className="h-4 w-4" />
          Advertising configuration saved.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="ax-card p-6 space-y-4">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
            <Megaphone className="h-5 w-5 text-[#7856FF]" />
            Website Display Ads
          </h3>

          <label className="flex items-center justify-between gap-4 rounded-2xl bg-[#F8F7FF] p-4 border border-[#E5E1F7] cursor-pointer">
            <div>
              <p className="text-sm font-bold text-[#20213A]">Enable Website Advertising</p>
              <p className="text-xs text-[#585B7A]">Master toggle for future banner placements.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.websiteAdsEnabled}
              onChange={(e) => setSettings((s) => ({ ...s, websiteAdsEnabled: e.target.checked }))}
              className="h-5 w-5 rounded accent-[#7856FF]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#20213A]">Publisher ID</label>
              <input
                type="text"
                value={settings.adsensePublisherId}
                onChange={(e) => setSettings((s) => ({ ...s, adsensePublisherId: e.target.value }))}
                placeholder="ca-pub-xxxxxxxxxxxxxxxx"
                className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#20213A]">Header Slot ID</label>
              <input
                type="text"
                value={settings.headerSlotId}
                onChange={(e) => setSettings((s) => ({ ...s, headerSlotId: e.target.value }))}
                placeholder="Optional slot ID"
                className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#20213A]">Sidebar Slot ID</label>
              <input
                type="text"
                value={settings.sidebarSlotId}
                onChange={(e) => setSettings((s) => ({ ...s, sidebarSlotId: e.target.value }))}
                placeholder="Optional slot ID"
                className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="ax-card p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#20213A]">H5 Game Ads</h3>

          <label className="flex items-center justify-between gap-4 rounded-2xl bg-[#F8F7FF] p-4 border border-[#E5E1F7] cursor-pointer">
            <div>
              <p className="text-sm font-bold text-[#20213A]">Enable H5 Game Ads</p>
              <p className="text-xs text-[#585B7A]">
                Prepares Google H5 Games Ads / Ad Placement API inside the player wrapper.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.h5GameAdsEnabled}
              onChange={(e) => setSettings((s) => ({ ...s, h5GameAdsEnabled: e.target.checked }))}
              className="h-5 w-5 rounded accent-[#FF914D]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-[#E5E1F7] bg-white p-3 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.interstitialEnabled}
                onChange={(e) => setSettings((s) => ({ ...s, interstitialEnabled: e.target.checked }))}
                className="rounded accent-[#7856FF]"
              />
              Interstitial breaks
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-[#E5E1F7] bg-white p-3 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.rewardedAdsEnabled}
                onChange={(e) => setSettings((s) => ({ ...s, rewardedAdsEnabled: e.target.checked }))}
                className="rounded accent-[#7856FF]"
              />
              Rewarded ads
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-[#E5E1F7] bg-white p-3 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.consentBannerRequired}
                onChange={(e) => setSettings((s) => ({ ...s, consentBannerRequired: e.target.checked }))}
                className="rounded accent-[#18B47E]"
              />
              Require GDPR/Consent banner
            </label>
          </div>

          <div className="max-w-xs">
            <label className="mb-1 block text-xs font-bold text-[#20213A]">
              Frequency Cap (minutes)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={settings.frequencyCapMinutes}
              onChange={(e) =>
                setSettings((s) => ({ ...s, frequencyCapMinutes: Number(e.target.value) || 5 }))
              }
              className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className={BUTTON_VARIANTS.primary}>
            Save Ad Settings
          </button>
        </div>
      </form>
    </div>
  );
}
