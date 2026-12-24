import { HugeiconsIcon } from '@hugeicons/react'
import { Home03Icon, Mail01Icon, Search01Icon, UserIcon } from '@hugeicons/core-free-icons'

import { GlassTabBar } from '@/components/liquid-glass/glass-tab-bar'

const items = [
  { value: 'home', label: 'Home', icon: <HugeiconsIcon icon={Home03Icon} /> },
  { value: 'search', label: 'Search', icon: <HugeiconsIcon icon={Search01Icon} /> },
  { value: 'inbox', label: 'Inbox', icon: <HugeiconsIcon icon={Mail01Icon} /> },
  { value: 'profile', label: 'Profile', icon: <HugeiconsIcon icon={UserIcon} /> },
] as const

// The same bar twice; only the lens differs, so press or drag to see it.
export default function Demo() {
  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-14 py-14">
      <GlassTabBar items={items} aria-label="Frosted lens" />
      <GlassTabBar items={items} aria-label="Liquid lens" lens="liquid" />
    </div>
  )
}
