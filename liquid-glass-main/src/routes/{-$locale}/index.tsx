import { createFileRoute } from '@tanstack/react-router'
import { AgentGui } from '#/site/agent-gui'

export const Route = createFileRoute('/{-$locale}/')({
  head: () => ({
    meta: [
      { title: 'NextAgent — Liquid Glass GUI' },
      { name: 'description', content: 'Autonomous multi-agent AI engineer with Liquid Glass UI.' },
    ],
  }),
  component: AgentGui,
})
