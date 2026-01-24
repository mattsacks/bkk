import { orderBy } from "lodash";

import { ACTIVE_SEARCH_KEY, PREVIOUS_QUERIES_KEY, Song } from "./types";

const SELECTED_ARTIST_KEY = "bkk_selected_artist";

export interface SearchResult {
  songs: Song[];
  artists: string[];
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
   * @param query - Search query string.
   * @param artist - Optional artist to filter by.
   * @param songs - An array of songs to search against.
   * @returns Filtered songs sorted by relevance and unique artists sorted alphabetically.
   */
  static search(query: string, artist: string | undefined, songs: Song[]): SearchResult {
    const trimmedQuery = query.trim();

    if (!trimmedQuery && !artist) {
      return { songs: [], artists: [] };
    }

    // Filter by artist first if specified
    let songsToSearch = songs;
    if (artist) {
      songsToSearch = songs.filter((s) => s.artist === artist);
    }

    // If no query but artist selected, return all of that artist's songs
    if (!trimmedQuery) {
      return { songs: songsToSearch, artists: [artist!] };
    }

    // When an artist is selected, strip query terms that match the artist name
    // so only the song-specific portion is searched.
    // e.g. "radioh air" with artist "Radiohead" → searches for "air"
    const queryLower = artist
      ? this.stripArtistTerms(trimmedQuery, artist)
      : trimmedQuery.toLowerCase();

    // All query terms matched the artist name, return all of that artist's songs
    if (artist && !queryLower) {
      return { songs: songsToSearch, artists: [artist] };
    }
    const MAX_SONGS = 500;
    const MAX_ARTISTS = 50;
    const queryTerms = queryLower.split(" ").filter(Boolean);

    const filteredSongs: Song[] = [];

    for (const song of songsToSearch) {
      if (filteredSongs.length >= MAX_SONGS) {
        break;
      }

      if (
        this.matchesOrdered(queryTerms, song.search.query) ||
        this.matchesOrdered(queryTerms, song.search.queryReversed)
      ) {
        filteredSongs.push(song);
      }
    }

    const wordBoundaryRegex = new RegExp(`\\b${queryLower}`, "i");

    const sortedSongs = orderBy(
      filteredSongs.map((song) => ({
        score: this.calculateRelevanceScore(queryLower, song.search.name, wordBoundaryRegex),
        song
      })),
      "score",
      "desc"
    ).map((item) => item.song);

    // Collect artists in song-relevance order, then partition:
    // artists whose name matches the query appear first
    const seen = new Set<string>();
    const matchingArtists: string[] = [];
    const otherArtists: string[] = [];

    for (const song of sortedSongs) {
      if (seen.has(song.artist)) continue;
      seen.add(song.artist);

      if (song.artist.toLowerCase().includes(queryLower)) {
        matchingArtists.push(song.artist);
      } else {
        otherArtists.push(song.artist);
      }
    }

    const artists = [...matchingArtists, ...otherArtists].slice(0, MAX_ARTISTS);

    return { songs: sortedSongs, artists };
  }

  /**
   * Searches for artists by name with substring-in-order matching.
   * "the jewels" matches "Run The Jewels" (terms appear in order).
   * "the run" does NOT match "Run The Jewels" (out of order).
   *
   * @param query - Search string for artist names
   * @param songs - All available songs
   * @returns Array of unique artist names sorted by relevance
   */
  static searchArtists(query: string, songs: Song[]): string[] {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      return [];
    }

    const queryLower = trimmedQuery.toLowerCase();
    const queryTerms = queryLower.split(" ").filter(Boolean);
    const MAX_RESULTS = 500;

    // Extract unique artists
    const artistSet = new Set<string>();
    for (const song of songs) {
      artistSet.add(song.artist);
    }

    // Filter artists using substring-in-order matching
    const matchingArtists: Array<{ artist: string; score: number }> = [];
    const artistArray = Array.from(artistSet);

    for (const artist of artistArray) {
      const artistLower = artist.toLowerCase();

      // Check if all query terms appear in order
      let position = 0;
      let allTermsMatch = true;

      for (const term of queryTerms) {
        const index = artistLower.indexOf(term, position);
        if (index === -1) {
          allTermsMatch = false;
          break;
        }
        position = index + term.length;
      }

      if (allTermsMatch) {
        const score = this.calculateArtistRelevanceScore(queryLower, artistLower);
        matchingArtists.push({ artist, score });
      }
    }

    // Sort by score descending and limit to MAX_RESULTS
    return orderBy(matchingArtists, "score", "desc")
      .slice(0, MAX_RESULTS)
      .map((item) => item.artist);
  }

  /**
   * Calculates relevance score for artist matches.
   * Exact match > Prefix match > Substring match
   *
   * @param queryLower - Lowercase search query
   * @param artistLower - Lowercase artist name
   * @returns A numeric score where higher values indicate better relevance
   */
  private static calculateArtistRelevanceScore(
    queryLower: string,
    artistLower: string
  ): number {
    // Exact match (highest priority)
    if (artistLower === queryLower) {
      return 1000;
    }

    // Prefix match (second priority)
    if (artistLower.startsWith(queryLower)) {
      return 500;
    }

    // Substring match (lower priority, shorter names rank higher)
    return 100 - artistLower.length;
  }

  /**
   * Checks if all terms appear in the target string in order.
   * Each term must be found after where the previous term ended.
   * e.g. ["radioh", "air"] matches "radiohead airbag"
   *      ["whit", "the"] does NOT match "the white stripes"
   */
  private static matchesOrdered(terms: string[], target: string): boolean {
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
   */
  private static stripArtistTerms(query: string, artist: string): string {
    const artistLower = artist.toLowerCase();
    const terms = query.split(" ").filter(Boolean);
    let position = 0;
    const remaining: string[] = [];

    for (const term of terms) {
      const termLower = term.toLowerCase();
      const index = artistLower.indexOf(termLower, position);

      if (index !== -1) {
        position = index + termLower.length;
      } else {
        remaining.push(termLower);
      }
    }

    return remaining.join(" ");
  }

  /**
   * Calculates a relevance score for a search term against a target string.
   * Higher scores indicate better matches based on exact matches, prefix
   * matches, word boundaries, and string length.
   *
   * @param searchLower - Pre-computed lowercase search query
   * @param targetLower - Pre-computed lowercase target string
   * @param wordBoundaryRegex - Pre-compiled regex for word boundary matching
   * @returns A numeric score where higher values indicate better relevance
   */
  private static calculateRelevanceScore(
    searchLower: string,
    targetLower: string,
    wordBoundaryRegex: RegExp
  ): number {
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
