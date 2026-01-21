import { orderBy } from "lodash";

import { ACTIVE_SEARCH_KEY, PREVIOUS_QUERIES_KEY, Song } from "./types";

const SELECTED_ARTISTS_KEY = "bkk_selected_artists";

export class SongSearch {
  private static _queries: string[] = [];
  private static _currentQuery = "";
  private static _selectedArtists: string[] = [];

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
        const storedArtists = sessionStorage.getItem(SELECTED_ARTISTS_KEY);
        if (storedArtists) {
          const parsed = JSON.parse(storedArtists);
          this._selectedArtists = Array.isArray(parsed) ? parsed : [];
        }
      } catch {
        this._selectedArtists = [];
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
   * Gets the selected artists for filtering.
   */
  static get selectedArtists(): string[] {
    return this._selectedArtists;
  }

  /**
   * Updates the selected artists for filtering.
   */
  static set selectedArtists(artists: string[]) {
    this._selectedArtists = artists;
    try {
      sessionStorage.setItem(SELECTED_ARTISTS_KEY, JSON.stringify(artists));
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Selects a single artist, replacing any previous selection.
   */
  static selectArtist(artist: string) {
    this.selectedArtists = [artist];
  }

  /**
   * Clears all selected artists.
   */
  static clearSelectedArtists() {
    this._selectedArtists = [];
    try {
      sessionStorage.removeItem(SELECTED_ARTISTS_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Filters songs to only include those by the selected artists.
   */
  static filterByArtists(songs: Song[], artists: string[]): Song[] {
    if (artists.length === 0) {
      return songs;
    }
    return songs.filter((song) => artists.includes(song.artist));
  }

  /**
   * Filters all loaded songs by a search query.
   *
   * @param query - A search string to filter songs by.
   * @param songs - An array of songs to filter against.
   * @returns A list of filtered songs sorted by relevance score.
   */
  static search(query: string, songs: Song[]): Song[] {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      return [];
    }

    const queryTerms = trimmedQuery.toLowerCase().split(" ");
    const MAX_RESULTS = 500;

    const filteredSongs: Song[] = [];

    // Filter matching songs with early exit at MAX_RESULTS
    for (const song of songs) {
      if (filteredSongs.length >= MAX_RESULTS) {
        break;
      }

      // Use pre-computed search query
      const songString = song.search.query;

      if (queryTerms.every((term) => songString.includes(term))) {
        filteredSongs.push(song);
      }
    }

    const searchLower = trimmedQuery.toLowerCase();
    const wordBoundaryRegex = new RegExp(`\\b${searchLower}`, "i");

    // Calculate relevance scores and sort by them
    const songsWithScores = filteredSongs.map((song) => {
      const score = this.calculateRelevanceScore(
        searchLower,
        song.search.name,
        wordBoundaryRegex
      );

      return {
        score,
        song
      };
    });

    const ordered = orderBy(songsWithScores, "score", "desc").map(
      (item) => item.song
    );

    return ordered;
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

    for (const artist of artistSet) {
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
   * Removes the query terms that matched the artist name.
   * For example, if query is "the jewels hey" and artist is "Run The Jewels",
   * this returns "hey" (removing "the jewels" which matched the artist).
   *
   * @param query - The search query
   * @param artist - The artist name that was selected
   * @returns The remaining query text after removing matching terms
   */
  static removeMatchingTermsFromQuery(query: string, artist: string): string {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return "";
    }

    const queryTerms = trimmedQuery.split(" ").filter(Boolean);
    const artistLower = artist.toLowerCase();

    // Find how many consecutive terms from the start match the artist
    let position = 0;
    let matchedCount = 0;

    for (const term of queryTerms) {
      const termLower = term.toLowerCase();
      const index = artistLower.indexOf(termLower, position);

      if (index !== -1) {
        position = index + termLower.length;
        matchedCount++;
      } else {
        // Stop at the first non-matching term
        break;
      }
    }

    // Remove the matched terms from the beginning
    const remainingTerms = queryTerms.slice(matchedCount);
    return remainingTerms.join(" ");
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
