import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Download,
  Check,
  RefreshCw,
  X,
  ShieldCheck,
  LogIn,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Share2,
  Play,
  Pause,
  RotateCcw,
  HardDrive,
  Trash2,
  FileAudio,
  FolderDown,
  Music,
} from 'lucide-react';
import { audioEngine, NatureSoundState, BrainwaveMode } from '../services/audioEngine';
import type { UserProfile } from '../services/sessionAuth';
import {
  UserWavQuota,
  MAX_FREE_DOWNLOADS,
  DOWNLOAD_CLIP_SECONDS,
  DOWNLOAD_FADE_IN_SECONDS,
  DOWNLOAD_FADE_OUT_SECONDS,
  DOWNLOAD_DEPLETED_MESSAGE,
  DOWNLOAD_UNAVAILABLE_MESSAGE,
  EMPTY_SIGNED_OUT_QUOTA,
  UNAVAILABLE_QUOTA,
  DownloadLimitReachedError,
  QuotaUnavailableError,
  SignInRequiredError,
  buildCanonicalTrackId,
  getInitialUserWavQuota,
  isGuestUser,
  fetchUserWavQuota,
  recordWavDownload,
} from '../services/quotaService';
import { offlineVault, VaultTrack } from '../services/offlineVault';
import { ConfirmDialog } from './ConfirmDialog';

export type ExportAudioFormat = 'wav' | 'mp3';

const ADMIN_LENGTH_OPTIONS: Array<{ seconds: number; label: string }> = [
  { seconds: 60, label: '1 minute' },
  { seconds: 300, label: '5 minutes' },
  { seconds: 600, label: '10 minutes' },
  { seconds: 1800, label: '30 minutes' },
  { seconds: 3600, label: '1 hour' },
];

function formatReadyDuration(seconds: number): string {
  if (seconds === 60) return '60.0s';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s`;
}

interface OfflineExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  baseFreq?: number;
  brainwaveMode?: BrainwaveMode;
  brainwaveModeName?: string;
  activeNatureSounds?: NatureSoundState[];
  isMusicalMode?: boolean;
  musicalVolume?: number;
  currentUser?: UserProfile | null;
  isLoggedIn?: boolean;
  isAdmin?: boolean;
  isBuiltInPresetActive?: boolean;
  activePresetName?: string;
  onOpenLogin?: () => void;
  onDuplicateAsCustom?: () => void;
}

export const OfflineExportModal: React.FC<OfflineExportModalProps> = ({
  isOpen,
  onClose,
  baseFreq = 432,
  brainwaveMode = 'alpha_healing',
  brainwaveModeName = 'Alpha Harmonic',
  activeNatureSounds = [],
  isMusicalMode,
  musicalVolume,
  currentUser,
  isLoggedIn = false,
  isAdmin = false,
  activePresetName,
  onOpenLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'vault'>('export');
  const [confirmClearVaultOpen, setConfirmClearVaultOpen] = useState(false);

  const isAdminByProps = Boolean(isAdmin || currentUser?.role === 'admin');
  const hasMemberProfile = Boolean(
    isAdminByProps || (isLoggedIn && currentUser && !isGuestUser(currentUser))
  );

  const [quota, setQuota] = useState<UserWavQuota>(() =>
    getInitialUserWavQuota(
      hasMemberProfile,
      hasMemberProfile && currentUser?.uid ? currentUser.uid : '',
      isAdminByProps
    )
  );
  const [isLoadingQuota, setIsLoadingQuota] = useState<boolean>(false);

  const refreshQuota = useCallback(async () => {
    if (!hasMemberProfile) {
      setQuota(EMPTY_SIGNED_OUT_QUOTA);
      return;
    }
    setIsLoadingQuota(true);
    setQuota(getInitialUserWavQuota(true, currentUser?.uid || '', isAdminByProps));
    try {
      const serverQuota = await fetchUserWavQuota();
      if (isMountedRef.current) {
        setQuota(serverQuota);
        setErrorMessage(null);
      }
    } catch {
      if (isMountedRef.current) {
        if (!isAdminByProps) {
          setQuota({ ...UNAVAILABLE_QUOTA, userId: currentUser?.uid || '' });
          setErrorMessage(DOWNLOAD_UNAVAILABLE_MESSAGE);
        }
      }
    } finally {
      if (isMountedRef.current) setIsLoadingQuota(false);
    }
  }, [hasMemberProfile, currentUser?.uid, isAdminByProps]);

  // Sync authoritative quota from server whenever modal opens or user changes
  useEffect(() => {
    if (isOpen) {
      refreshQuota();
    }

    const handleQuotaChange = (e: Event) => {
      try {
        const customEvent = e as CustomEvent<UserWavQuota>;
        if (customEvent.detail && typeof customEvent.detail === 'object') {
          setQuota(customEvent.detail);
        }
      } catch {}
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('aura-wav-quota-changed', handleQuotaChange);
      return () => {
        window.removeEventListener('aura-wav-quota-changed', handleQuotaChange);
      };
    }
  }, [isOpen, refreshQuota]);

  // Render & Download States
  const [selectedFormat, setSelectedFormat] = useState<ExportAudioFormat>('wav');
  const [selectedDurationSeconds, setSelectedDurationSeconds] = useState<number>(DOWNLOAD_CLIP_SECONDS);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [renderedBlob, setRenderedBlob] = useState<Blob | null>(null);
  const [renderedFileName, setRenderedFileName] = useState<string>('');
  const [renderedSizeMb, setRenderedSizeMb] = useState<string>('');
  const [renderedFormat, setRenderedFormat] = useState<ExportAudioFormat>('wav');
  const [renderedDurationSeconds, setRenderedDurationSeconds] = useState<number>(DOWNLOAD_CLIP_SECONDS);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canShare, setCanShare] = useState<boolean>(false);
  const [hasDownloaded, setHasDownloaded] = useState<boolean>(false);
  const [isVaultCached, setIsVaultCached] = useState<boolean>(false);
  const [wasFreeRedownload, setWasFreeRedownload] = useState<boolean>(false);

  // Vault Management States
  const [vaultTracks, setVaultTracks] = useState<VaultTrack[]>([]);
  const [vaultPlayingId, setVaultPlayingId] = useState<string | null>(null);
  const [vaultAudioUrl, setVaultAudioUrl] = useState<string | null>(null);
  const [vaultLoadingId, setVaultLoadingId] = useState<string | null>(null);
  const vaultAudioRef = useRef<HTMLAudioElement | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const downloadUrlRef = useRef<string | null>(null);

  const refreshVault = useCallback(() => {
    try {
      const tracks = offlineVault.getTracks();
      setVaultTracks(Array.isArray(tracks) ? tracks : []);
    } catch (e) {
      console.warn('Failed to refresh vault tracks:', e);
      setVaultTracks([]);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    try {
      if (typeof navigator !== 'undefined' && typeof (navigator as any).canShare === 'function') {
        setCanShare(true);
      }
    } catch {}
    refreshVault();
    return () => {
      isMountedRef.current = false;
      if (downloadUrlRef.current) {
        try {
          URL.revokeObjectURL(downloadUrlRef.current);
        } catch {}
        downloadUrlRef.current = null;
      }
      if (vaultAudioUrl) {
        try {
          URL.revokeObjectURL(vaultAudioUrl);
        } catch {}
      }
    };
  }, [refreshVault, vaultAudioUrl]);

  // Safe background scroll lock
  useEffect(() => {
    if (!isOpen) return;
    try {
      if (typeof document !== 'undefined' && document.body && document.documentElement) {
        const originalOverflow = document.body.style.overflow;
        const originalPaddingRight = document.body.style.paddingRight;
        const scrollbarWidth = (window.innerWidth || 0) - (document.documentElement.clientWidth || 0);
        if (scrollbarWidth > 0) {
          document.body.style.paddingRight = `${scrollbarWidth}px`;
        }
        document.body.style.overflow = 'hidden';
        return () => {
          try {
            document.body.style.overflow = originalOverflow;
            document.body.style.paddingRight = originalPaddingRight;
          } catch {}
        };
      }
    } catch (e) {
      console.warn('Scroll lock notice:', e);
    }
  }, [isOpen]);

  // Safe prop derivations
  const safeBaseFreq =
    typeof baseFreq === 'number' && !isNaN(baseFreq) && baseFreq > 0 ? baseFreq : 432;
  const safeBrainwaveModeName =
    typeof brainwaveModeName === 'string' && brainwaveModeName.trim()
      ? brainwaveModeName
      : 'Alpha Harmonic';
  const safePresetName =
    typeof activePresetName === 'string' && activePresetName.trim()
      ? activePresetName
      : 'Sanctuary Mix';
  const safeVaultTracks = Array.isArray(vaultTracks)
    ? vaultTracks.filter((t) => t && typeof t === 'object' && typeof t.id === 'string')
    : [];
  const safeActiveNatureSounds = Array.isArray(activeNatureSounds)
    ? activeNatureSounds.filter((s) => s && typeof s === 'object')
    : [];
  const effectiveMusicalMode =
    typeof isMusicalMode === 'boolean' ? isMusicalMode : audioEngine.isMusicalModeConfigured();
  const effectiveMusicalVolume =
    typeof musicalVolume === 'number' && !isNaN(musicalVolume)
      ? musicalVolume
      : audioEngine.getMusicalModeVolume();

  const isAdminAccount = Boolean(isAdminByProps || quota.isAdmin);
  const effectiveFormat: ExportAudioFormat = selectedFormat === 'mp3' ? 'mp3' : 'wav';
  const effectiveDurationSeconds = isAdminAccount ? selectedDurationSeconds : DOWNLOAD_CLIP_SECONDS;

  useEffect(() => {
    if (!isAdminAccount && selectedDurationSeconds !== DOWNLOAD_CLIP_SECONDS) {
      setSelectedDurationSeconds(DOWNLOAD_CLIP_SECONDS);
    }
  }, [isAdminAccount, selectedDurationSeconds]);

  const currentTrackId = useMemo(() => {
    const baseTrackId = buildCanonicalTrackId({
      baseFreq: safeBaseFreq,
      brainwaveMode,
      isMusicalMode: effectiveMusicalMode,
      activeNatureSounds: safeActiveNatureSounds,
    });
    const suffix = `|${effectiveDurationSeconds}s|${effectiveFormat}`;
    return `${baseTrackId.slice(0, Math.max(1, 200 - suffix.length))}${suffix}`;
  }, [
    safeBaseFreq,
    brainwaveMode,
    effectiveMusicalMode,
    safeActiveNatureSounds,
    effectiveDurationSeconds,
    effectiveFormat,
  ]);

  // Clear rendered preview if tone configuration, length, or format changes
  useEffect(() => {
    if (downloadUrlRef.current) {
      try {
        URL.revokeObjectURL(downloadUrlRef.current);
      } catch {}
      downloadUrlRef.current = null;
    }
    setRenderedBlob(null);
    setDownloadUrl(null);
    setHasDownloaded(false);
    setIsVaultCached(false);
    setWasFreeRedownload(false);
    setErrorMessage(null);
  }, [currentTrackId]);

  if (!isOpen) return null;

  const isSignedIn = isAdminAccount || (hasMemberProfile && quota.isSignedIn);
  const isQuotaUnavailable = !isAdminAccount && isSignedIn && quota.status === 'unavailable';
  const isQuotaSyncing =
    !isAdminAccount && isSignedIn && (isLoadingQuota || quota.status === 'loading');
  const safeRemainingTracks =
    quota.status === 'ready'
      ? Math.max(0, Math.min(MAX_FREE_DOWNLOADS, quota.remainingTracks ?? 0))
      : 0;
  const safeUsedTracks =
    quota.status === 'ready'
      ? Math.max(0, Math.min(MAX_FREE_DOWNLOADS, quota.usedCount ?? 0))
      : 0;
  const isCurrentTrackUnlocked =
    !isAdminAccount &&
    isSignedIn &&
    quota.status === 'ready' &&
    quota.downloadedTrackIds.includes(currentTrackId);
  const isQuotaDepleted =
    !isAdminAccount && isSignedIn && quota.status === 'ready' && safeRemainingTracks <= 0;

  const durationMinutes = Math.max(1, Math.round(effectiveDurationSeconds / 60));
  const durationShortLabel =
    effectiveDurationSeconds === DOWNLOAD_CLIP_SECONDS ? '60s' : `${durationMinutes}m`;
  const durationDisplayLabel = formatReadyDuration(effectiveDurationSeconds);

  // Estimated size: WAV (16-bit 44.1kHz stereo) vs MP3 (128 kbps)
  const estimatedMb = (
    effectiveFormat === 'mp3'
      ? (effectiveDurationSeconds * 128000) / 8 / (1024 * 1024)
      : (effectiveDurationSeconds * 44100 * 2 * 2) / (1024 * 1024)
  ).toFixed(1);

  const handleExport = async (allowUnlockedRedownload = false) => {
    if (!isSignedIn) {
      if (onOpenLogin) {
        onClose();
        onOpenLogin();
      }
      return;
    }

    if (!isAdminAccount && (isQuotaSyncing || isQuotaUnavailable || quota.status !== 'ready')) {
      setErrorMessage(DOWNLOAD_UNAVAILABLE_MESSAGE);
      return;
    }

    if (isQuotaDepleted && !(allowUnlockedRedownload && isCurrentTrackUnlocked)) {
      return;
    }

    setIsRendering(true);
    setProgress(5);
    setErrorMessage(null);

    const progressTimer =
      typeof window !== 'undefined'
        ? window.setInterval(() => {
            if (!isMountedRef.current) return;
            setProgress((prev) => {
              if (prev >= 72) return prev;
              const step = effectiveDurationSeconds > 300 ? 1 : 2;
              return Math.min(72, prev + step);
            });
          }, 300)
        : null;

    const activeList = safeActiveNatureSounds
      .filter((s) => s && s.enabled)
      .map((s) => ({ id: s.id, volume: s.volume }));

    const cleanPresetName = (safePresetName || 'SanctuarySession')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .slice(0, 24);
    const requestedFileName = `Aura432Hz-${cleanPresetName}-${safeBaseFreq}Hz-${durationMinutes}m.${effectiveFormat}`;

    try {
      // Pre-flight authorization on the server BEFORE generating/saving audio
      const recordResult = await recordWavDownload({
        trackId: currentTrackId,
        freqHz: safeBaseFreq,
        brainwaveMode: safeBrainwaveModeName,
        presetName: safePresetName,
        fileName: requestedFileName,
        format: effectiveFormat,
      });

      if (isMountedRef.current) {
        setQuota(recordResult.quota);
        setWasFreeRedownload(recordResult.alreadyUnlocked);
      }

      const updateProgress = (p: number) => {
        if (isMountedRef.current) {
          setProgress((prev) => Math.max(prev, p));
        }
      };

      const renderOptions = {
        format: effectiveFormat,
        baseFreq: safeBaseFreq,
        brainwaveMode,
        musicalMode: effectiveMusicalMode,
        musicalVolume: effectiveMusicalVolume,
        musicalModeStyle: audioEngine.getMusicalModeStyle(),
        fadeInSeconds: DOWNLOAD_FADE_IN_SECONDS,
        fadeOutSeconds: DOWNLOAD_FADE_OUT_SECONDS,
      };

      let renderResult: { blob: Blob; format: 'wav' | 'mp3'; mimeType: string; extension: string };
      try {
        renderResult = await audioEngine.renderOfflineAudio(
          effectiveDurationSeconds,
          activeList,
          updateProgress,
          renderOptions
        );
      } catch (renderErr) {
        if (effectiveFormat === 'mp3') {
          console.warn('MP3 encoding threw, falling back to WAV:', renderErr);
          renderResult = await audioEngine.renderOfflineAudio(
            effectiveDurationSeconds,
            activeList,
            updateProgress,
            { ...renderOptions, format: 'wav' }
          );
        } else {
          throw renderErr;
        }
      }

      const actualFormat: ExportAudioFormat = renderResult.format === 'mp3' ? 'mp3' : 'wav';
      const fileName = `Aura432Hz-${cleanPresetName}-${safeBaseFreq}Hz-${durationMinutes}m.${actualFormat}`;
      const blob = renderResult.blob;

      if (downloadUrlRef.current) {
        try {
          URL.revokeObjectURL(downloadUrlRef.current);
        } catch {}
      }

      const url = URL.createObjectURL(blob);
      downloadUrlRef.current = url;
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);

      if (isMountedRef.current) {
        setDownloadUrl(url);
        setRenderedBlob(blob);
        setRenderedFileName(fileName);
        setRenderedSizeMb(sizeMb);
        setRenderedFormat(actualFormat);
        setRenderedDurationSeconds(effectiveDurationSeconds);
        setProgress(100);
      }

      // Cache unlocked <= 60s clip into Offline Vault (skip > 60s exports to protect browser storage)
      if (effectiveDurationSeconds <= DOWNLOAD_CLIP_SECONDS) {
        try {
          await offlineVault.saveTrack(
            {
              title: safePresetName
                ? `${safePresetName} (${safeBaseFreq}Hz)`
                : `Sacred ${safeBaseFreq}Hz Session`,
              format: actualFormat,
              durationSeconds: effectiveDurationSeconds,
              presetName: safePresetName,
              baseFreq: safeBaseFreq,
              brainwaveMode: safeBrainwaveModeName,
            },
            blob
          );
          refreshVault();
          if (isMountedRef.current) {
            setIsVaultCached(true);
          }
        } catch (vaultErr) {
          console.warn('Offline vault auto-save notice:', vaultErr);
        }
      }

      // Immediately save/download file for the user
      await triggerSafeDownloadForBlob(blob, fileName, actualFormat);
    } catch (err: any) {
      console.error('Offline export error:', err);
      if (err instanceof SignInRequiredError) {
        if (onOpenLogin) {
          onClose();
          onOpenLogin();
        }
        return;
      }
      if (err instanceof DownloadLimitReachedError) {
        if (isMountedRef.current) {
          setQuota(err.quota);
          setErrorMessage(DOWNLOAD_DEPLETED_MESSAGE);
        }
        return;
      }
      if (err instanceof QuotaUnavailableError) {
        if (isMountedRef.current) {
          setQuota(err.quota);
          setErrorMessage(err.message || DOWNLOAD_UNAVAILABLE_MESSAGE);
        }
        return;
      }
      if (isMountedRef.current) {
        setErrorMessage(
          err?.message || `Failed to synthesize ${durationDisplayLabel} audio clip. Please try again.`
        );
      }
    } finally {
      if (progressTimer !== null) {
        clearInterval(progressTimer);
      }
      if (isMountedRef.current) {
        setIsRendering(false);
      }
    }
  };

  // Safe Multi-Tier Zero-Redirect Download System
  const triggerSafeDownloadForBlob = async (
    blobToDownload: Blob,
    fileName: string,
    format: 'wav' | 'mp3'
  ) => {
    const mime = format === 'mp3' ? 'audio/mp3' : 'audio/wav';
    const desc = format === 'mp3' ? 'Compact MP3 Audio (128kbps)' : '16-bit 44.1kHz Studio WAV Audio';
    const ext = format === 'mp3' ? '.mp3' : '.wav';

    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: desc, accept: { [mime]: [ext] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blobToDownload);
        await writable.close();
        setHasDownloaded(true);
        return;
      } catch (pickerErr: any) {
        if (pickerErr?.name === 'AbortError') return;
        console.debug('showSaveFilePicker fallback:', pickerErr);
      }
    }

    if (typeof navigator !== 'undefined' && navigator.canShare) {
      try {
        const file = new File([blobToDownload], fileName, { type: mime });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: fileName,
            text: `Aura 432Hz Offline Clip — ${safeBaseFreq}Hz`,
          });
          setHasDownloaded(true);
          return;
        }
      } catch (shareErr: any) {
        if (shareErr?.name === 'AbortError') return;
        console.debug('navigator.share fallback:', shareErr);
      }
    }

    const isInsideIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (isInsideIframe) {
      try {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            window.parent.postMessage(
              {
                type: 'AURA_DOWNLOAD_FILE',
                buffer: reader.result,
                fileType: mime,
                fileName,
              },
              window.location.origin
            );
            setHasDownloaded(true);
          } catch {}
        };
        reader.readAsArrayBuffer(blobToDownload);
      } catch {}
    }

    try {
      const fileUrl = URL.createObjectURL(blobToDownload);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = fileUrl;
      a.download = fileName;
      a.setAttribute('download', fileName);
      a.rel = 'noopener noreferrer';
      a.onclick = (evt) => {
        evt.stopPropagation();
      };
      document.body.appendChild(a);
      a.click();
      setHasDownloaded(true);
      setTimeout(() => {
        try {
          document.body.removeChild(a);
          URL.revokeObjectURL(fileUrl);
        } catch {}
      }, 1000);
    } catch (err) {
      console.warn('Anchor download notice:', err);
    }
  };

  const handleSafeDownload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!renderedBlob) return;
    const mins = Math.max(1, Math.round(renderedDurationSeconds / 60));
    const fileName = renderedFileName || `Aura432Hz-${safeBaseFreq}Hz-${mins}m.${renderedFormat}`;
    await triggerSafeDownloadForBlob(renderedBlob, fileName, renderedFormat);
  };

  const handleShareFile = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    await handleSafeDownload(e);
  };

  const handleResetExport = () => {
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
      downloadUrlRef.current = null;
    }
    setDownloadUrl(null);
    setRenderedBlob(null);
    setErrorMessage(null);
    setProgress(0);
    setHasDownloaded(false);
    setIsVaultCached(false);
    setWasFreeRedownload(false);
  };

  // Vault Track Interactions
  const handlePlayVaultTrack = async (track: VaultTrack) => {
    if (vaultPlayingId === track.id) {
      if (vaultAudioRef.current) vaultAudioRef.current.pause();
      setVaultPlayingId(null);
      return;
    }

    setVaultLoadingId(track.id);
    try {
      const blob = await offlineVault.getTrackBlob(track.id);
      if (!blob) {
        setErrorMessage('Track audio is no longer in local browser cache.');
        setVaultLoadingId(null);
        return;
      }
      if (vaultAudioUrl) URL.revokeObjectURL(vaultAudioUrl);
      const url = URL.createObjectURL(blob);
      setVaultAudioUrl(url);
      setVaultPlayingId(track.id);

      setTimeout(() => {
        if (vaultAudioRef.current) {
          vaultAudioRef.current.play().catch(console.warn);
        }
      }, 50);
    } catch (err) {
      console.warn('Failed to play vault track:', err);
    } finally {
      setVaultLoadingId(null);
    }
  };

  const handleDownloadVaultTrack = async (track: VaultTrack, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!isSignedIn) {
      if (onOpenLogin) {
        onClose();
        onOpenLogin();
      }
      return;
    }
    try {
      const blob = await offlineVault.getTrackBlob(track.id);
      if (!blob) {
        setErrorMessage('Track audio data is not available in browser cache.');
        return;
      }
      const ext = track.format === 'mp3' ? 'mp3' : 'wav';
      const cleanTitle = (track.title || 'SanctuaryTrack').replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `Aura432Hz-${cleanTitle}-${track.durationSeconds}s.${ext}`;
      await triggerSafeDownloadForBlob(blob, fileName, track.format);
    } catch (err) {
      console.warn('Vault download error:', err);
    }
  };

  const handleDeleteVaultTrack = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (vaultPlayingId === id) {
      if (vaultAudioRef.current) vaultAudioRef.current.pause();
      setVaultPlayingId(null);
    }
    await offlineVault.deleteTrack(id);
    refreshVault();
  };

  const handleClearAllVault = () => {
    setConfirmClearVaultOpen(true);
  };

  const executeClearAllVault = async () => {
    setConfirmClearVaultOpen(false);
    if (vaultAudioRef.current) vaultAudioRef.current.pause();
    setVaultPlayingId(null);
    await offlineVault.clearAll();
    refreshVault();
  };

  const remainingColorClass =
    safeRemainingTracks >= 3
      ? 'text-emerald-400'
      : safeRemainingTracks >= 1
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-[110] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto overscroll-contain animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRendering) onClose();
      }}
    >
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl text-left max-h-[92dvh] overflow-y-auto overscroll-contain my-auto">
        <button
          type="button"
          onClick={onClose}
          disabled={isRendering}
          className="absolute top-4 right-4 w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-200 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          title="Close Dialog"
          aria-label="Close export dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-aurora-teal/20 border border-aurora-teal/40 text-aurora-teal flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="export-modal-title" className="text-lg font-bold text-slate-100">
                  Download {durationShortLabel} Tone Clip
                </h2>
                {isSignedIn ? (
                  !isAdminAccount && (
                    isQuotaUnavailable ? (
                      <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 font-mono">
                        <AlertTriangle className="w-3 h-3 text-rose-400" />
                        Count Unavailable
                      </span>
                    ) : isQuotaSyncing ? (
                      <span className="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-slate-400" />
                        Checking...
                      </span>
                    ) : (
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 font-mono">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {safeRemainingTracks} of {MAX_FREE_DOWNLOADS} left
                      </span>
                    )
                  )
                ) : (
                  <span className="text-[10px] bg-sky-500/20 text-sky-300 border border-sky-500/40 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 font-mono">
                    <LogIn className="w-3 h-3 text-sky-400" />
                    Sign-In Required
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Exactly {durationDisplayLabel} clip from the start with 0.5s fade-in and 1.5s fade-out
              </p>
            </div>
          </div>

          {/* VIEW SWITCHER TABS */}
          <div className="flex rounded-xl bg-slate-950/80 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('export')}
              disabled={isRendering}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'export'
                  ? 'bg-aurora-teal/20 text-aurora-teal border border-aurora-teal/40 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Clip</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              disabled={isRendering}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'vault'
                  ? 'bg-aurora-teal/20 text-aurora-teal border border-aurora-teal/40 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Saved Clips</span>
              {safeVaultTracks.length > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-800 text-aurora-teal border border-slate-700">
                  {safeVaultTracks.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === 'export' && (
            <div className="space-y-3.5">
              {/* SIGN-IN GATE IF SIGNED OUT */}
              {!isSignedIn ? (
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-sky-500/30 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-slate-200">
                    <LogIn className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold">Sign in to download free 60-second clips</p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Each signed-in account includes 5 free lifetime track downloads. Re-downloading any track you already unlocked is always free.
                      </p>
                    </div>
                  </div>
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLogin();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 text-slate-950 font-bold text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign In to Download</span>
                    </button>
                  )}
                </div>
              ) : !isAdminAccount ? (
                /* SERVER-TRACKED LIFETIME DOWNLOAD ALLOWANCE METER */
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-aurora-teal" />
                      <span>Lifetime Free Downloads:</span>
                    </span>
                    <span className="text-xs font-mono font-bold">
                      {isQuotaSyncing ? (
                        <span className="text-slate-400">Checking server...</span>
                      ) : isQuotaUnavailable ? (
                        <span className="text-rose-400">Unavailable</span>
                      ) : (
                        <>
                          <span className={remainingColorClass}>
                            {safeRemainingTracks} of {MAX_FREE_DOWNLOADS}
                          </span>
                          <span className="text-slate-400 font-normal"> free downloads left</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* 5-Slot Track Indicator */}
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <span>Track slots:</span>
                      <div className="flex items-center gap-1.5 ml-1">
                        {Array.from({ length: MAX_FREE_DOWNLOADS }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`w-2.5 h-2.5 rounded-full ${
                              isQuotaUnavailable || isQuotaSyncing
                                ? 'bg-slate-800 border border-slate-700'
                                : idx < safeUsedTracks
                                ? 'bg-slate-700 border border-slate-600'
                                : 'bg-aurora-teal shadow-[0_0_4px_rgba(72,225,208,0.8)]'
                            }`}
                            title={`Slot ${idx + 1}`}
                          />
                        ))}
                      </div>
                    </div>
                    <span>
                      {isQuotaUnavailable ? (
                        <span className="text-rose-300">Server check required</span>
                      ) : isCurrentTrackUnlocked ? (
                        <span className="text-emerald-400 font-medium">
                          Already unlocked (no slot used)
                        </span>
                      ) : (
                        <span>Each distinct track counted once</span>
                      )}
                    </span>
                  </div>
                </div>
              ) : null}

              {/* UNAVAILABLE FAIL-CLOSED NOTICE */}
              {isQuotaUnavailable && (
                <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-rose-200 leading-relaxed font-medium">
                      {DOWNLOAD_UNAVAILABLE_MESSAGE}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={refreshQuota}
                    disabled={isLoadingQuota || isRendering}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* DEPLETED NOTICE */}
              {isQuotaDepleted && (
                <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-200 leading-relaxed font-medium">
                      {DOWNLOAD_DEPLETED_MESSAGE}
                    </p>
                  </div>
                  {isCurrentTrackUnlocked && (
                    <button
                      type="button"
                      onClick={() => handleExport(true)}
                      disabled={isRendering || isQuotaUnavailable || isQuotaSyncing}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Re-download {durationShortLabel} Clip (Already Unlocked)</span>
                    </button>
                  )}
                </div>
              )}

              {/* RENDERED CLIP READY STATE */}
              {downloadUrl ? (
                <div className="p-4 rounded-2xl bg-gradient-to-b from-emerald-950/60 to-slate-950 border border-emerald-500/50 space-y-3.5 animate-in fade-in">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">
                        <Check className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-emerald-200">
                          {formatReadyDuration(renderedDurationSeconds)} Clip Ready
                          {wasFreeRedownload ? ' (Free Re-download)' : ''}
                        </h4>
                        <p className="text-[11px] text-slate-300 font-mono truncate max-w-[260px]">
                          {renderedFileName} ({renderedSizeMb} MB)
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleResetExport}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors text-xs flex items-center gap-1 cursor-pointer"
                      title="Back to clip details"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="text-[10px]">New</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1 text-slate-300">
                        <Play className="w-3 h-3 text-emerald-400" />
                        <span>Clip Preview ({formatReadyDuration(renderedDurationSeconds)}):</span>
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">
                        0.5s fade-in • 1.5s fade-out • {renderedFormat === 'mp3' ? 'Compact MP3 Audio (128kbps)' : '16-bit 44.1kHz Studio WAV Audio'}
                      </span>
                    </div>
                    <audio
                      controls
                      src={downloadUrl}
                      className="w-full h-8 rounded-lg accent-aurora-teal bg-slate-950 border border-slate-800"
                    />
                  </div>

                  {isVaultCached && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Saved to Saved Clips &bull; Ready anytime</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('vault')}
                        className="text-[11px] text-emerald-300 hover:text-white underline font-medium cursor-pointer"
                      >
                        View Saved
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSafeDownload}
                      className="w-full flex-1 py-3 px-4 bg-gradient-to-r from-emerald-500 via-teal-400 to-aurora-teal hover:opacity-95 text-midnight font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 text-center"
                    >
                      {hasDownloaded ? (
                        <>
                          <Check className="w-4 h-4 text-midnight shrink-0" />
                          <span>Downloaded ({renderedSizeMb} MB)</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 text-midnight shrink-0" />
                          <span>
                            Save {renderedDurationSeconds === DOWNLOAD_CLIP_SECONDS ? '60s' : `${Math.round(renderedDurationSeconds / 60)}m`} Clip ({renderedSizeMb} MB)
                          </span>
                        </>
                      )}
                    </button>

                    {canShare && (
                      <button
                        type="button"
                        onClick={handleShareFile}
                        className="w-full sm:w-auto py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                        title="Share to Google Drive, Files, or messaging apps"
                      >
                        <Share2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Share / Files</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* CLIP DETAILS & EXPORT ACTION */
                <>
                  {/* Format Control (for every signed-in account) */}
                  {isSignedIn && (
                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-300">
                        <span className="font-semibold text-slate-200">Format</span>
                        <span className="text-[11px] text-slate-400">
                          {effectiveFormat === 'mp3'
                            ? 'Compact MP3 Audio (128kbps)'
                            : '16-bit 44.1kHz Studio WAV Audio'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isRendering}
                          aria-pressed={effectiveFormat === 'wav'}
                          onClick={() => setSelectedFormat('wav')}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                            effectiveFormat === 'wav'
                              ? 'bg-aurora-teal/20 border-aurora-teal/50 text-aurora-teal shadow-xs'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                          }`}
                        >
                          WAV (16-bit 44.1kHz)
                        </button>
                        <button
                          type="button"
                          disabled={isRendering}
                          aria-pressed={effectiveFormat === 'mp3'}
                          onClick={() => setSelectedFormat('mp3')}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                            effectiveFormat === 'mp3'
                              ? 'bg-aurora-teal/20 border-aurora-teal/50 text-aurora-teal shadow-xs'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                          }`}
                        >
                          MP3 (128 kbps)
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Length Control (Admin accounts only) */}
                  {isSignedIn && isAdminAccount && (
                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-300">
                        <span className="font-semibold text-slate-200">Length</span>
                        <span className="text-[11px] font-mono text-aurora-teal">
                          {durationDisplayLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {ADMIN_LENGTH_OPTIONS.map((opt) => (
                          <button
                            key={opt.seconds}
                            type="button"
                            disabled={isRendering}
                            aria-pressed={effectiveDurationSeconds === opt.seconds}
                            onClick={() => setSelectedDurationSeconds(opt.seconds)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                              effectiveDurationSeconds === opt.seconds
                                ? 'bg-aurora-teal/20 border-aurora-teal/50 text-aurora-teal shadow-xs'
                                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="font-semibold flex items-center gap-1.5 text-slate-200">
                        <FileAudio className="w-3.5 h-3.5 text-aurora-teal" />
                        <span>Download Clip Specification</span>
                      </span>
                      <span className="font-mono text-aurora-teal font-bold">
                        {durationDisplayLabel} • ~{estimatedMb} MB
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {effectiveFormat === 'mp3'
                        ? 'Compact MP3 Audio (128kbps)'
                        : '16-bit 44.1kHz Studio WAV Audio'}{' '}
                      starting at 0.0s with a smooth 0.5-second fade-in and 1.5-second fade-out.
                    </p>
                  </div>

                  {/* Mix Composition Summary */}
                  <div className="p-3 rounded-2xl bg-slate-950/50 border border-slate-800/80 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="text-slate-400">Tone Composition:</span>
                      <span className="font-semibold text-aurora-teal">
                        {safeBaseFreq}Hz &bull; {safeBrainwaveModeName}
                        {effectiveMusicalMode ? ' • Musical Mode' : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="text-slate-400">Nature Layers:</span>
                      <span className="text-slate-200 truncate max-w-[220px]">
                        {safeActiveNatureSounds
                          .filter((s) => s && s.enabled)
                          .map((s) => s.name || s.id || 'Layer')
                          .join(', ') || 'Pure Frequency'}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {isRendering && (
                    <div className="p-3 rounded-2xl bg-slate-950/90 border border-aurora-teal/40">
                      <div className="flex items-center justify-between text-xs text-aurora-teal mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-aurora-teal" />
                          <span>
                            Preparing {durationDisplayLabel}{' '}
                            {effectiveFormat === 'mp3' ? 'Compact MP3' : 'Studio WAV'} clip...
                          </span>
                        </span>
                        <span className="font-mono font-semibold">{progress}%</span>
                      </div>
                      <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-aurora-teal to-emerald-400 h-full transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Error Message */}
                  {errorMessage && (
                    <div className="p-3 bg-rose-950/50 border border-rose-500/50 rounded-2xl text-xs text-rose-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Action Buttons (Download button stays visible and disabled when 5 of 5 used) */}
                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isRendering}
                      className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport(false)}
                      disabled={
                        isRendering ||
                        isQuotaSyncing ||
                        isQuotaUnavailable ||
                        !isSignedIn ||
                        isQuotaDepleted
                      }
                      className="flex-1 py-3 bg-gradient-to-r from-aurora-teal via-teal-300 to-cosmic-lavender hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed text-midnight text-xs font-bold rounded-xl shadow-lg shadow-aurora-teal/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                    >
                      {isRendering ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-midnight" />
                          <span>Preparing ({progress}%)...</span>
                        </>
                      ) : isQuotaUnavailable ? (
                        <>
                          <Download className="w-4 h-4 text-midnight" />
                          <span>Downloads Paused</span>
                        </>
                      ) : isCurrentTrackUnlocked && !isQuotaDepleted ? (
                        <>
                          <Download className="w-4 h-4 text-midnight" />
                          <span>Re-download {durationShortLabel} Clip</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 text-midnight" />
                          <span>
                            Download {durationShortLabel} {effectiveFormat.toUpperCase()} Clip
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: SAVED CLIPS / VAULT VIEW */}
          {activeTab === 'vault' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-aurora-teal" />
                    <span>Saved 60s Clips</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Previously unlocked clips cached in this browser for instant re-download.
                  </p>
                </div>

                {safeVaultTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllVault}
                    className="text-[11px] text-slate-500 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Remove all tracks from cache"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>

              {vaultAudioUrl && (
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1 text-aurora-teal font-medium">
                      <Music className="w-3 h-3" />
                      <span>Playing Saved Clip</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (vaultAudioRef.current) vaultAudioRef.current.pause();
                        setVaultPlayingId(null);
                      }}
                      className="text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                  <audio
                    ref={vaultAudioRef}
                    controls
                    src={vaultAudioUrl}
                    className="w-full h-8 rounded-lg accent-aurora-teal bg-slate-950"
                    onEnded={() => setVaultPlayingId(null)}
                  />
                </div>
              )}

              {safeVaultTracks.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-slate-950/40 border border-dashed border-slate-800 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800/80 text-slate-500 flex items-center justify-center mx-auto">
                    <FolderDown className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-300">No Saved Clips Yet</h4>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
                      Downloaded 60-second clips appear here so you can replay or re-download them anytime.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('export')}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-aurora-teal text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
                  >
                    Download a 60s Clip
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[50dvh] overflow-y-auto pr-1">
                  {safeVaultTracks.map((track) => {
                    if (!track || typeof track !== 'object' || !track.id) return null;
                    const isCurrentPlaying = vaultPlayingId === track.id;
                    const isLoadingThis = vaultLoadingId === track.id;
                    const trackFormat = track.format === 'mp3' ? 'mp3' : 'wav';
                    const trackTitle = track.title || 'Sanctuary Track';
                    const trackDuration =
                      typeof track.durationSeconds === 'number' && !isNaN(track.durationSeconds)
                        ? track.durationSeconds
                        : 60;
                    const trackBytes =
                      typeof track.fileSizeBytes === 'number' && !isNaN(track.fileSizeBytes)
                        ? track.fileSizeBytes
                        : 0;

                    return (
                      <div
                        key={track.id}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isCurrentPlaying
                            ? 'bg-aurora-teal/10 border-aurora-teal/50'
                            : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-xs text-slate-200 truncate">
                              {trackTitle}
                            </span>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-sm uppercase bg-sky-950 border border-sky-500/40 text-sky-300">
                              {trackFormat}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 font-mono">
                            <span>{offlineVault.formatDuration(trackDuration)}</span>
                            <span>&bull;</span>
                            <span>{offlineVault.formatBytes(trackBytes)}</span>
                            {track.baseFreq && (
                              <>
                                <span>&bull;</span>
                                <span>{track.baseFreq}Hz</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePlayVaultTrack(track)}
                            disabled={isLoadingThis}
                            className={`p-2 rounded-lg border transition-all cursor-pointer ${
                              isCurrentPlaying
                                ? 'bg-aurora-teal text-midnight border-aurora-teal'
                                : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white hover:bg-slate-750'
                            }`}
                            title={isCurrentPlaying ? 'Pause audio' : 'Play saved clip'}
                          >
                            {isLoadingThis ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-aurora-teal" />
                            ) : isCurrentPlaying ? (
                              <Pause className="w-3.5 h-3.5 text-midnight" />
                            ) : (
                              <Play className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleDownloadVaultTrack(track, e)}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-aurora-teal border border-slate-700 transition-colors cursor-pointer"
                            title="Re-download clip to device storage"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleDeleteVaultTrack(track.id, e)}
                            className="p-2 rounded-lg bg-slate-900/80 hover:bg-rose-950/60 text-slate-500 hover:text-rose-400 border border-slate-800 hover:border-rose-500/40 transition-colors cursor-pointer"
                            title="Delete from saved clips"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClearVaultOpen}
        title="Clear Saved Clips"
        message="Are you sure you want to remove all saved audio clips from your browser cache?"
        confirmLabel="Remove All Clips"
        variant="danger"
        onConfirm={executeClearAllVault}
        onCancel={() => setConfirmClearVaultOpen(false)}
      />
    </div>
  );
};
