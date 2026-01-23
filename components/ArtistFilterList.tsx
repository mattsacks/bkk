interface ArtistFilterListProps {
  artists: string[];
  selectedArtist?: string;
  onToggleArtist: (artist: string) => void;
}

export function ArtistFilterList({
  artists,
  selectedArtist,
  onToggleArtist
}: ArtistFilterListProps) {
  if (artists.length === 0) {
    return null;
  }

  return (
    <div className="artist-filter-container">
      <div className="artist-filter-scroll">
        {artists.map((artist) => (
          <button
            key={artist}
            className={`secondary-action text-sm px-2 ${artist === selectedArtist ? "artist-filter-active" : ""}`}
            onClick={() => onToggleArtist(artist)}
            type="button"
          >
            {artist}
          </button>
        ))}
      </div>
    </div>
  );
}
