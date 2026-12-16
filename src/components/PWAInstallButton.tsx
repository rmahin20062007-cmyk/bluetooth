import { useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  Monitor,
  Smartphone,
  Check,
  X,
  FolderArchive,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  buildAndroidShellRunner,
  buildCrossPlatformZipBundle,
  buildInteractivePythonCli,
  buildPortableHtmlApp,
  triggerBlobDownload,
  triggerFileDownload,
} from '../utils/exporters';

interface PWAInstallButtonProps {
  deviceName?: string;
  passwordHint?: string;
}

export function PWAInstallButton({
  deviceName = 'Headphones',
  passwordHint = 'MyS3cret!',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [downloadedItem, setDownloadedItem] = useState<
    'bundle' | 'html' | 'python' | 'android_sh' | null
  >(null);

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;
  const standaloneUrl =
    typeof window !== 'undefined' ? window.location.origin : '/';

  const handleDownloadBundle = () => {
    const zipBlob = buildCrossPlatformZipBundle(deviceName, passwordHint);
    triggerBlobDownload('LinkGuard-Windows-Android.zip', zipBlob);
    setDownloadedItem('bundle');
    setTimeout(() => setDownloadedItem(null), 3000);
  };

  const handleDownloadHtml = () => {
    const html = buildPortableHtmlApp(deviceName, passwordHint);
    triggerFileDownload('LinkGuard.html', html, 'text/html;charset=utf-8');
    setDownloadedItem('html');
    setTimeout(() => setDownloadedItem(null), 2500);
  };

  const handleDownloadPython = () => {
    const py = buildInteractivePythonCli();
    triggerFileDownload('device_auth.py', py, 'text/x-python;charset=utf-8');
    setDownloadedItem('python');
    setTimeout(() => setDownloadedItem(null), 2500);
  };

  const handleDownloadAndroidSh = () => {
    const sh = buildAndroidShellRunner();
    triggerFileDownload('run-android-termux.sh', sh, 'text/x-shellscript;charset=utf-8');
    setDownloadedItem('android_sh');
    setTimeout(() => setDownloadedItem(null), 2500);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Download (Win &amp; Android)</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="download-modal-title"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />

            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="download-modal-title" className="text-lg font-semibold text-slate-900">
                  Download for Windows &amp; Android
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  All launchers, offline HTML app, and Python CLI combined in one package.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close download dialog"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {/* Primary Combined Windows + Android Package */}
              <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/60 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                      <FolderArchive className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        All-in-One Bundle (LinkGuard-Windows-Android.zip)
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Combines <span className="font-mono">.html</span>,{' '}
                        <span className="font-mono">.bat</span> (Windows),{' '}
                        <span className="font-mono">.sh</span> (Android Termux), and{' '}
                        <span className="font-mono">.py</span> (Python CLI).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadBundle}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {downloadedItem === 'bundle' ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Downloaded ZIP</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download ZIP</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs text-slate-600 pt-2 border-t border-sky-200/70 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-800">Windows:</span> Extract ZIP →
                    double-click <span className="font-mono text-slate-800">Launch-Windows-App.bat</span>.
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Android:</span> Open{' '}
                    <span className="font-mono text-slate-800">LinkGuard.html</span> in Chrome (or
                    run <span className="font-mono text-slate-800">run-android-termux.sh</span>).
                  </div>
                </div>
              </div>

              {/* Native App Install (Windows Edge/Chrome & Android Chrome) */}
              {!isInstalled && (
                <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Monitor className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Install Live App (Windows &amp; Android Home Screen)
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {isInstallable
                          ? 'Ready to install directly as a standalone Windows or Android app synced with the Master Process.'
                          : isIOS
                            ? 'In Safari, tap Share then Add to Home Screen.'
                            : isInIframe
                              ? 'Open the standalone URL in Chrome (Android) or Edge/Chrome (Windows), then tap Install App.'
                              : 'Use your browser menu → Install LinkGuard / Add to Home Screen.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isInstallable && (
                      <button
                        type="button"
                        onClick={() => void install()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Install Now</span>
                      </button>
                    )}

                    {isInIframe && (
                      <a
                        href={standaloneUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Standalone URL</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Direct Individual Files */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-colors text-left flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">Offline App</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">.html</div>
                    </div>
                  </div>
                  {downloadedItem === 'html' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadAndroidSh}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-colors text-left flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">Android CLI</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">.sh</div>
                    </div>
                  </div>
                  {downloadedItem === 'android_sh' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPython}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-colors text-left flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">Python Core</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">.py</div>
                    </div>
                  </div>
                  {downloadedItem === 'python' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
