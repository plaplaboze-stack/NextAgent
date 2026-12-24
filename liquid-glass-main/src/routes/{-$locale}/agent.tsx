import { createFileRoute } from '@tanstack/react-router'
import { AgentGui } from '#/site/agent-gui'

export const Route = createFileRoute('/{-$locale}/agent')({
  head: () => ({
    meta: [{ title: 'NextAgent — Liquid Glass GUI' }],
  }),
  component: AgentGui,
})
