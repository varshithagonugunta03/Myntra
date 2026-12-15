export type HighlightKind =
  | 'action'
  | 'assert'
  | 'hover'
  | 'drag'
  | 'navigation'
  | 'wait'
  | 'error';

export interface HighlightOptions {
  /** Human-readable description of the field and action shown in the floating badge. */
  label: string;
  /** Semantic color mode for the overlay border/pill. */
  kind?: HighlightKind;
  /** How long (ms) to keep the highlight visible before proceeding when headed. */
  holdMs?: number;
  /** Keep highlight active until explicitly cleared (or next highlight replaces it). */
  sticky?: boolean;
}

export interface BannerOptions {
  /** Banner text shown in the top-right page-level toast. */
  label: string;
  /** Semantic color mode (defaults to 'navigation'). */
  kind?: HighlightKind;
  /** How long (ms) to show the toast before clearing (0 = immediate, sticky keeps it). */
  holdMs?: number;
  /** Keep banner visible until explicitly cleared. */
  sticky?: boolean;
}

export interface DragPairHighlightOptions {
  sourceLabel: string;
  targetLabel: string;
  holdMs?: number;
}
