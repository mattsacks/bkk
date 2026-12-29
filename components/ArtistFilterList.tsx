import { RefObject } from "react";

interface ArtistFilterListProps {
  /** Artist names to display as filter options. */
  artists: string[];
  /** Optional ref to the scrollable list element. */
  scrollRef?: RefObject<HTMLUListElement | null>;
  /** Currently selected artist, if any. */
  selectedArtist?: string;
  /** Called when an artist filter is toggled. */
  onToggleArtist: (artist: string) => void;
}

export function ArtistFilterList(props: ArtistFilterListProps) {
  const { artists, scrollRef, selectedArtist, onToggleArtist } = props;

  if (artists.length === 0) {
    return null;
  }

  return (
    <ul
      aria-labelledby="artist-filter-heading"
      className="artist-filter-list"
      ref={scrollRef}
    >
      {artists.map((artist) => (
        <li className="artist-filter-list-item" key={artist}>
          <button
            aria-pressed={artist === selectedArtist}
            className="secondary-action px-2 text-sm whitespace-nowrap capitalize"
            onClick={() => onToggleArtist(artist)}
            type="button"
          >
            {artist}
          </button>
        </li>
      ))}
    </ul>
  );
}
