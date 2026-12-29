import { orderBy } from "lodash";

import {
  ACTIVE_SEARCH_KEY,
  PREVIOUS_QUERIES_KEY,
  SELECTED_ARTIST_KEY,
  Song
} from "./types";

export interface SearchResult {
  /** Songs matching the query, sorted by relevance. */
  songs: Song[];
  /** Unique artist names matching the query. */
  artists: string[];
}

export interface SearchParams {
  /** Search query string. */
  query: string;
  /** Optional artist to filter results by. */
  artist?: string;
  /** Array of songs to search against. */
  songs: Song[];
}

interface RelevanceScoreParams {
  /** Pre-computed lowercase search query. */
  searchLower: string;
  /** Pre-computed lowercase target string. */
  targetLower: string;
  /** Pre-compiled regex for word boundary matching. */
  wordBoundaryRegex: RegExp;
}

export class SongSearch {
  private static _queries: string[] = [];
  private static _currentQuery = "";
  private static _selectedArtist?: string;

  static {
    // Initialize from sessionStorage if available
    if (
      typeof window !== "undefined" &&
      typeof sessionStorage !== "undefined"
    ) {
      try {
        const storedQueries = sessionStorage.getItem(PREVIOUS_QUERIES_KEY);

        if (storedQueries) {
          const parsed = JSON.parse(storedQueries);
          this._queries = Array.isArray(parsed) ? parsed : [];
        }
      } catch {
        this._queries = [];
      }

      try {
        const storedCurrent = sessionStorage.getItem(ACTIVE_SEARCH_KEY);
        this._currentQuery = storedCurrent ?? "";
      } catch {
        this._currentQuery = "";
      }

      try {
        this._selectedArtist =
          sessionStorage.getItem(SELECTED_ARTIST_KEY) || undefined;
      } catch {
        this._selectedArtist = undefined;
      }
    }
  }

  /**
   * Adds a query to the previous query history.
   *
   * @param query - Query string to add.
   */
  static addQuery(query: string) {
    const trimmed = query.trim();

    if (!trimmed) {
      return;
    }

    const queries = this.queries;

    if (queries[0] === trimmed) {
      return;
    }

    // Remove existing entry if found
    const filteredQueries = queries.filter((q) => q !== trimmed);

    // Add the new query to the front
    filteredQueries.unshift(trimmed);

    const maxQueries = 20;

    if (filteredQueries.length > maxQueries) {
      filteredQueries.length = maxQueries;
    }

    this.queries = filteredQueries;
  }

  /**
   * Gets the user's previous queries.
   */
  static get queries(): string[] {
    return this._queries;
  }

  /**
   * Updates the user's previous queries.
   *
   * @param queries - Previous query list to store.
   */
  static set queries(queries: string[]) {
    this._queries = queries;
    try {
      sessionStorage.setItem(PREVIOUS_QUERIES_KEY, JSON.stringify(queries));
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Removes all user's previous queries.
   */
  static clearQueries() {
    this._queries = [];
    try {
      sessionStorage.removeItem(PREVIOUS_QUERIES_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Gets the user's current input query.
   */
  static get currentQuery(): string {
    return this._currentQuery;
  }

  /**
   * Updates the user's current input query.
   *
   * @param query - Current input query string.
   */
  static set currentQuery(query: string) {
    this._currentQuery = query;

    try {
      sessionStorage.setItem(ACTIVE_SEARCH_KEY, query);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Clears the user's current input query.
   */
  static clearCurrentQuery() {
    this._currentQuery = "";
    try {
      sessionStorage.removeItem(ACTIVE_SEARCH_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Gets the selected artist for filtering.
   */
  static get selectedArtist(): string | undefined {
    return this._selectedArtist;
  }

  /**
   * Selects a single artist, replacing any previous selection.
   *
   * @param artist - Artist name to select.
   */
  static selectArtist(artist: string) {
    this._selectedArtist = artist;
    try {
      sessionStorage.setItem(SELECTED_ARTIST_KEY, artist);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Clears the selected artist.
   */
  static clearSelectedArtist() {
    this._selectedArtist = undefined;
    try {
      sessionStorage.removeItem(SELECTED_ARTIST_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Searches songs by query and/or artist filter.
   *
   * @param params - Search parameters.
   * @param params.query - Search query string.
   * @param params.artist - Optional artist to filter by.
   * @param params.songs - An array of songs to search against.
   * @returns Filtered songs sorted by relevance and unique artists whose names
   * match the query (prefix matches first, then other matches), each group
   * sorted alphabetically, capped at 100 artists.
   */
  static search(params: SearchParams): SearchResult {
    const { query, artist, songs } = params;

    const trimmedQuery = query.trim();

    if (!trimmedQuery && !artist) {
      return { songs: [], artists: [] };
    }

    // Filter by artist first if specified
    let songsToSearch = songs;
    if (artist) {
      songsToSearch = songs.filter((s) => s.artist === artist);

      // If no query but artist selected, return all of that artist's songs
      if (!trimmedQuery) {
        return { songs: songsToSearch, artists: [artist] };
      }
    }

    // When an artist is selected, strip query terms that match the artist name
    // so only the song-specific portion is searched.
    //
    // e.g. "radioh air" with artist "Radiohead" → searches for "air"
    const normalizedQueryLower = trimmedQuery
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
      .join(" ");

    const queryLower = artist
      ? this.stripArtistTerms(trimmedQuery, artist)
      : normalizedQueryLower;

    // All query terms matched the artist name, return all of that artist's
    // songs
    if (artist && !queryLower) {
      return { songs: songsToSearch, artists: [artist] };
    }

    const MAX_SONGS = 250;
    const MAX_ARTISTS = 100;
    const queryTerms = queryLower.split(" ").filter(Boolean);

    const filteredSongs: Song[] = [];

    for (const song of songsToSearch) {
      if (filteredSongs.length >= MAX_SONGS) {
        break;
      }

      if (queryTerms.every((term) => song.search.query.includes(term))) {
        filteredSongs.push(song);
      }
    }

    const wordBoundaryRegex = new RegExp(
      `\\b${this.escapeRegExp(queryLower)}`,
      "i"
    );

    const sortedSongs = orderBy(
      filteredSongs.map((song) => ({
        score: this.calculateRelevanceScore({
          searchLower: queryLower,
          targetLower: song.search.name,
          wordBoundaryRegex
        }),
        song
      })),
      "score",
      "desc"
    ).map((item) => item.song);

    let artists: string[];

    if (artist) {
      // Keep the selected artist as the only filter option, even when the
      // query no longer matches its name.
      artists = [artist];
    } else {
      // Only include artists whose names match the query, grouped by:
      // 1. artists whose name starts with the query
      // 2. artists whose name otherwise matches the query
      // Each group is sorted alphabetically.
      const seen = new Set<string>();
      const prefixArtists: string[] = [];
      const matchingArtists: string[] = [];

      for (const song of songs) {
        if (seen.has(song.artist)) {
          continue;
        }

        seen.add(song.artist);

        const artistLower = song.artist.toLowerCase();

        if (artistLower.startsWith(queryLower)) {
          prefixArtists.push(song.artist);
        } else if (
          artistLower.includes(queryLower) ||
          this.matchesInOrder(queryTerms, artistLower)
        ) {
          matchingArtists.push(song.artist);
        }
      }

      const sortAlphabetically = (a: string, b: string) =>
        a.localeCompare(b, undefined, { sensitivity: "base" });

      artists = prefixArtists
        .sort(sortAlphabetically)
        .concat(matchingArtists.sort(sortAlphabetically))
        .slice(0, MAX_ARTISTS);
    }

    return { songs: sortedSongs, artists };
  }

  /**
   * Checks if all terms appear in the target string in order.
   * Each term must be found after where the previous term ended.
   * e.g. ["radioh", "air"] matches "radiohead airbag"
   *      ["whit", "the"] does NOT match "the white stripes"
   *
   * @param terms - Ordered terms to look for.
   * @param target - Lowercase string to search in.
   * @returns Whether all terms appear in order.
   */
  private static matchesInOrder(terms: string[], target: string): boolean {
    let position = 0;

    for (const term of terms) {
      const index = target.indexOf(term, position);
      if (index === -1) return false;
      position = index + term.length;
    }

    return true;
  }

  /**
   * Strips query terms that match the artist name, returning the remaining
   * terms as a lowercased search string.
   * e.g. ("radioh air", "Radiohead") → "air"
   *
   * @param query - Search query string.
   * @param artist - Selected artist name.
   * @returns Remaining query terms as a lowercase string.
   */
  private static stripArtistTerms(query: string, artist: string): string {
    const artistLower = artist.toLowerCase();
    const terms = query.toLowerCase().split(" ").filter(Boolean);

    let position = 0;
    const remaining: string[] = [];

    for (const term of terms) {
      const index = artistLower.indexOf(term, position);

      if (index !== -1) {
        position = index + term.length;
      } else {
        remaining.push(term);
      }
    }

    return remaining.join(" ");
  }

  /**
   * Escapes special characters for use in a regular expression.
   *
   * @param value - String to escape.
   * @returns The escaped string.
   */
  private static escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /**
   * Calculates a relevance score for a search term against a target string.
   * Higher scores indicate better matches based on exact matches, prefix
   * matches, word boundaries, and string length.
   *
   * @param params - Relevance score parameters.
   * @param params.searchLower - Pre-computed lowercase search query.
   * @param params.targetLower - Pre-computed lowercase target string.
   * @param params.wordBoundaryRegex - Pre-compiled regex for word boundary matching.
   * @returns A numeric score where higher values indicate better relevance.
   */
  private static calculateRelevanceScore(params: RelevanceScoreParams): number {
    const { searchLower, targetLower, wordBoundaryRegex } = params;
    let score = 0;

    // Exact match bonus (highest priority)
    if (targetLower === searchLower) {
      score += 1000;
      return score; // Early exit - no need to check further
    }

    // Bonus for starts with
    if (targetLower.startsWith(searchLower)) {
      score += 500;
      return score; // Early exit - word boundary regex won't add value
    }

    // Bonus for discrete words - use pre-compiled regex
    if (targetLower.match(wordBoundaryRegex)) {
      score += 300;
    }

    // Length factor (shorter is better for same match)
    if (targetLower.includes(searchLower)) {
      score += 100 - targetLower.length;
    }

    return score;
  }
}
