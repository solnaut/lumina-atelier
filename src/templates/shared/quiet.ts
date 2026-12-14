// Keep navigation, pagination, reveal controls, captions for screen readers and gestures.
// Personal words have already been removed from the presentation before rendering.
export const quietCss=`
[data-quiet] :is(.viewer-copy,.cinema-caption,.album-brand,.folio,.memory-copy,.ceremony-letter,.ceremony-kicker,
  .cinema-nav,.cinema-type,.cinema-hero-foot,.cinema-index,.cinema-vows,.cinema-footer,.cinema-chapter>div:last-child,
  .red-title,.red-intro,.red-heading,.red-copy,.red-closing,
  .duet-head,.atlas-head,.orbit-title,.oriental>header,.film-code,.gazette-edition>span,.honor-footer>div,.desk-head,.desk-title,.instant-front>span,.instant-back>span,.desk-end,.gallery-top,.gallery-title,.gallery-preamble,.gallery-caption,.gallery-end,
  .travel-head,.ticket-stub,.ticket-kicker,.ticket-data,.ticket-hero>div,.travel-intro,.postcard-text,.travel-end,
  .film-head,.film-hero,.film-caption,.film-footer,.pocket-header,.pocket-intro,.phone-notice,.phone-home-copy,
  [data-phone-app="letter"],[data-phone-app="dates"],.kyoto-head,.kyoto-copy,.kyoto-margin,.kyoto-intro,.kyoto-end,
  .gazette-rail,.gazette-banner,.gazette-info,.gazette-lead-grid>div:first-child,.gazette-opinion,
  .vinyl-sleeve-copy,.holo-spec,.holo-caption>strong,.holo-pack>small,.capsule-dates,.capsule-clock,
  .diploma-closed-note,.diploma-left>p,.diploma-left>small,.jacket-face>b,.jacket-face>span,.honor-recipient,
  .comic-copy,.comic-name,.comic-mast,.duet-title,.trip-head,.trip-figure figcaption,.trip footer,.atlas-copy,
  .duet-notes button>span,.book-cover-type,.book-text,.instant-secret){display:none!important}
[data-quiet] #album :is(h1,h2,h3):not(.duet-tools h2,.trip-scene-head h2,.atlas-chapter header h2){display:none!important}
[data-quiet] :is(.book-sheet,.ticket,.kyoto-hero,.pocket-layout,.postcard,.red-entry,.gazette-lead-grid){grid-template-columns:minmax(0,1fr)!important}
[data-quiet] .book-image,[data-quiet] .book-cover-photo{grid-column:1/-1}
[data-quiet] .instant-back::after{content:"↶";font-size:2rem}
[data-quiet] .ticket-hero{min-height:clamp(240px,50vw,520px)}
[data-quiet] .viewer-frame>img{max-height:78dvh}
[data-quiet] .trip-controls{margin-top:0}
`;
