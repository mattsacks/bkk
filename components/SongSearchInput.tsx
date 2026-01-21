import { useDeferredValue, useRef } from "react";

interface SongSearchInputProps {
  /** Called when the input value changes */
  onChange: (value: string) => void;
  /** Called when the clear button is clicked */
  onClear?: () => void;
  /** Called when the form is submitted */
  onSubmit: () => void;
  /** Whether an artist filter is currently active */
  hasActiveArtistFilter?: boolean;
  /** The controlled value of the input */
  value: string;
}

export function SongSearchInput({
  value,
  onChange,
  onClear,
  onSubmit,
  hasActiveArtistFilter = false
}: SongSearchInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const deferredValue = useDeferredValue(value);
  const showClearButton = Boolean(deferredValue) || hasActiveArtistFilter;

  return (
    <div className="outlined-input flex w-full">
      <input
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        className="input w-full"
        enterKeyHint="search"
        id="song-search-input"
        name="search"
        onChange={(e) => {
          // Replace any smart quotes with regular ones
          const query = e.target.value
            .replace(/[\u2018\u2019]/g, "'")
            .replace(/[\u201C\u201D]/g, '"');

          onChange(query);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
            onSubmit();
          }
        }}
        placeholder="search songz"
        ref={inputRef}
        type="search"
        value={value}
      />
      {showClearButton && (
        <button
          aria-label="clear search"
          aria-controls="song-search-input"
          className="search-clear remove-line-height"
          onClick={() => {
            onChange("");
            onClear?.();

            inputRef.current?.focus();

            setTimeout(() => {
              window.scrollTo(0, 0);
            }, 100);
          }}
          type="button"
        >
          x
        </button>
      )}
    </div>
  );
}
