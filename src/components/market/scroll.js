export function hasReachedEnd(track) {
  return track.scrollLeft + track.clientWidth >= track.scrollWidth - 2
}
