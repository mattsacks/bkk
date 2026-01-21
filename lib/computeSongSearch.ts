import { Song } from "./types";

export function computeSongSearch(song: Song): Song {
  // Pre-compute search strings for performance
  try {
    const artistLower = song.artist.toLowerCase();
    const nameLower = song.name.toLowerCase();
    song.search = {
      artist: artistLower,
      name: nameLower,
      query: `${artistLower} ${nameLower}`,
      queryReversed: `${nameLower} ${artistLower}`
    };
  } catch (e) {
    console.error(`Could not pre-compute search query for song: ${song.name}`, e);
  }

  return song;
}
