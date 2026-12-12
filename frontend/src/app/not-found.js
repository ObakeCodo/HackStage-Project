import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-z-canvas px-6">
      <div className="text-center">
        <p className="z-label">404</p>
        <h1 className="mt-2 font-display text-[28px] font-medium text-z-text">This page doesn&apos;t exist</h1>
        <Link href="/" data-testid="not-found-home-link" className="mt-4 inline-block text-[14px] text-z-t3 underline underline-offset-4 hover:text-z-t2">
          Back to Zephyr
        </Link>
      </div>
    </main>
  );
}
