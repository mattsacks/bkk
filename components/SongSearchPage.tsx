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

    // If an artist is selected, filter to that artist's songs first
    let songsToSearch = songs;
    if (selectedArtists.length > 0) {
      songsToSearch = SongSearch.filterByArtists(songs, selectedArtists);
    }

    // If there's a query, search the (possibly filtered) songs
    if (searchQuery) {
      return SongSearch.search(searchQuery, songsToSearch);
    }

    // No query but artist selected - return all songs by that artist
    return songsToSearch;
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

  const handleSelectArtist = (artist: string) => {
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

    // Set remaining query as search input
    setSearchQuery(remainingQuery);
    updateCurrentQuery(remainingQuery);

    // Set as only selected artist
    SongSearch.selectArtist(artist);
    setSelectedArtists([artist]);
  };

  // Search for artists matching the query
  // If an artist is selected, only show that one
  const uniqueArtists = useMemo(() => {
    // If an artist is selected, only show that one
    if (selectedArtists.length > 0) {
      return selectedArtists;
    }

    if (!searchQuery) {
      return [];
    }

    // Search for artists by name
    return SongSearch.searchArtists(searchQuery, songs);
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
                hasActiveArtistFilter={selectedArtists.length > 0}
              />
            </form>
          </div>
          {(searchQuery || selectedArtists.length > 0) && uniqueArtists.length > 0 && (
            <ArtistFilterList
              artists={uniqueArtists}
              selectedArtists={selectedArtists}
              onToggleArtist={handleSelectArtist}
            />
          )}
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
