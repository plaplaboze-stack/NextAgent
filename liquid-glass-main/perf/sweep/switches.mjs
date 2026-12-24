// Suspects, switched off for a measurement only: rewrites of what the server serves (see `patch`
// in perf/lib/cdp.mjs). The look breaks with them; they never go into the code. Each `from` is
// the served JavaScript, and must be found exactly once: the dev server's (types stripped) or a
// production build's (minified; the names are those of the build of df44074 measured on 2026-12-03, and
// move with any change to the code: find them again with grep in .output/public/assets).
export const SWITCHES = {
  // The page does not turn: `change` is never called, so nothing is rendered inside the view
  // transition's callback. The wave crosses the same page. What the turn costs without the new page.
  change: {
    dev: [{ file: 'glass-sweep.ts', replace: [['changed = Promise.resolve().then(change);\n\t\t\tlate = !await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]);\n\t\t\tif (!late) two', 'changed = Promise.resolve();\n\t\t\tlate = !await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]);\n\t\t\tif (!late) two']] }],
    prod: [{ file: 'glass-sweep', replace: [['e=Promise.resolve().then(g),t=!await', 'e=Promise.resolve(),t=!await']] }],
  },
  // The sweep's own pictures of the page (old and new) are not taken: the wave bends nothing.
  take: {
    dev: [{ file: 'glass-sweep.ts', replace: [['const take = (which, slot) => {', 'const take = (which, slot) => { return false;']] }],
    prod: [{ file: 'glass-sweep', replace: [['Te=(e,n)=>{let r=O[e];', 'Te=(e,n)=>{return!1;let r=O[e];']] }],
  },
  // The sweep takes no picture of the old page as the turn starts (the wave bends what it had before, or
  // nothing): what that picture costs in the frame the screen stands still in. The look breaks. A
  // production build only.
  oldPicture: {
    dev: null,
    prod: [{ file: 'glass-sweep', replace: [['N?.still(),Te(0,`content`),', 'N?.still(),']] }],
  },
  // The page's own view transition names are not looked for (`unname` does nothing): what the walk over
  // every element's computed style costs, on the old page before the transition and on the new one inside it.
  unname: {
    dev: [{ file: 'glass-sweep.ts', replace: [['function unname(marked) {', 'function unname(marked) { return;']] }],
    prod: [{ file: 'glass-sweep', replace: [['function ne(e){for(let t of document.documentElement', 'function ne(e){return;for(let t of document.documentElement']] }],
  },
  // The page keeps html[data-sweep] once the transition is over (it is never taken off): does taking
  // it off, which every element's style hangs on (html[data-sweep] *), cost the frame it is taken off in?
  unmark: {
    dev: [{ file: 'glass-sweep.ts', replace: [['removeEventListener(type, release_, true);\n\t\troot.removeAttribute("data-sweep");', 'removeEventListener(type, release_, true);']] }],
    prod: [{ file: 'glass-sweep', replace: [['removeEventListener(e,Me,!0);k.removeAttribute(`data-sweep`),', 'removeEventListener(e,Me,!0);']] }],
  },
  // The parts of the docs shell a phone does not show (the sidebar from lg up, the table of contents and
  // the sponsors beside it from xl up) are not rendered at all: what React, the style and the picture of the
  // new page pay for what is display: none there. A production build only.
  hidden: {
    dev: null,
    prod: [{ file: 'doc-page', replace: [['function Nc({locale:e}){let t=o(', 'function Nc({locale:e}){return null;let t=o('], ['function Gc({items:e,locale:t,after:n}){let[r,i]', 'function Gc({items:e,locale:t,after:n}){return null;let[r,i]']] }],
  },
  // The slide's picture of what lies under its thumb (glass-slide-to-confirm.tsx) is painted once
  // and kept: no picture of the slide and no upload on any frame after the first. The thumb bends a
  // track that stands still. What the slide's pictures cost while it is pulled, at most.
  slide: {
    dev: [{ file: 'glass-slide-to-confirm.tsx', replace: [['paint: (back) => {\n\t\t\t\t\t\t\tback.translate(padX, padTop);', 'paint: (back) => {\n\t\t\t\t\t\t\tif (view.__kept) return false;\n\t\t\t\t\t\t\tview.__kept = true;\n\t\t\t\t\t\t\tback.translate(padX, padTop);']] }],
    prod: null,
  },
  // The band of light is left out of the slide's picture (its own picture of the lit label is not taken).
  band: {
    dev: [{ file: 'glass-slide-to-confirm.tsx', replace: [['\t\t\tdrawDom(pen, lit, { origin: at });', '\t\t\treturn;']] }],
    prod: null,
  },
  // The page does not lean while the slide is pulled (pullPage takes no picture): it leans only once the slide has ended.
  pull: {
    dev: [{ file: 'glass-sweep.ts', replace: [['if (!mine && along > 0 && SWEEP.drag > 0)', 'if (false)']] }],
    prod: null,
  },
  // The theme switch (--scenario theme), on the build of df44074 (2026-12-03):
  // the stylesheet that holds every transition off while the theme flips is never taken away
  // (setTheme in src/site/theme.ts): what taking it away two frames later costs.
  freeze: {
    dev: null,
    prod: [{ file: 'assets/theme-', replace: [['requestAnimationFrame(()=>requestAnimationFrame(()=>t.remove()))', '0']] }],
  },
  // The band's turn does not mark the page (html[data-sweep] is never set): what the mark costs as
  // the view transition starts, apart from what the transition itself costs. The band's pictures
  // are not placed by hand then.
  mark: {
    dev: null,
    prod: [{ file: 'glass-sweep', replace: [['Re=()=>{Y=`turn`,j?.still(),ne(Pe),w.setAttribute(`data-sweep`,``)', 'Re=()=>{Y=`turn`,j?.still(),ne(Pe)']] }],
  },
  // The picture of the page measures its fonts on plain Latin letters (dom-snapshot.ts measures them
  // on 'Hgİş', whose last two letters are in each font's Latin Extended file).
  fonts: {
    dev: null,
    prod: [{ file: 'dom-snapshot', replace: [['e.measureText(`Hgİş`)', 'e.measureText(`Hg`)']] }],
  },
  // The docs index's tiles show no demo but the first (Press): what the page the slide opens costs
  // without the demos of the tiles below. A production build only (the dev server's JSX is not this).
  tiles: {
    dev: null,
    prod: [{ file: 'doc-page', replace: [['children:(0,G.jsx)(i,{})}),r&&', 'children:e===ae[0]?(0,G.jsx)(i,{}):null}),r&&']] }],
  },
}
