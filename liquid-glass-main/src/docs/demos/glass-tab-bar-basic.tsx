import { HugeiconsIcon } from '@hugeicons/react'
import { FavouriteIcon, LibraryIcon, MusicNote03Icon, UserIcon } from '@hugeicons/core-free-icons'

import { GlassTabBar, GlassTabBarPanel } from '@/components/liquid-glass/glass-tab-bar'

const items = [
  { value: 'music', label: 'Music', icon: <HugeiconsIcon icon={MusicNote03Icon} /> },
  { value: 'library', label: 'Library', icon: <HugeiconsIcon icon={LibraryIcon} /> },
  { value: 'saved', label: 'Saved', icon: <HugeiconsIcon icon={FavouriteIcon} /> },
  { value: 'profile', label: 'Profile', icon: <HugeiconsIcon icon={UserIcon} /> },
] as const

const COLS = 13
const ROWS = 7

/** 1 around the middle of the grid, falling to 0 at its edge. */
const fade = (col: number, row: number) => {
  const distance = Math.hypot((col - (COLS - 1) / 2) / (COLS / 2), (row - (ROWS - 1) / 2) / (ROWS / 2))
  return Math.min(1, Math.max(0, (1 - distance) / 0.45))
}

// Press a tab, or drag the chosen one along the bar and past either end: the bar stretches after
// the pointer and springs back. The panels hold each section's content; only their names here.
// Behind the bar, only the Press demo's fine grid on the page's own colour, centred on it: plain
// DOM, every cell draws its own top and left line, fainter towards the edge.
export default function Demo() {
  return (
    <div className="relative isolate flex h-[22rem] w-full max-w-xl items-center justify-center">
      <div aria-hidden className="absolute top-1/2 left-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]">
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <span key={i} className="relative size-10" style={{ opacity: fade(i % COLS, Math.floor(i / COLS)) }}>
            <span className="absolute inset-x-0 top-0 h-px bg-black/10 dark:bg-white/10" />
            <span className="absolute inset-y-0 left-0 w-px bg-black/10 dark:bg-white/10" />
          </span>
        ))}
      </div>
      <GlassTabBar items={items} aria-label="Music library">
        {items.map((item) => (
          <GlassTabBarPanel key={item.value} value={item.value} className="sr-only">
            {item.label}
          </GlassTabBarPanel>
        ))}
      </GlassTabBar>
    </div>
  )
}
