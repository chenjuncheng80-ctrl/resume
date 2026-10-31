# Jax — a quiet digital exhibition

Audience: university interviewers and creative collaborators. Real work comes first, followed by concise project introductions, biography, experience and CV. No invented achievements, clients or awards.

The user's reference is Active Theory, specifically its immersive work gallery and Racer project page. The implementation borrows the spatial browsing principle and sparse navigation, with an original light gallery treatment. It does not reuse Active Theory's artwork, code or visual identity.

## Current direction

Warm white #f5f5f3, white work index, charcoal #202421 and muted grey #686e69. One local Archivo family. Small identity and navigation keep the focus on the actual work. The earlier burgundy/pink direction has been superseded by the user's request for a simpler style.

A central artwork sits in a perspective stage, with adjacent works receding to either side. Natural proportions are preserved for photographs, square artwork, composites and videos. The index keeps three / two / one columns as available width changes. Desktop details place the introduction beside the media; mobile details stack media and text in a scrollable native dialog.

Selected work comes from the existing portfolio data. Desert Whale opens the exhibition when present among the selected projects. The complete collection remains in the filtered index. All media belongs to the existing portfolio; no reference-site assets or sample projects were added.

## Interaction and motion

Native vertical scrolling is the exhibition's single playhead. ScrollTrigger pins the hero beneath the navigation while scroll progress continuously drives each artwork's horizontal position, depth, rotation and opacity. A 0.45-second scrub softens the movement; it is reversible and has no automatic timer. A progress rule, title and count track the current work. The final work releases into the normal page. All works skips directly to the index.

Drag, arrows and keyboard navigation seek the same native scroll position. Only transforms and opacity change per frame; dimensions are cached on resize, and captions / video playback update on project changes. Language switches retain the existing pin and scroll progress. Reduced-motion mode, short landscape screens and missing GSAP use a manual gallery without a long pin spacer. Semantic links, native dialog focus trapping, Escape, focus restoration, direct project URLs and no-JS media / CV links remain available.

## Review and validation

Rendered the actual local site in Chrome at desktop, tablet and phone sizes, including fractional scroll positions between works. Regression checks cover viewport/language combinations, continuous scroll progress, pinning, reverse scrolling, natural exit, skip links, synchronized drag / keyboard navigation, dialog scroll restoration, intrinsic ratios, bilingual content, eight video decoders and seeking, video error recovery, deep links, mobile navigation and reduced motion. Admin publishing is tested against a mock GitHub interface, not the live repository.

References:
- https://activetheory.net/ — spatial work browsing and minimal navigation.
- https://activetheory.net/work/racer — a large media stage with restrained project information.
- https://gsap.com/docs/v3/Plugins/ScrollTrigger/ — implementation reference.

Delivery: local preview only. No GitHub push, Sites publication or Vercel deployment. The user will review the working local version before deciding whether to deploy.

The current homepage adds an original spatial identity before the work gallery: a procedural wire sculpture, Jax wordmark and four planes using the existing portfolio images. Native scrolling scales and rotates this composition before entering the pinned work exhibition. Works skips to the exhibition; All works skips to the index. The opening uses no borrowed media and requires no network assets.

Current validation: Chrome desktop/tablet/phone rendering reviewed; the full regression passed 95 checks with one synthetic touch gesture failure, then the corrected explicit touch-event check and nine related mobile/fallback checks passed. The same real touch probe advanced from the first to the second work. All eight videos decoded/played/sought; 81 data/admin smoke checks and bilingual opening-copy checks passed. The remaining difference was in test input generation, not application touch handling. Actual screencast: .workbuddy/reconstruction-tour.mp4.

The project was moved into Desktop/新增資料夾 (2)/portfolio. Preview path decoding and test fixture paths were adjusted for Unicode and spaces. The preview launcher locates the installed Node runtime when node is absent from PATH.

Motion correction: the entrance now uses native CSS sticky inside a scroll-length shell, an explicit document-origin animation start, and stable from/to values. Previously, refreshing while below both pins could measure its start at -1120px; continuous reversals could also capture an offscreen fixed top even when animation progress returned to zero. The entrance no longer uses GSAP pinning. Regression exits both scenes, refreshes, switches language and returns twice at desktop and phone sizes, comparing transforms, opacity and actual viewport bounds. A continuous native-scroll round trip covers the container-position failure as well.

The work path is now a vertical helix, using sinusoidal horizontal/depth coordinates and linear vertical pitch. Scrolling rotates and advances works along the upright axis. Two faint projected guide strands show the DNA structure. Guide geometry is cached and rebuilt only when stage dimensions change; the artwork motion still updates only transforms and opacity. Foreground dimensions remain intrinsic, so depth checks normalize the apparent scale by each artwork's untransformed width rather than comparing different media aspect ratios. Arrow controls now point up/down; all four keyboard arrows remain supported.

Final scroll stabilization: both the entrance and the vertical exhibition use native CSS sticky shells. ScrollTrigger owns animation progress only, without pinning either container. Entrance scrub is direct, so returning to scrollY=0 restores the initial pose immediately. This also keeps the work stage stable during delayed media layout refreshes and language changes. Final regression: 108/108 Chrome checks passed, including continuous down/up/down/up gestures, refresh while away from the entrance, viewport bounds after return, vertical helix depth, native mobile touch, language changes, project dialogs, all eight video players and reduced-motion / no-library fallbacks.

The latest polish adds css/transitions.css and js/transitions.js. The opening exits across its entire scroll shell rather than disappearing before the next scene appears. Independent arrival/departure layers choreograph the gallery without changing sticky container positions or the helix playhead. The chapter uses the inverse ink/ground field. The work index, biography and contact have separate reversible entrances; navigation uses an interruptible 600ms solid curtain and transfers focus to the selected section. Reduced motion skips travel and the curtain. The source, final gate, warning decisions and self-review are recorded in TRANSITIONS-REVIEW.md (split-stage, seed 749157553).
