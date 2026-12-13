'use client';

import * as React from 'react';
import Image from 'next/image';

interface CvSample {
  file: string;
  name: string;
  spec: string;
  lvl: string;
  yrs: number;
  hue: number;
}

interface SortedEntry extends CvSample {
  uid: string;
}

const SAMPLES: readonly CvSample[] = [
  {
    file: 'Sara_Ahmed_CV.pdf',
    name: 'Sara Ahmed',
    spec: 'UI/UX Design',
    lvl: 'Senior',
    yrs: 9,
    hue: 330,
  },
  {
    file: 'Omar.Khaled-Resume.docx',
    name: 'Omar Khaled',
    spec: 'Software Engineering',
    lvl: 'Mid',
    yrs: 5,
    hue: 210,
  },
  {
    file: 'Nour_Hassan_2026.pdf',
    name: 'Nour Hassan',
    spec: 'Marketing',
    lvl: 'Junior',
    yrs: 2,
    hue: 20,
  },
  {
    file: 'Youssef_Adel_CV.pdf',
    name: 'Youssef Adel',
    spec: 'Finance',
    lvl: 'Lead',
    yrs: 12,
    hue: 160,
  },
  {
    file: 'Mariam-Tarek.docx',
    name: 'Mariam Tarek',
    spec: 'Data Analysis',
    lvl: 'Mid',
    yrs: 4,
    hue: 270,
  },
];

const DOC_LINE_WIDTHS = Array.from({ length: 9 }, (_, i) => 55 + ((i * 37) % 45));

const INITIAL_SORTED: SortedEntry[] = [
  { ...SAMPLES[3]!, uid: 'init-youssef' },
  { ...SAMPLES[2]!, uid: 'init-nour' },
  { ...SAMPLES[1]!, uid: 'init-omar' },
];

function getSampleInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

export function LoginCvShowcase() {
  const [activeCard, setActiveCard] = React.useState<{
    sample: CvSample;
    uid: string;
    phase: 'enter' | 'in' | 'out';
    scanning: boolean;
    visibleTags: number;
  }>({
    sample: SAMPLES[0]!,
    uid: 'init-sara',
    phase: 'in',
    scanning: false,
    visibleTags: 3,
  });

  const [sortedRows, setSortedRows] = React.useState<SortedEntry[]>(INITIAL_SORTED);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let cancelled = false;
    const timers = new Set<number>();

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          timers.delete(id);
          resolve();
        }, ms);
        timers.add(id);
      });

    async function runLoop() {
      let idx = 4; // Start by bringing Mariam Tarek onto the scanner next, matching prototype rhythm
      let cycle = 0;

      // Let the initial SSR card breathe briefly before cycling
      await wait(1100);
      if (cancelled) return;
      setActiveCard((prev) => ({ ...prev, phase: 'out' }));
      await wait(600);

      while (!cancelled) {
        const sample = SAMPLES[idx % SAMPLES.length]!;
        const uid = `cycle-${cycle}-${sample.file}`;
        idx += 1;
        cycle += 1;

        setActiveCard({
          sample,
          uid,
          phase: 'enter',
          scanning: false,
          visibleTags: 0,
        });

        await wait(40);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, phase: 'in' } : prev));

        await wait(650);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, scanning: true } : prev));

        await wait(900);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, visibleTags: 1 } : prev));

        await wait(260);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, visibleTags: 2 } : prev));

        await wait(260);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, visibleTags: 3 } : prev));

        await wait(1300);
        if (cancelled) return;
        setActiveCard((prev) => (prev.uid === uid ? { ...prev, phase: 'out' } : prev));
        setSortedRows((prev) => [{ ...sample, uid: `sorted-${uid}` }, ...prev].slice(0, 3));

        await wait(600);
      }
    }

    void runLoop();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const cardPhaseClass =
    activeCard.phase === 'in'
      ? 'is-in'
      : activeCard.phase === 'out'
        ? 'is-out'
        : '';

  return (
    <aside
      aria-hidden="true"
      className="login-showcase hidden flex-col justify-between gap-8 px-10 py-10 lg:flex xl:px-14"
    >
      <span className="login-orb-a" />
      <span className="login-orb-b" />

      <div className="relative flex items-center gap-3.5">
        <Image
          src="/brand/logo-dark.png"
          alt=""
          width={40}
          height={40}
          priority
          className="h-10 w-10 object-contain"
        />
        <div className="flex flex-col leading-tight">
          <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold">
            5D Talent
          </strong>
          <span className="text-[11px] uppercase tracking-[0.08em] text-white/50">
            HR WORKSPACE
          </span>
        </div>
      </div>

      <div className="relative mx-auto grid w-full max-w-[520px] grid-cols-1 gap-[18px]">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/45">
          <span className="login-live-dot" />
          Reading incoming CVs
        </div>

        <div className="relative h-[196px]">
          <div key={activeCard.uid} className={`login-cv-card ${cardPhaseClass}`}>
            <div className="relative overflow-hidden rounded-[10px] bg-white/[0.92] px-2.5 py-3">
              <div className="mb-[9px] h-1.5 w-[70%] rounded-[2px] bg-[#161616]" />
              {DOC_LINE_WIDTHS.map((width, index) => (
                <div
                  key={index}
                  className="mb-1.5 h-1 rounded-[2px] bg-[#DCDCE3]"
                  style={{ width: `${width}%` }}
                />
              ))}
              <div
                className={`login-scan-beam ${activeCard.scanning ? 'is-scanning' : ''}`}
              />
            </div>

            <div className="flex min-w-0 flex-col justify-center gap-3">
              <div className="truncate font-mono text-xs text-white/55">
                {activeCard.sample.file}
              </div>
              <div className="font-[family-name:var(--font-display)] text-[20px] font-semibold leading-tight tracking-[-0.02em]">
                {activeCard.sample.name}
              </div>
              <div className="flex min-h-[26px] flex-wrap gap-1.5">
                <span
                  className={`login-cv-tag is-hl ${activeCard.visibleTags >= 1 ? 'is-popped' : ''}`}
                >
                  {activeCard.sample.spec}
                </span>
                <span
                  className={`login-cv-tag ${activeCard.visibleTags >= 2 ? 'is-popped' : ''}`}
                >
                  {activeCard.sample.lvl}
                </span>
                <span
                  className={`login-cv-tag ${activeCard.visibleTags >= 3 ? 'is-popped' : ''}`}
                >
                  {activeCard.sample.yrs} yrs exp
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/45">
          Sorted
        </div>

        <div className="grid gap-2">
          {sortedRows.map((row) => (
            <div
              key={row.uid}
              className="login-sorted-row grid grid-cols-[28px_1fr_auto_auto] items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.035] px-3.5 py-2.5 text-[13px]"
            >
              <span
                className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-white"
                style={{
                  background: `linear-gradient(140deg, hsl(${row.hue} 70% 58%), hsl(${row.hue + 40} 70% 46%))`,
                }}
              >
                {getSampleInitials(row.name)}
              </span>
              <span className="truncate font-medium">{row.name}</span>
              <span className="text-xs text-white/55">
                {row.spec} · {row.lvl}
              </span>
              <span className="font-mono text-xs text-[#FF8AB0]">{row.yrs}y</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative flex flex-col gap-3">
        <h2 className="m-0 font-[family-name:var(--font-display)] text-[clamp(26px,2.6vw,34px)] font-semibold leading-[1.12] tracking-[-0.03em]">
          Every CV, <em className="not-italic text-[#FF2F75]">read and sorted</em>{' '}
          before you open it.
        </h2>
        <p className="m-0 max-w-[440px] text-[15px] leading-[1.6] text-white/60">
          Specialization, seniority and years of experience are pulled from each
          file, so you can filter hundreds of candidates in seconds.
        </p>
      </div>
    </aside>
  );
}
