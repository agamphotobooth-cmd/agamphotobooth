import { useEffect, useState, useCallback, useRef } from 'react';
import { Wifi, Camera, FolderOpen, RefreshCw, Copy, Check, Loader2, Globe } from 'lucide-react';
import { getBridgeUrl, setBridgeUrl, DEFAULT_BRIDGE_URL } from '../lib/bridgeUrl';

export default function CameraDropdown({
  open,
  onClose,
  anchorRef,
  event,
  accessToken,
  onStatusChange,
}) {
  const panelRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [connectingId, setConnectingId] = useState(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [error, setError] = useState('');

  const [showUrlEdit, setShowUrlEdit] = useState(false);
  const [urlDraft, setUrlDraft] = useState(() => getBridgeUrl());

  const fetchStatus = useCallback(async () => {
    const activeBridgeUrl = getBridgeUrl();
    try {
      const res = await fetch(`${activeBridgeUrl}/status`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) throw new Error('Bridge offline');
      const data = await res.json();
      setStatus(data);
      setBridgeOnline(true);
      setError('');
      if (onStatusChange) onStatusChange(data);
    } catch {
      setBridgeOnline(false);
      setStatus(null);
      if (onStatusChange) onStatusChange(null);
    }
  }, [onStatusChange]);

  useEffect(() => {
    if (!open) return undefined;
    fetchStatus();
    const timer = setInterval(fetchStatus, 2500);
    return () => clearInterval(timer);
  }, [open, fetchStatus]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (
        panelRef.current?.contains(e.target) ||
        anchorRef?.current?.contains(e.target)
      ) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open || !event) return null;

  const handleSaveBridgeUrl = (e) => {
    e.preventDefault();
    const saved = setBridgeUrl(urlDraft);
    setUrlDraft(saved);
    setShowUrlEdit(false);
    fetchStatus();
  };

  const handleResetBridgeUrl = () => {
    const saved = setBridgeUrl(DEFAULT_BRIDGE_URL);
    setUrlDraft(saved);
    setShowUrlEdit(false);
    fetchStatus();
  };

  const handleScan = async () => {
    setScanning(true);
    setError('');
    try {
      const res = await fetch(`${getBridgeUrl()}/scan`, { method: 'POST' });
      if (!res.ok) throw new Error('Scan failed');
      const data = await res.json();
      setBridgeOnline(true);
      setStatus((prev) => (prev ? { ...prev, cameras: data.cameras || [] } : prev));
    } catch {
      setBridgeOnline(false);
      setError('Bridge not reachable at current URL.');
    } finally {
      setScanning(false);
    }
  };

  const handleRowClick = async (cam) => {
    const activeBridgeUrl = getBridgeUrl();
    const isConnectedHere =
      status?.receiving &&
      status?.activeEventId === event.id &&
      status?.activeCameraId === cam.id;

    if (isConnectedHere) {
      try {
        await fetch(`${activeBridgeUrl}/disconnect`, { method: 'POST' });
        await fetchStatus();
      } catch {
        // Ignore
      }
      return;
    }

    setConnectingId(cam.id);
    setError('');
    try {
      const apiUrl = import.meta.env.PROD ? window.location.origin : 'http://localhost:5000';
      const res = await fetch(`${activeBridgeUrl}/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          eventTitle: event.title,
          cameraId: cam.id,
          accessToken,
          apiUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not connect camera');
      await fetchStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setConnectingId(null);
    }
  };

  const handleCopyCmd = async () => {
    await navigator.clipboard.writeText('node apps/dslr-bridge/bridge.js');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const cameras = status?.cameras || [];
  const currentUrl = getBridgeUrl();
  const isRemote = currentUrl !== DEFAULT_BRIDGE_URL;

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2.5 z-50 w-[310px] sm:w-[350px] rounded-xl bg-[#111113] border border-zinc-800 shadow-2xl text-zinc-100"
    >
      {/* Top caret */}
      <div
        className="hidden sm:block absolute -top-1.5 right-6 w-3 h-3 rotate-45 bg-[#111113] border-l border-t border-zinc-800"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-zinc-800/80 flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-zinc-100">Available Cameras</div>
          <div className="text-xs text-zinc-400 mt-0.5">
            {isRemote ? 'Remote Tunnel Bridge' : 'Choose a device to connect.'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowUrlEdit((s) => !s)}
          className={`p-1.5 rounded-lg border text-xs transition ${
            showUrlEdit || isRemote
              ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
              : 'bg-[#18181B] border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
          title="Set Remote Bridge URL (Cloudflare Tunnel)"
        >
          <Globe className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Optional Remote Bridge URL editor */}
      {showUrlEdit && (
        <form onSubmit={handleSaveBridgeUrl} className="px-3 py-2.5 border-b border-zinc-800/80 bg-[#18181B]/60 space-y-2">
          <div className="text-[11px] text-zinc-400">
            Bridge URL (paste Cloudflare Tunnel URL for remote testing):
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              required
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://xxxx.trycloudflare.com"
              className="flex-1 h-8 rounded bg-[#09090B] border border-zinc-800 px-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="h-8 px-2.5 rounded studio-primary-btn text-[11px] font-semibold"
            >
              Save
            </button>
          </div>
          {isRemote && (
            <button
              type="button"
              onClick={handleResetBridgeUrl}
              className="text-[11px] text-zinc-400 hover:text-zinc-200 underline"
            >
              Reset to Local ({DEFAULT_BRIDGE_URL})
            </button>
          )}
        </form>
      )}

      {error && (
        <div className="mx-3 mt-3 rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-[11px] text-red-300">
          {error}
        </div>
      )}

      {/* Body */}
      <div className="p-2.5 max-h-72 overflow-y-auto space-y-1.5">
        {!bridgeOnline ? (
          <div className="p-2.5 rounded-lg bg-[#18181B] border border-zinc-800 space-y-2.5">
            <div className="text-xs text-zinc-300">
              Start the bridge on your laptop (or click the globe icon above to paste a Cloudflare Tunnel URL):
            </div>
            <div className="flex items-center gap-1.5">
              <code className="flex-1 rounded bg-[#09090B] border border-zinc-800 px-2.5 py-1.5 text-[11px] font-mono text-amber-400 truncate">
                node apps/dslr-bridge/bridge.js
              </code>
              <button
                type="button"
                onClick={handleCopyCmd}
                className="h-7 px-2.5 rounded bg-[#09090B] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 inline-flex items-center gap-1 shrink-0"
              >
                {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedCmd ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        ) : (
          cameras.map((cam) => {
            const isConnectedHere =
              status?.receiving &&
              status?.activeEventId === event.id &&
              status?.activeCameraId === cam.id;
            const isConnecting = connectingId === cam.id;
            const Icon = cam.type === 'hot_folder' ? FolderOpen : Camera;

            return (
              <button
                key={cam.id}
                type="button"
                disabled={isConnecting}
                onClick={() => handleRowClick(cam)}
                className={`w-full rounded-lg px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left border transition ${
                  isConnecting
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : isConnectedHere
                    ? 'bg-emerald-500/10 border-emerald-500/25'
                    : 'bg-transparent hover:bg-[#18181B] border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#18181B] border border-zinc-800 flex items-center justify-center shrink-0">
                    {cam.type === 'hot_folder' ? (
                      <Icon className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Wifi className="w-4 h-4 text-amber-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-medium text-zinc-100 truncate">
                      {cam.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">{cam.detail}</div>
                  </div>
                </div>

                {isConnecting ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-medium text-amber-400">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Connecting
                  </span>
                ) : isConnectedHere ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-medium text-emerald-400">
                    <Check className="w-3 h-3" />
                    Ready
                  </span>
                ) : (
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#18181B] border border-zinc-800 text-[11px] font-medium text-zinc-300">
                    Tap to connect
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer: Scan again */}
      <div className="border-t border-zinc-800/80 p-2.5">
        <button
          type="button"
          onClick={handleScan}
          disabled={scanning}
          className="w-full py-1.5 text-xs font-medium text-amber-500 hover:text-amber-400 inline-flex items-center justify-center gap-1.5 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Scanning...' : 'Scan again'}</span>
        </button>
      </div>
    </div>
  );
}
