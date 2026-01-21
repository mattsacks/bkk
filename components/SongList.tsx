import { useEffect, useRef, useState } from "react";

import { SongListItemMemo } from "@/components/SongListItem";
import { Song } from "@/lib/types";
import useQueue from "@/lib/useQueue";

interface SongListProps {
  /** Whether or not the search is using a deferred value. */
  isPending?: boolean;
  /** Pre-filtered songs to display. */
  songs: Song[];
}

/** Total number of songs displayed per page. */
const SONGS_PER_PAGE = 50;

function SongList({ isPending = false, songs }: SongListProps) {
  const { queue } = useQueue();
  const [page, setPage] = useState(1);
  const [prevSongsLength, setPrevSongsLength] = useState(songs.length);
  const scrollPositionRef = useRef<number | null>(null);

  // Reset page when songs change (during render, not in effect)
  if (songs.length !== prevSongsLength) {
    setPage(1);
    setPrevSongsLength(songs.length);
  }

  // Restore scroll position after loading more items
  useEffect(() => {
    requestAnimationFrame(() => {
      if (scrollPositionRef.current !== null) {
        window.scrollTo(0, scrollPositionRef.current);
        scrollPositionRef.current = null;
      }
    });
  }, [page]);

  const displayedSongs = songs.slice(0, page * SONGS_PER_PAGE);
  const hasMore = songs.length > displayedSongs.length;

  const ListItems = displayedSongs.map((song) => {
    const queuedTrack = queue.find((q) => q.song_id === song.id);

    return (
      <SongListItemMemo key={song.id} queuedTrack={queuedTrack} song={song} />
    );
  });

  if (songs.length === 0 && !isPending) {
    return <div className="song-list-container">no songs found</div>;
  }

  return (
    <div
      className="song-list-container"
      style={{
        contentVisibility: page > 1 ? "auto" : undefined
      }}
    >
      {ListItems}
      {hasMore && (
        <button
          className="button"
          onClick={() => {
            scrollPositionRef.current = window.scrollY;
            setPage((prev) => prev + 1);
          }}
          style={{ alignSelf: "center", marginTop: "1rem" }}
        >
          Load more
        </button>
      )}
    </div>
  );
}

export default SongList;
