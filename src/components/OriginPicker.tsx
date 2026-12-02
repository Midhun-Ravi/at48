import { useState } from 'react';
import { Compass, Info, LocateFixed, MapPin } from 'lucide-react';

interface OriginPickerProps {
  selectedOrigin?: string;
  onSelectOrigin?: (origin: string) => void;
}

export default function OriginPicker({
  selectedOrigin = 'koramangala',
  onSelectOrigin,
}: OriginPickerProps) {
  const [activeOrigin, setActiveOrigin] = useState(selectedOrigin);
  const [detectedCoords, setDetectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [showOutOfAreaModal, setShowOutOfAreaModal] = useState(false);

  const handleSelect = (id: string) => {
    setActiveOrigin(id);
    onSelectOrigin?.(id);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Location access unavailable on this device. Using Koramangala Demo Location.');
      handleSelect('koramangala');
      return;
    }

    setGpsStatus('Detecting your location...');
    navigator.geolocation.getCurrentPosition(
      position => {
        const { latitude, longitude } = position.coords;
        // Bengaluru metropolitan bounding box roughly: Lat 12.75 to 13.25 N, Lon 77.35 to 77.85 E
        const isInsideBengaluru =
          latitude >= 12.75 && latitude <= 13.25 && longitude >= 77.35 && longitude <= 77.85;

        if (isInsideBengaluru) {
          setDetectedCoords({ lat: latitude, lng: longitude });
          setGpsStatus(
            `Detected inside Bengaluru (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E).`
          );
          handleSelect('current-location');
        } else {
          setGpsStatus(null);
          handleSelect('koramangala');
          setShowOutOfAreaModal(true);
        }
      },
      error => {
        if (error.code === error.PERMISSION_DENIED) {
          setGpsStatus('Location access permission was denied. Using Koramangala Demo Location.');
        } else {
          setGpsStatus('Location access unavailable. Using Koramangala Demo Location.');
        }
        handleSelect('koramangala');
      },
      { timeout: 7000 }
    );
  };

  const isCurrentLoc = activeOrigin === 'current-location' && detectedCoords;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-muted">
          Starting Point (Bengaluru)
        </label>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] -my-2 px-1.5 -mx-1.5 text-xs font-bold text-brand-strong hover:text-brand-strong-hover hover:underline cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Use current location
        </button>
      </div>

      {gpsStatus && (
        <div className="rounded-xl bg-surface-peach border border-border px-3.5 py-2 text-xs text-ink flex items-start gap-2 shadow-2xs">
          <Info className="h-4 w-4 shrink-0 text-brand-strong mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <p className="leading-relaxed">{gpsStatus}</p>
        </div>
      )}

      {/* Exactly ONE Visible Starting Point Card */}
      <div>
        {isCurrentLoc ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-brand bg-surface-peach p-4 text-ink shadow-xs ring-1 ring-brand">
            <div className="space-y-1 min-w-0">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                <strong className="text-sm font-bold text-ink">Current Location (Bengaluru)</strong>
                <span className="rounded-full bg-white text-ink border border-border px-2 py-0.5 text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  Verified GPS
                </span>
              </div>
              <p className="text-xs text-muted">
                Detected at {detectedCoords.lat.toFixed(3)}°N, {detectedCoords.lng.toFixed(3)}°E · Bengaluru Service Area
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDetectedCoords(null);
                setGpsStatus(null);
                handleSelect('koramangala');
              }}
              className="text-xs font-bold text-brand-strong hover:underline self-start sm:self-auto cursor-pointer"
            >
              Reset to Demo Origin
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-surface-peach p-4 text-ink shadow-xs ring-1 ring-border">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                <strong className="text-sm font-bold text-ink break-words">
                  Koramangala, Bengaluru
                </strong>
                <span className="rounded-full bg-brand-strong text-white px-2 py-0.5 text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                  Demo Origin
                </span>
              </div>
              <p className="text-xs text-muted">
                Use this sample Bengaluru starting point to experience @48.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-white p-3 text-xs text-muted space-y-1">
        <p className="font-semibold text-ink">
          Drive times are estimated from Bengaluru using standard highway corridors with typical weekend traffic buffers (+20%).
        </p>
        <p>
          Need to fine-tune for your specific neighbourhood? You can adjust driving time ±15 to 45 minutes on the next screen.
        </p>
      </div>

      {/* Out-of-Area Friendly Modal */}
      {showOutOfAreaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 text-ink shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="p-2 bg-surface-peach rounded-xl border border-border text-brand-strong shrink-0">
                <Compass className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h4 className="text-base font-bold text-ink">You appear to be outside Bengaluru</h4>
                <p className="text-xs text-muted mt-0.5">
                  @48 currently supports Bengaluru road-trip planning.
                </p>
              </div>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              @48 currently supports Bengaluru road-trip planning. For now, try the <strong>Koramangala Demo Location</strong> to explore the experience.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  handleSelect('koramangala');
                  setShowOutOfAreaModal(false);
                }}
                className="w-full rounded-xl bg-brand-strong py-2.5 px-4 text-xs font-bold text-white hover:bg-brand-strong-hover transition-colors cursor-pointer shadow-xs"
              >
                Try Koramangala Demo Location →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
