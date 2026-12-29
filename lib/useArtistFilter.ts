import { useCallback, useState } from "react";

import { SongSearch } from "./SongSearch";

export function useArtistFilter() {
  const [selectedArtist, setSelectedArtist] = useState<string | undefined>(
    SongSearch.selectedArtist
  );

  const handleSelectArtist = useCallback(
    (artist: string) => {
      if (selectedArtist === artist) {
        SongSearch.clearSelectedArtist();
        setSelectedArtist(undefined);
        return;
      }

      SongSearch.selectArtist(artist);
      setSelectedArtist(artist);
    },
    [selectedArtist]
  );

  return { selectedArtist, handleSelectArtist };
}
