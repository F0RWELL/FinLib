"use client";

/**
 * Mobile-first device shell. On a phone it is full-bleed; on a laptop it
 * renders a centered ~430px "device" with a bezel so the web app looks and
 * feels like a real native app while we demo it on a desktop screen.
 *
 * The frame is `relative` + `overflow-hidden` so floating action buttons and
 * bottom sheets can be absolutely anchored to the device, not the viewport.
 */
export function PhoneFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex w-full justify-center bg-slate-200/70 sm:min-h-screen sm:items-center sm:py-6">
      {/*
        On mobile the frame height is the dynamic viewport (100dvh, set in
        globals.css) and the page body can't scroll — only the inner content
        area scrolls. That keeps the header and the floating "+" button pinned
        to what the user actually sees, with nothing cut off top or bottom and
        no drift on scroll. On desktop (sm:) it becomes a fixed-size device.
      */}
      <div
        className={`app-canvas relative flex w-full max-w-[430px] flex-col overflow-hidden sm:h-[860px] sm:max-h-[94vh] sm:rounded-[2.75rem] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl ${
          className ?? ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
