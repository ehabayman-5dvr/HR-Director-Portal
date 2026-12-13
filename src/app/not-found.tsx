import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[var(--br)]">
        404 · NOT FOUND
      </span>
      <h1 className="m-0 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.03em]">
        Page not found
      </h1>
      <p className="m-0 text-sm text-[var(--t2)]">
        The page you are looking for does not exist or has been moved.
      </p>
      <Button asChild variant="secondary" className="mt-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Careers
        </Link>
      </Button>
    </main>
  );
}
