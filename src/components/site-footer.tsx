import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 flex items-center justify-center px-6 pt-10 pb-4">
      <a
        href="https://5d-vr.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Powered by 5D VR (opens in a new tab)"
        className="group inline-flex items-center gap-3 rounded-[10px] border border-[var(--b)] bg-[var(--s)]/85 px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-[var(--t2)] backdrop-blur-sm transition-all hover:border-[var(--b2)] hover:bg-[var(--s)] hover:text-[var(--t)]"
      >
        <span className="font-[family-name:var(--font-mono)] uppercase">
          POWERED BY
        </span>

        <span className="flex items-center">
          <Image
            src="/brand/logo-dark.png"
            alt="5D VR"
            width={24}
            height={24}
            className="brand-mark-dark h-6 w-6 object-contain"
          />
          <Image
            src="/brand/logo-light.png"
            alt="5D VR"
            width={24}
            height={24}
            className="brand-mark-light h-6 w-6 object-contain"
          />
        </span>

        <span className="font-[family-name:var(--font-mono)] tracking-[0.06em] text-[var(--t3)]">
          · {year}
        </span>

        <ArrowUpRight
          className="h-3.5 w-3.5 text-[var(--t3)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--br)]"
          aria-hidden="true"
        />
      </a>
    </footer>
  );
}
