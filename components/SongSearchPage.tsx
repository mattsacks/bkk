import debounce from "lodash/debounce";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import AppNav from "@/components/AppNav";
import { ArtistFilterList } from "@/components/ArtistFilterList";
import Loading from "@/components/Loading";
import SongList from "@/components/SongList";
import { SongSearchInput } from "@/components/SongSearchInput";
import { SongSearch } from "@/lib/SongSearch";
import useSongs from "@/lib/useSongs";
import { useSongSearch } from "@/lib/useSongSearch";

export default function SongSearchPage() {
  const {
    clearQueries,
    currentQuery,
    previousQueries,
    submitQuery,
    updateCurrentQuery
  } = useSongSearch();

  const { songs, isLoading } = useSongs();

  const [searchQuery, setSearchQuery] = useState(currentQuery || "");
  const [selectedArtists, setSelectedArtists] = useState<string[]>(
    SongSearch.selectedArtists
  );

  // Compute the final filtered songs based on query and selected artists
  const filteredSongs = useMemo(() => {
    // Return empty only if no query AND no artists selected
    if (!searchQuery && selectedArtists.length === 0) {
      return [];
    }

    let songsToSearch = songs;

    // If artists are selected, pre-filter to only those artists
    if (selectedArtists.length > 0) {
      songsToSearch = SongSearch.filterByArtists(songs, selectedArtists);

      // If no query, return all songs by selected artists
      if (!searchQuery) {
        return songsToSearch;
      }

      // Remove redundant query terms (e.g., "run" is redundant when "Run The Jewels" is selected)
      const adjustedQuery = SongSearch.removeRedundantQueryTerms(
        searchQuery,
        selectedArtists
      );

      // If query becomes empty after removing redundant terms, return all artist songs
      if (!adjustedQuery.trim()) {
        return songsToSearch;
      }

      // Otherwise, search within the artist-filtered songs
      return SongSearch.search(adjustedQuery, songsToSearch);
    }

    // No artists selected, search all songs with the original query
    return SongSearch.search(searchQuery, songsToSearch);
  }, [searchQuery, selectedArtists, songs]);

  // Debounced submit for persisting queries to history after user stops typing
  const debouncedSubmit = useMemo(
    () => debounce((query: string) => submitQuery(query), 1250),
    [submitQuery]
  );

  // Cancel any pending updates on component unmount
  useEffect(() => {
    return () => debouncedSubmit.cancel();
  }, [debouncedSubmit]);

  const deferredFilteredSongs = useDeferredValue(filteredSongs);
  const isSearchPending = deferredFilteredSongs !== filteredSongs;

  const handleToggleArtist = (artist: string) => {
    SongSearch.toggleArtist(artist);
    setSelectedArtists(SongSearch.selectedArtists);
  };

  // Extract unique artists from original query results
  // If artists are selected, only show the selected ones
  const uniqueArtists = useMemo(() => {
    // If artists are selected, only show those
    if (selectedArtists.length > 0) {
      return selectedArtists;
    }

    if (!searchQuery) {
      return [];
    }

    // Get songs based on original search query on all songs
    const queriedSongs = SongSearch.search(searchQuery, songs);

    // Extract unique artists from first 100 results
    const artistSet = new Set<string>();
    const songsToScan = queriedSongs.slice(0, 100);

    for (const song of songsToScan) {
      artistSet.add(song.artist);
    }

    return Array.from(artistSet).sort();
  }, [searchQuery, songs, selectedArtists]);

  return (
    <>
      <AppNav />
      {isLoading ? (
        <div className="app-container gap-gutter flex flex-1 flex-col">
          <Loading className="flex-1" />
        </div>
      ) : (
        <div className="app-container gap-gutter flex flex-1 flex-col items-center">
          <div className="bg-background sticky top-0 z-10 w-full">
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                debouncedSubmit.cancel();
                submitQuery(searchQuery);
              }}
            >
              <SongSearchInput
                value={searchQuery}
                onChange={(query) => {
                  setSearchQuery(query);
                  updateCurrentQuery(query);
                  debouncedSubmit(query);
                }}
                onClear={() => {
                  // Clear artist filters when clear button is clicked
                  if (selectedArtists.length > 0) {
                    SongSearch.clearSelectedArtists();
                    setSelectedArtists([]);
                  }
                }}
                onSubmit={() => {
                  debouncedSubmit.cancel();
                  submitQuery(searchQuery);
                }}
              />
            </form>
            {(searchQuery || selectedArtists.length > 0) && uniqueArtists.length > 0 && (
              <ArtistFilterList
                artists={uniqueArtists}
                selectedArtists={selectedArtists}
                onToggleArtist={handleToggleArtist}
              />
            )}
          </div>
          {(searchQuery || selectedArtists.length > 0) && (
            <div className="mt-gutter flex w-full flex-1 flex-col">
              <SongList
                isPending={isSearchPending}
                query=""
                songs={deferredFilteredSongs}
              />
            </div>
          )}
          {!searchQuery && selectedArtists.length === 0 && previousQueries.length > 0 && (
            <div className="mt-gutter flex w-full flex-1 flex-col">
              <div className="mb-gutter flex items-center justify-between">
                <p id="previous-queries-label">Previous</p>
                <button
                  aria-controls="previous-queries-list"
                  aria-label="Clear previous queries"
                  className="underline"
                  onClick={clearQueries}
                >
                  Clear
                </button>
              </div>
              <ol
                aria-labelledby="previous-queries-label"
                className="queries-list"
                id="previous-queries-list"
              >
                {previousQueries.map((query, index) => (
                  <li key={index}>
                    <button
                      className="text-start underline"
                      onClick={() => {
                        setSearchQuery(query);
                        submitQuery(query);
                      }}
                    >
                      {query}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </>
  );
}
