import { GlassCarousel, GlassCarouselControls, GlassCarouselIndicators, GlassCarouselItem, GlassCarouselPlay, GlassCarouselSlides } from '@/components/liquid-glass/glass-carousel'

/** Words in the page's language (its `lang`), chosen by CSS so the first paint is already right. */
const Say = ({ en, tr }: { en: string; tr: string }) => (
  <>
    <span className="[&:lang(tr)]:hidden">{en}</span>
    <span className="hidden [&:lang(tr)]:inline">{tr}</span>
  </>
)

// What every slide shows: the same slice of watermelon, in flat colour, drawn with plain boxes
// and circles. Only what is behind it changes from slide to slide: the wall, the table, the plate.
const Watermelon = ({ wall, table, plate }: { wall: string; table: string; plate: string }) => (
  <div className={`relative size-full ${wall}`}>
    <span className={`absolute inset-x-0 bottom-0 h-[30%] ${table}`} />
    <span className={`absolute bottom-[19%] left-[14%] h-[10%] w-[72%] rounded-[50%] ${plate}`} />
    {/* The slice, twice as wide as it is tall: rind, pith, flesh and its seeds. */}
    <span className="absolute bottom-[24%] left-[11%] aspect-[2/1] w-[78%]">
      <span className="absolute inset-0 rounded-b-full bg-[#1F6B3F]" />
      <span className="absolute inset-x-[3%] top-0 bottom-[6%] rounded-b-full bg-[#7DB85A]" />
      <span className="absolute inset-x-[5.5%] top-0 bottom-[11%] rounded-b-full bg-[#F7F3E3]" />
      <span className="absolute inset-x-[8%] top-0 bottom-[16%] rounded-b-full bg-[#E0383E]" />
      <span className="absolute top-[24%] left-[23.7%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[45%] left-[34.2%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[52.5%] left-[48.5%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[45%] left-[62.8%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[24%] left-[73.3%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[17%] left-[37.8%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[25.5%] left-[48.5%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
      <span className="absolute top-[17%] left-[59.2%] h-[9%] w-[3%] rounded-full bg-[#1B1B1D]" />
    </span>
  </div>
)

const BACKDROPS = [
  { wall: 'bg-[#F6EDDC]', table: 'bg-[#EADCC2]', plate: 'bg-[#FBF7EC]' },
  { wall: 'bg-[#B5302F]', table: 'bg-[#9E2828]', plate: 'bg-[#CC4A45]' },
  { wall: 'bg-[#CFE5EE]', table: 'bg-[#B9D5E1]', plate: 'bg-[#E8F3F7]' },
  { wall: 'bg-[#26262A]', table: 'bg-[#1B1B1D]', plate: 'bg-[#3A3A3F]' },
  { wall: 'bg-[#F4D58D]', table: 'bg-[#E8C26E]', plate: 'bg-[#FAE6B4]' },
  { wall: 'bg-[#0F3D26]', table: 'bg-[#0B301E]', plate: 'bg-[#1B5236]' },
  { wall: 'bg-[#F7CFCB]', table: 'bg-[#EFBAB5]', plate: 'bg-[#FBE3E0]' },
]

// Drag the row, flick it, swipe on a trackpad, use the arrow keys, or tap a neighbour: the slide
// in the middle is whole and its neighbours wait at the sides, smaller and dimmer, going out of
// focus towards the ends. Under it, in the kit's glass: a play button and a pill of dots whose
// current one is a bar. Press play and the bar fills as each slide's time runs; the pointer over
// the carousel holds it. The controls are written out here to leave previous and next out: an
// empty GlassCarouselControls brings them too.
export default function Demo() {
  return (
    // The row runs from one side of the stage to the other (`data-bleed`: the site's stages drop their side padding for it).
    <div data-bleed className="flex w-full items-center justify-center py-6">
      <GlassCarousel aria-label="Not just a fruit" interval={3000} defaultPage={2} slideSize="min(72cqw, 308px)">
        <GlassCarouselSlides bend>
          {BACKDROPS.map((backdrop, i) => (
            <GlassCarouselItem key={i}>
              <article className="grid gap-3">
                <div className="aspect-square overflow-hidden rounded-[20px]">
                  <Watermelon {...backdrop} />
                </div>
                <div className="grid gap-y-px px-1">
                  <h4 className="truncate text-[13px] leading-[1.1] font-medium text-neutral-900 dark:text-white">
                    <Say en="Watermelon" tr="Karpuz" />
                  </h4>
                  <p className="truncate text-xs leading-[1.4] text-neutral-500 dark:text-neutral-400">
                    <Say en="Not just a fruit" tr="Sadece bir meyve değil" />
                  </p>
                </div>
              </article>
            </GlassCarouselItem>
          ))}
        </GlassCarouselSlides>
        <GlassCarouselControls className="justify-center">
          <GlassCarouselPlay />
          <GlassCarouselIndicators />
        </GlassCarouselControls>
      </GlassCarousel>
    </div>
  )
}
