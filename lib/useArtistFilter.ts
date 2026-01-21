import { useCallback, useState } from "react";

import { SongSearch } from "./SongSearch";

interface UseArtistFilterOptions {
  searchQuery: string;
  onQueryChange: (query: string) => void;
}

/**
 * Hook for managing artist filter state and selection behavior.
 *
 * Handles:
 * - Artist selection/deselection
 * - Removing matched artist terms from search query when selecting
 * - Persisting selected artists to sessionStorage
 */
export function useArtistFilter({
  searchQuery,
  onQueryChange
}: UseArtistFilterOptions) {
  const [selectedArtists, setSelectedArtists] = useState<string[]>(
    SongSearch.selectedArtists
  );

  const handleSelectArtist = useCallback(
    (artist: string) => {
      // If the artist is already selected, deselect it
      if (selectedArtists.includes(artist)) {
        SongSearch.clearSelectedArtists();
        setSelectedArtists([]);
        return;
      }

      // Remove the terms that matched the artist from the query
      const remainingQuery = SongSearch.removeMatchingTermsFromQuery(
        searchQuery,
        artist
      );

      // Update the search query
      onQueryChange(remainingQuery);

      // Set as only selected artist
      SongSearch.selectArtist(artist);
      setSelectedArtists([artist]);
    },
    [selectedArtists, searchQuery, onQueryChange]
  );

  const clearSelectedArtists = useCallback(() => {
    SongSearch.clearSelectedArtists();
    setSelectedArtists([]);
  }, []);

  return {
    selectedArtists,
    handleSelectArtist,
    clearSelectedArtists
  };
}
