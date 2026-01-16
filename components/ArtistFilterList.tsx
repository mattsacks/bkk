interface ArtistFilterListProps {
  artists: string[];
  selectedArtists: string[];
  onToggleArtist: (artist: string) => void;
}

export function ArtistFilterList({
  artists,
  selectedArtists,
  onToggleArtist
}: ArtistFilterListProps) {
  if (artists.length === 0) {
    return null;
  }

  return (
    <div className="artist-filter-container">
      <div className="artist-filter-scroll">
        {artists.map((artist) => {
          const isSelected = selectedArtists.includes(artist);
          return (
            <button
              key={artist}
              className={`secondary-action text-sm px-2 ${isSelected ? "artist-filter-active" : ""}`}
              onClick={() => onToggleArtist(artist)}
              type="button"
            >
              {artist}
            </button>
          );
        })}
      </div>
    </div>
  );
}
