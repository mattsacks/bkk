import debounce from "lodash/debounce";
import { useEffect, useMemo, useState } from "react";

import AppNav from "@/components/AppNav";
import { ArtistFilterList } from "@/components/ArtistFilterList";
import Loading from "@/components/Loading";
import SongList from "@/components/SongList";
import { SongSearchInput } from "@/components/SongSearchInput";
import { SongSearch } from "@/lib/SongSearch";
import { useArtistFilter } from "@/lib/useArtistFilter";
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
  const { selectedArtist, handleSelectArtist } = useArtistFilter();

  const searchResult = useMemo(
    () => SongSearch.search(searchQuery, selectedArtist, songs),
    [searchQuery, selectedArtist, songs]
  );

  const isSearching = !!(searchQuery || selectedArtist);

  const debouncedSubmit = useMemo(
    () => debounce((query: string) => submitQuery(query), 1250),
    [submitQuery]
  );

  useEffect(() => {
    return () => debouncedSubmit.cancel();
  }, [debouncedSubmit]);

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
                onSubmit={() => {
                  debouncedSubmit.cancel();
                  submitQuery(searchQuery);
                }}
              />
            </form>
          </div>
          {isSearching && (
            <ArtistFilterList
              artists={searchResult.artists}
              selectedArtist={selectedArtist}
              onToggleArtist={handleSelectArtist}
            />
          )}
          {isSearching && (
            <div className="mt-gutter flex w-full flex-1 flex-col">
              <SongList songs={searchResult.songs} />
            </div>
          )}
          {!isSearching && previousQueries.length > 0 && (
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
