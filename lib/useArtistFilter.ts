import { useCallback, useState } from "react";

export function useArtistFilter() {
  const [selectedArtist, setSelectedArtist] = useState<string | undefined>();

  const handleSelectArtist = useCallback((artist: string) => {
    setSelectedArtist((currentArtist) =>
      currentArtist === artist ? undefined : artist
    );
  }, []);

  return { selectedArtist, handleSelectArtist };
}
