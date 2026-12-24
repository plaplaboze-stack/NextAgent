import { createFileRoute } from '@tanstack/react-router'

import { DocsShell } from '#/site/doc-page'
import { alternateLinks, localeFromParam, shareMeta } from '#/site/i18n'
import { SponsorsPage } from '#/site/sponsors'
import { UI } from '#/site/ui'

export const Route = createFileRoute('/{-$locale}/sponsors')({
  head: ({ params }) => {
    const locale = localeFromParam(params.locale) ?? 'en'
    const t = UI[locale].sponsors
    const title = `${t.title} — Liquid Glass UI`
    return {
      meta: [{ title }, { name: 'description', content: t.description }, { property: 'og:title', content: title }, { property: 'og:description', content: t.description }, ...shareMeta('/sponsors', locale)],
      links: alternateLinks('/sponsors', locale),
    }
  },
  component: Sponsors,
})

function Sponsors() {
  const { locale } = Route.useRouteContext()
  return (
    <DocsShell locale={locale}>
      <SponsorsPage locale={locale} />
    </DocsShell>
  )
}
