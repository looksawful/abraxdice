/** Fade only edges with more content beyond the viewport. */
export function updateReelEdges(scroller: HTMLElement, looping = false) {
  const remaining = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft;
  scroller.dataset.canScrollStart = String(looping || scroller.scrollLeft > 1);
  scroller.dataset.canScrollEnd = String(looping || remaining > 1);
}
