import type { SweepFrom } from '@/components/liquid-glass/glass-sweep'

/**
 * The landing page's turn: what its slide ends in. It is the kit's `sweepPage`, with what this
 * page brings of its own: a ring that opens from where the slide ended, in the kit's own palette
 * (`colors: null`), a colour left on the edges of the screen that goes sooner, and the slide
 * itself going in with the page once it has ended (`sink`): its track, its label and its thumb. The blow waits a beat
 * after the docs are there (`beat`): the thumb shows its check and its light first, and the blow
 * and the wave come as that light fades. Everything not
 * written here is the kit's own (`SWEEP`). Tuned in /sweep-lab, which opens with these: values
 * pasted from there that differ from `SWEEP` belong here.
 */
export const LANDING_TURN = {
  from: 'center' as SweepFrom,
  colors: null as readonly string[] | null,
  tune: { edge: 30, tones: 0.15, linger: 0.3, sink: 1, beat: 380 },
}
