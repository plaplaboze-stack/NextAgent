import { Link } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight02Icon, ArrowUpRight01Icon } from '@hugeicons/core-free-icons'
import type { ComponentProps, JSX } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { localeParam, type Locale } from './i18n'
import { exactActive } from './links'
import { UI } from './ui'

// Sponsors: who they are, and every place the site shows them. One list feeds /sponsors, the
// panel beside each docs page and the logos at the end of one, so a new sponsor is one entry
// here (plus its row in the README, which GitHub cannot read from this file).
//
// What a tier gets is written in UI[locale].sponsors.tiers, and the same words are the tier's
// description on GitHub Sponsors: change them in both places or in neither.

/** Where a sponsorship is started. Also `.github/FUNDING.yml`, which puts the button on the repo. */
export const SPONSOR_URL = 'https://github.com/sponsors/bilalgursen'

/** Highest first. `columns` is how many logos share a row on /sponsors. */
export const TIERS = [
  { id: 'platinum', columns: 2 },
  { id: 'gold', columns: 2 },
  { id: 'silver', columns: 3 },
] as const

export type TierId = (typeof TIERS)[number]['id']

export type Sponsor = {
  name: string
  /** Their site. `utm_source` is added on the way out. */
  url: string
  tier: TierId
  /** The logo as an SVG on a 320 × 96 canvas, drawn in `currentColor` so it follows the theme. */
  logo: (props: ComponentProps<'svg'>) => JSX.Element
}

// ── Logos: each sponsor's own mark, redrawn in currentColor on the 320 × 96 canvas ──

function ThriveOnDevLogo(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 320 96" fill="currentColor" {...props}>
      <g transform="translate(15.04 28.2) scale(1.8)">
        <path fillRule="evenodd" clipRule="evenodd" d="M0 5.5C0 2.46242 2.46242 0 5.5 0C8.53758 0 11 2.46242 11 5.5C11 8.53758 8.53758 11 5.5 11C2.46242 11 0 8.53758 0 5.5Z" />
        <path fillRule="evenodd" clipRule="evenodd" d="M11.7502 13.361L16.6334 18.2443C18.0194 19.6303 17.0378 22 15.0778 22H5.31124C3.3513 22 2.36966 19.6303 3.75566 18.2443L8.63887 13.3611C9.49802 12.502 10.891 12.5019 11.7502 13.361ZM22 5.31133V15.0779C22 17.0379 19.6302 18.0194 18.2443 16.6335L13.3611 11.7503C12.502 10.8911 12.502 9.4981 13.3611 8.63896L18.2443 3.75575C19.6303 2.36966 22 3.35139 22 5.31133Z" />
        <path d="M37.9428 18.6456V6.66565H33V3.98482H45.9015V6.66565H40.9797V18.6456H37.9428ZM46.9695 18.6456V3.98482L49.8388 3.3565V8.63438C50.6626 7.8943 51.6819 7.52435 52.8966 7.52435C53.7484 7.52435 54.4988 7.70933 55.1481 8.07937C55.7974 8.44941 56.3035 8.95902 56.6665 9.60828C57.0295 10.2575 57.2111 11.015 57.2111 11.8807V18.6456H54.3418V12.2996C54.3418 11.5875 54.1394 11.0255 53.7344 10.6136C53.3295 10.2018 52.7779 9.99574 52.0798 9.99574C51.5911 9.99574 51.1583 10.09 50.7813 10.2785C50.4043 10.467 50.0901 10.7357 49.8388 11.0848V18.6456H46.9695ZM58.9493 18.6456V7.73379H61.8186V8.94854C62.1677 8.47378 62.5866 8.11078 63.0752 7.85946C63.5639 7.60813 64.1154 7.48246 64.7298 7.48246C65.2604 7.49646 65.6583 7.58014 65.9236 7.73379V10.2471C65.7142 10.1494 65.4838 10.076 65.2325 10.0272C64.9771 9.97791 64.7176 9.95336 64.4575 9.95386C63.899 9.95386 63.3894 10.0935 62.9286 10.3727C62.4679 10.652 62.0979 11.0499 61.8186 11.5665V18.6456H58.9493ZM67.0544 18.6456V7.73379H69.9237V18.6456H67.0544ZM68.4786 6.43526C68.0318 6.43526 67.6479 6.27466 67.3267 5.95355C67.0055 5.63235 66.845 5.24841 66.845 4.80163C66.845 4.34086 67.0056 3.9534 67.3267 3.63924C67.6479 3.32508 68.0318 3.168 68.4786 3.168C68.9394 3.168 69.3268 3.32508 69.641 3.63924C69.9552 3.9534 70.1122 4.34086 70.1122 4.80163C70.1122 5.24841 69.9552 5.63235 69.641 5.95355C69.3268 6.27475 68.9394 6.43526 68.4786 6.43526ZM75.2643 18.6456L70.5938 7.73379H73.7144L76.7094 15.0014L79.6835 7.73379H82.7413L78.0498 18.6456H75.2643ZM88.4588 18.8551C87.3697 18.8551 86.3819 18.6037 85.4953 18.1011C84.6087 17.5984 83.907 16.9213 83.3904 16.0695C82.8738 15.2178 82.6155 14.2614 82.6155 13.2002C82.6155 12.139 82.8633 11.1826 83.359 10.3308C83.8547 9.4791 84.5283 8.80194 85.3801 8.29928C86.2318 7.79662 87.1812 7.5453 88.2284 7.5453C89.2756 7.5453 90.2041 7.80358 91.014 8.32022C91.8239 8.83678 92.4627 9.53498 92.9304 10.4146C93.3981 11.2943 93.632 12.2925 93.632 13.4096V14.1636H85.5476C85.6713 14.5927 85.8815 14.9918 86.1655 15.3365C86.4517 15.6856 86.8078 15.9577 87.2336 16.1533C87.6595 16.3487 88.1168 16.4465 88.6054 16.4465C89.0941 16.4465 89.5444 16.3697 89.9563 16.2161C90.3682 16.0626 90.7208 15.8461 91.014 15.5668L92.899 17.2843C92.2288 17.8288 91.5411 18.2267 90.836 18.4781C90.1308 18.7294 89.3385 18.8551 88.4588 18.8551ZM85.5057 12.1111H90.8046C90.7069 11.6782 90.5288 11.2978 90.2705 10.9696C90.0122 10.6415 89.705 10.3832 89.3489 10.1947C88.9929 10.0062 88.5985 9.91197 88.1656 9.91197C87.7188 9.91197 87.3139 10.0027 86.9509 10.1842C86.5879 10.3658 86.2842 10.6205 86.0398 10.9487C85.7954 11.2768 85.6174 11.6643 85.5057 12.1111ZM102.324 18.876C101.234 18.876 100.222 18.684 99.2867 18.3C98.3513 17.9161 97.5309 17.3785 96.8258 16.6874C96.1206 15.9962 95.5691 15.1934 95.1712 14.2788C94.7733 13.3642 94.5743 12.3764 94.5743 11.3152C94.5743 10.254 94.7733 9.26622 95.1712 8.35164C95.5691 7.43706 96.1207 6.63423 96.8258 5.94308C97.5309 5.25193 98.3512 4.71434 99.2867 4.33039C100.222 3.94645 101.234 3.75443 102.324 3.75443C103.413 3.75443 104.428 3.94645 105.371 4.33039C106.313 4.71434 107.137 5.25193 107.842 5.94308C108.547 6.63423 109.095 7.43706 109.486 8.35164C109.877 9.26622 110.073 10.254 110.073 11.3152C110.073 12.3764 109.877 13.3642 109.486 14.2788C109.095 15.1934 108.547 15.9962 107.842 16.6874C107.137 17.3785 106.313 17.9161 105.371 18.3C104.428 18.684 103.413 18.876 102.324 18.876ZM102.324 16.0904C102.994 16.0904 103.608 15.9683 104.167 15.7239C104.725 15.4796 105.214 15.1444 105.633 14.7186C106.052 14.2927 106.38 13.7866 106.617 13.2002C106.854 12.6137 106.973 11.9854 106.973 11.3152C106.973 10.631 106.854 9.99926 106.617 9.41978C106.38 8.8403 106.052 8.33765 105.633 7.91182C105.214 7.4859 104.725 7.15088 104.167 6.9065C103.608 6.66213 102.994 6.53998 102.324 6.53998C101.667 6.53998 101.06 6.66213 100.501 6.9065C99.9429 7.15088 99.4542 7.48598 99.0354 7.91182C98.6165 8.33774 98.2883 8.8403 98.051 9.41978C97.8137 9.99926 97.695 10.6241 97.695 11.2943C97.695 11.9785 97.8137 12.6137 98.051 13.2002C98.2883 13.7866 98.6165 14.2928 99.0354 14.7186C99.4542 15.1445 99.9429 15.4796 100.501 15.7239C101.06 15.9683 101.667 16.0904 102.324 16.0904ZM111.539 18.6456V7.73379H114.408V8.63438C115.232 7.8943 116.251 7.52435 117.466 7.52435C118.318 7.52435 119.068 7.70933 119.717 8.07937C120.367 8.44941 120.873 8.95902 121.236 9.60828C121.599 10.2575 121.78 11.015 121.78 11.8807V18.6456H118.911V12.2996C118.911 11.5875 118.709 11.0255 118.304 10.6136C117.899 10.2018 117.347 9.99574 116.649 9.99574C116.16 9.99574 115.728 10.09 115.351 10.2785C114.974 10.467 114.659 10.7357 114.408 11.0848V18.6456H111.539ZM126.744 15.9438H129.299C129.955 15.9438 130.566 15.8286 131.132 15.5983C131.697 15.3679 132.193 15.0432 132.619 14.6244C133.045 14.2055 133.373 13.7168 133.603 13.1583C133.833 12.5998 133.949 11.9924 133.949 11.3362C133.949 10.6799 133.83 10.069 133.593 9.50356C133.355 8.93807 133.027 8.44589 132.608 8.02701C132.189 7.60813 131.697 7.27998 131.132 7.04264C130.566 6.8053 129.955 6.68659 129.299 6.68659H126.744V15.9438ZM123.707 18.6456V3.98482H129.341C130.444 3.98482 131.463 4.16979 132.399 4.53983C133.334 4.90987 134.151 5.42995 134.849 6.10016C135.547 6.77037 136.095 7.55225 136.493 8.44589C136.891 9.33953 137.09 10.303 137.09 11.3362C137.09 12.3834 136.895 13.3468 136.504 14.2264C136.113 15.1061 135.565 15.8775 134.86 16.5407C134.155 17.204 133.334 17.7206 132.399 18.0906C131.463 18.4606 130.444 18.6456 129.341 18.6456H123.707ZM143.876 18.8551C142.787 18.8551 141.799 18.6037 140.912 18.1011C140.026 17.5984 139.324 16.9213 138.807 16.0695C138.291 15.2178 138.033 14.2614 138.033 13.2002C138.033 12.139 138.28 11.1826 138.776 10.3308C139.272 9.4791 139.945 8.80194 140.797 8.29928C141.649 7.79662 142.598 7.5453 143.646 7.5453C144.693 7.5453 145.621 7.80358 146.431 8.32022C147.241 8.83678 147.88 9.53498 148.347 10.4146C148.815 11.2943 149.049 12.2925 149.049 13.4096V14.1636H140.965C141.088 14.5927 141.299 14.9918 141.583 15.3365C141.869 15.6856 142.225 15.9577 142.651 16.1533C143.077 16.3487 143.534 16.4465 144.023 16.4465C144.511 16.4465 144.962 16.3697 145.373 16.2161C145.785 16.0626 146.138 15.8461 146.431 15.5668L148.316 17.2843C147.646 17.8288 146.958 18.2267 146.253 18.4781C145.548 18.7294 144.756 18.8551 143.876 18.8551ZM140.923 12.1111H146.222C146.124 11.6782 145.946 11.2978 145.688 10.9696C145.429 10.6415 145.122 10.3832 144.766 10.1947C144.41 10.0062 144.016 9.91197 143.583 9.91197C143.136 9.91197 142.731 10.0027 142.368 10.1842C142.005 10.3658 141.701 10.6205 141.457 10.9487C141.213 11.2768 141.035 11.6643 140.923 12.1111ZM153.594 18.6456L148.923 7.73379H152.044L155.039 15.0014L158.013 7.73379H161.071L156.379 18.6456H153.594Z" />
      </g>
    </svg>
  )
}

/**
 * Companies, in the order they joined; the tier decides where each one stands.
 * ThriveOnDev joined at Gold when Gold was $50 a month and keeps Gold at that price.
 */
export const SPONSORS: Sponsor[] = [
  { name: 'ThriveOnDev', url: 'https://thriveondev.com', tier: 'gold', logo: ThriveOnDevLogo },
]

/** People who sponsor without a logo: their GitHub user names. */
export const BACKERS: string[] = ['f']

/** Gold and Platinum stand in the panel beside the page; Silver closes the page. */
const inRail = (s: Sponsor) => s.tier !== 'silver'

const byTier = (list: Sponsor[]) => TIERS.flatMap((t) => list.filter((s) => s.tier === t.id))

function outbound(url: string) {
  const u = new URL(url)
  u.searchParams.set('utm_source', 'liquidglass.onemorethink.dev')
  return u.toString()
}

const cell = 'flex items-center justify-center px-4 text-foreground transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-offset-[-2px]'

function SponsorLink({ sponsor, className, logo }: { sponsor: Sponsor; className?: string; logo?: string }) {
  return (
    <a href={outbound(sponsor.url)} target="_blank" rel="noopener sponsored" aria-label={sponsor.name} className={cn(cell, className)}>
      <sponsor.logo aria-hidden className={cn('w-full shrink-0', logo)} />
    </a>
  )
}

/** A person's GitHub picture; empty alt, the name beside it says who. Straight from GitHub's
 * avatar host, with CORS: the theme switch draws a picture of the page, which leaves out any image
 * it cannot read, and github.com/<name>.png gets there through a redirect that allows no CORS. */
function Face({ name, className }: { name: string; className?: string }) {
  return <img src={`https://avatars.githubusercontent.com/${name}?s=64`} crossOrigin="anonymous" alt="" width={28} height={28} loading="lazy" decoding="async" className={cn('shrink-0 rounded-full bg-muted', className)} />
}

/** Individual sponsors on a docs page: picture and name, as many to a row as fit. */
function BackerFaces() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1 p-2">
      {BACKERS.map((name) => (
        <a key={name} href={`https://github.com/${name}`} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-2 rounded-md px-2 font-mono text-caption text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground">
          <Face name={name} className="size-6" />
          <span className="truncate">@{name}</span>
        </a>
      ))}
    </div>
  )
}

// ── /sponsors ──

const GRID: Record<2 | 3, string> = { 2: 'sm:grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3' }
const ROW: Record<TierId, string> = { platinum: 'h-[90px]', gold: 'h-[72px]', silver: 'h-[60px]' }
const LOGO: Record<TierId, string> = { platinum: 'max-w-[300px]', gold: 'max-w-[240px]', silver: 'max-w-[200px]' }

// A table of cells with lines between them and none around: the frame draws the outside.
const table = 'overflow-hidden rounded-xl border border-border'
const cells = '-mr-px -mb-px grid'
const line = 'border-r border-b border-border'

const h2 = 'text-title font-semibold tracking-[-0.02em] text-foreground'

export function SponsorsPage({ locale }: { locale: Locale }) {
  const t = UI[locale].sponsors
  return (
    <div className="flex min-w-0 flex-1 gap-12">
      <article className="mx-auto flex w-full max-w-[760px] min-w-0 flex-col py-10 md:py-14">
        <header className="flex flex-col gap-3 border-b border-border pb-8">
          <p className="font-mono text-caption text-muted-foreground">{UI[locale].docs.resources}</p>
          <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">{t.title}</h1>
          <p className="max-w-[60ch] text-lead text-muted-foreground">{t.description}</p>
          <div className="pt-1">
            <Button asChild size="sm">
              <a href={SPONSOR_URL} target="_blank" rel="noreferrer">
                {t.cta}
                <HugeiconsIcon icon={ArrowUpRight01Icon} aria-hidden className="size-3.5" />
              </a>
            </Button>
          </div>
        </header>

        {TIERS.map((tier) => {
          const list = SPONSORS.filter((s) => s.tier === tier.id)
          const copy = t.tiers[tier.id]
          // An open place wherever a row has room for one; a tier nobody holds yet is all open.
          const open = list.length === 0 || list.length % tier.columns !== 0
          return (
            <section key={tier.id} aria-labelledby={`tier-${tier.id}`} className="flex flex-col gap-4 pt-10">
              <h2 id={`tier-${tier.id}`} className={h2}>
                {copy.name}
              </h2>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body-sm leading-relaxed text-muted-foreground marker:text-border-strong">
                {copy.perks.map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
              <div className={table}>
                <ul className={cn(cells, GRID[tier.columns])}>
                  {list.map((s) => (
                    <li key={s.name} className={line}>
                      <SponsorLink sponsor={s} className={ROW[tier.id]} logo={LOGO[tier.id]} />
                    </li>
                  ))}
                  {open && (
                    <li className={cn(line, list.length === 0 && 'col-span-full')}>
                      <a href={SPONSOR_URL} target="_blank" rel="noreferrer" className={cn(cell, ROW[tier.id], 'text-ui text-faint hover:text-foreground')}>
                        {t.slot}
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </section>
          )
        })}

        <section aria-labelledby="backers" className="flex flex-col gap-4 pt-10">
          <h2 id="backers" className={h2}>
            {t.backers}
          </h2>
          {BACKERS.length === 0 ? (
            <p className="text-body-sm leading-relaxed text-muted-foreground">{t.backersEmpty}</p>
          ) : (
            <div className={table}>
              <ul className={cn(cells, GRID[3])}>
                {BACKERS.map((name) => (
                  <li key={name} className={line}>
                    <a href={`https://github.com/${name}`} target="_blank" rel="noreferrer" className={cn(cell, 'h-16 gap-2.5 font-mono text-caption text-muted-foreground hover:text-foreground')}>
                      <Face name={name} className="size-7" />
                      <span className="truncate">@{name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </article>
    </div>
  )
}

// ── On a docs page ──

/** The heading of a sponsor box: it is the way to /sponsors (to its Individual sponsors with `backers`). */
function BoxHead({ locale, id, backers }: { locale: Locale; id: string; backers?: boolean }) {
  return (
    <h2 id={id} className="border-b border-border text-caption font-medium text-muted-foreground">
      <Link
        to="/{-$locale}/sponsors"
        params={{ locale: localeParam(locale) }}
        hash={backers ? 'backers' : undefined}
        activeOptions={exactActive}
        className="group flex h-8 items-center justify-between pr-2.5 pl-3 transition-colors duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-offset-[-2px]"
      >
        {backers ? UI[locale].sponsors.backers : UI[locale].sponsors.title}
        <HugeiconsIcon icon={ArrowRight02Icon} aria-hidden className="size-3.5 text-faint group-hover:text-foreground motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5" />
      </Link>
    </h2>
  )
}

/** Beside the page, under "On this page" (wide screens): Platinum, then Gold, and individual
 * sponsors in a box of their own under it. Until someone holds the place, it says the place is there. */
export function SponsorRail({ locale }: { locale: Locale }) {
  const rail = byTier(SPONSORS.filter(inRail))
  return (
    <>
      <section aria-labelledby="sponsor-rail" className="mt-8 overflow-hidden rounded-xl border border-border">
        <BoxHead locale={locale} id="sponsor-rail" />
        <ul className="flex flex-col divide-y divide-border">
          {rail.map((s) => (
            <li key={s.name}>
              <SponsorLink sponsor={s} className={s.tier === 'platinum' ? 'h-[72px] px-3' : 'h-14 px-3'} logo={s.tier === 'platinum' ? undefined : 'max-w-[150px]'} />
            </li>
          ))}
          {rail.length === 0 && (
            <li>
              <Link to="/{-$locale}/sponsors" params={{ locale: localeParam(locale) }} activeOptions={exactActive} className={cn(cell, 'h-14 text-caption text-faint hover:text-foreground')}>
                {UI[locale].sponsors.slot}
              </Link>
            </li>
          )}
        </ul>
      </section>
      {BACKERS.length > 0 && (
        <section aria-labelledby="backer-rail" className="mt-3 overflow-hidden rounded-xl border border-border">
          <BoxHead locale={locale} id="backer-rail" backers />
          <BackerFaces />
        </section>
      )}
    </>
  )
}

/** The end of a docs page: every sponsor's logo where the panel is not shown, Silver alone
 * where it is; individual sponsors in a box of their own where the panel is not shown; and one
 * line on who makes this. */
export function DocSponsors({ locale }: { locale: Locale }) {
  const t = UI[locale].sponsors
  const list = byTier(SPONSORS)
  return (
    <div className="mt-10 flex flex-col gap-5">
      {list.length > 0 && (
        <section aria-labelledby="doc-sponsors" className={cn(table, list.every(inRail) && 'xl:hidden')}>
          <BoxHead locale={locale} id="doc-sponsors" />
          <ul className={cn(cells, 'grid-cols-2 sm:grid-cols-3')}>
            {list.map((s) => (
              <li key={s.name} className={cn(line, s.tier !== 'silver' && 'col-span-full sm:col-span-1 xl:hidden')}>
                <SponsorLink sponsor={s} className={s.tier === 'silver' ? 'h-14' : 'h-[72px]'} logo={LOGO[s.tier]} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {BACKERS.length > 0 && (
        <section aria-labelledby="doc-backers" className={cn(table, 'xl:hidden')}>
          <BoxHead locale={locale} id="doc-backers" backers />
          <BackerFaces />
        </section>
      )}
      <p className="border-l-2 border-border-strong pl-4 text-ui leading-relaxed text-muted-foreground">
        {t.note[0]}
        <a href={SPONSOR_URL} target="_blank" rel="noreferrer" className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground">
          {t.note[1]}
        </a>
        {t.note[2]}
      </p>
    </div>
  )
}
