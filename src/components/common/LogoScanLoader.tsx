import Image from "next/image";

const DOTS = [0, 1, 2, 3, 4];

/**
 * The app's full-screen loader: the Bhoomitraa leaf with a yellow scan beam
 * moving over it, the caller's title and optional second line, and pulsing
 * dots. It sits above dialogs and cannot be closed while shown. It has no text
 * of its own: each screen passes its message keys. `scan={false}` shows the
 * logo still. The look follows docs/loader/soil-test-scan-loader-prototype.html;
 * the beam, dots and card shadow live in admin-globals.css (logo-scan-*,
 * animate-logo-scan, animate-logo-shine, animate-logo-dot,
 * shadow-logo-scan-card).
 */
export default function LogoScanLoader({
  title,
  description,
  scan = true,
}: {
  title: string;
  /** The second line, e.g. the title in the other language. */
  description?: string;
  scan?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-999999 flex items-center justify-center bg-gray-900/45 p-4 backdrop-blur-xs">
      <div
        role="status"
        aria-live="polite"
        className="shadow-logo-scan-card w-full max-w-100 rounded-3xl bg-white px-7 pt-9 pb-8 text-center dark:bg-gray-900"
      >
        {/* 120 × 120: the beam's percentages are of this box. */}
        <div aria-hidden="true" className="relative mx-auto size-30">
          <Image
            src="/images/logo/logo-scan-base.png"
            alt=""
            width={120}
            height={120}
            loading="eager"
            className="block size-30"
          />
          {scan && (
            <span className="logo-scan-beam animate-logo-scan z-1">
              <span className="logo-scan-core animate-logo-shine" />
            </span>
          )}
        </div>
        <p className="mt-5.5 text-[22px] leading-[normal] font-bold text-gray-900 dark:text-white">
          {title}
        </p>
        {description && (
          <p className="mt-0.5 text-base leading-[normal] text-gray-600 dark:text-gray-400">
            {description}
          </p>
        )}
        <div aria-hidden="true" className="mt-5.5 flex justify-center gap-2.25">
          {DOTS.map((dot) => (
            <span
              key={dot}
              className="logo-scan-dot animate-logo-dot size-2.5 rounded-full"
              style={{ animationDelay: `${dot * 150}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
