import { HugeiconsIcon } from '@hugeicons/react'
import { ChevronDownIcon, CopyIcon, GitBranchIcon } from '@hugeicons/core-free-icons'

import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator, GlassButtonGroupText } from '@/components/liquid-glass'

// Clear glass on the page's own colour, with nothing behind it to bend. Top: a split button, the main action
// and its options in one body. Bottom: text that is not a button, and the three sizes.
export default function Demo() {
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="flex flex-wrap items-center justify-center gap-4">
        <GlassButtonGroup size="lg">
          <GlassButtonGroupItem>Follow</GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem aria-label="Follow options">
            <HugeiconsIcon icon={ChevronDownIcon} />
          </GlassButtonGroupItem>
        </GlassButtonGroup>
        <GlassButtonGroup size="lg">
          <GlassButtonGroupText>
            <HugeiconsIcon icon={GitBranchIcon} />
            main
          </GlassButtonGroupText>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem>
            <HugeiconsIcon icon={CopyIcon} />
            Copy
          </GlassButtonGroupItem>
        </GlassButtonGroup>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <GlassButtonGroup key={size} size={size}>
            <GlassButtonGroupItem>Cut</GlassButtonGroupItem>
            <GlassButtonGroupItem>Copy</GlassButtonGroupItem>
            <GlassButtonGroupItem>Paste</GlassButtonGroupItem>
          </GlassButtonGroup>
        ))}
      </div>
    </div>
  )
}
