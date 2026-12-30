import debounce from "lodash/debounce";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";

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

  // Artist filter scroll position cache
  const artistListScrollRef = useRef<HTMLUListElement>(null);
  const cachedScrollLeft = useRef<number | null>(null);

  const onToggleArtist = useCallback(
    (artist: string) => {
      if (artist !== selectedArtist && artistListScrollRef.current) {
        cachedScrollLeft.current = artistListScrollRef.current.scrollLeft;
      }
      handleSelectArtist(artist);
    },
    [selectedArtist, handleSelectArtist]
  );

  // Restore scroll position when artist is deselected with cache intact
  useLayoutEffect(() => {
    if (
      !selectedArtist &&
      cachedScrollLeft.current !== null &&
      artistListScrollRef.current
    ) {
      artistListScrollRef.current.scrollLeft = cachedScrollLeft.current;
      cachedScrollLeft.current = null;
    }
  }, [selectedArtist]);

  // Reset artist list scroll to the start when the search query changes
  useLayoutEffect(() => {
    if (artistListScrollRef.current) {
      artistListScrollRef.current.scrollLeft = 0;
      cachedScrollLeft.current = null;
    }
  }, [searchQuery]);

  const searchResult = useMemo(
    () =>
      SongSearch.search({ query: searchQuery, artist: selectedArtist, songs }),
    [searchQuery, selectedArtist, songs]
  );

  const isSearching = !!(searchQuery.trim() || selectedArtist);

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
            <search>
              <form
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
            </search>
          </div>
          {isSearching && searchResult.artists.length > 0 && (
            <div className="flex w-full flex-col">
              <h2 className="my-gutter-0.5" id="artist-filter-heading">
                Artists
              </h2>
              <ArtistFilterList
                artists={searchResult.artists}
                scrollRef={artistListScrollRef}
                selectedArtist={selectedArtist}
                onToggleArtist={onToggleArtist}
              />
            </div>
          )}
          {isSearching && (
            <div className="flex w-full flex-1 flex-col">
              <h2 className="mb-gutter-0.5">Songs</h2>
              <SongList
                key={`${searchQuery}\u0000${selectedArtist ?? ""}`}
                songs={searchResult.songs}
              />
            </div>
          )}
          {!isSearching && previousQueries.length > 0 && (
            <div className="flex w-full flex-1 flex-col">
              <div className="mb-gutter flex items-center justify-between">
                <p id="previous-queries-label">history:</p>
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
