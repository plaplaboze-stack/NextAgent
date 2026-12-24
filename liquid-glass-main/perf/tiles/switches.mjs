// Suspects of after.mjs, switched off for a measurement only: rewrites of what the server serves
// (`patch` in perf/lib/cdp.mjs). Production builds only; the names are those of the builds measured
// on 2026-12-03 and move with any change to the code: find them again with grep in
// .output/public/assets (doc-page-*.js, around requestIdleCallback; events-*.js for UI SDK).
export const SWITCHES = {
  // The tiles below the screen never get their demo after the turn: neither the idle pump nor the
  // observer a screen ahead puts one up (a tile scrolled onto the screen still does). What the 5 s
  // after the wave cost without the mounts: the bound of what making them cheaper can win.
  // (The grid of 3.0.6 to 3.0.9. The demos held first, tiles-held-demos.patch, measured but not
  // applied, built its pump as `else if(!Ks()){let e=[...X]`, switched off as `else if(0){…`.)
  pump: [
    {
      file: 'doc-page',
      replace: [
        ['Ks()||Ys([[...X].sort((e,t)=>e.index-t.index)[0]])', '0'],
        ['Ys([...X].filter(e=>t.has(e.el)))', '0'],
      ],
    },
  ],
  // UI SDK writes none of its own styles and registers none of its properties (writeStyle and
  // registerUninherited of @ui-sdk/core's platform/style.js, in events-*.js): every one of them is
  // a pass over the whole page (a sheet holding @layer rebuilds the fonts and lays every object out
  // again; a registered property restyles every element). What those passes cost after the wave.
  uisdk: [
    {
      file: 'events-KEM85KwU',
      replace: [
        ['function l(e,t,n){if(!e.head)return;', 'function l(e,t,n){return;if(!e.head)return;'],
        ['function a(e){if(!(typeof CSS>`u`||!CSS.registerProperty))', 'function a(e){return;if(!(typeof CSS>`u`||!CSS.registerProperty))'],
      ],
    },
  ],
}
