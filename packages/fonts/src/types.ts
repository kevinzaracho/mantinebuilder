/**
 * Font Types
 *
 * Type definitions for font data from Fontsource API.
 */

export interface FontFromList {
  id: string;
  family: string;
  subsets: string[];
  weights: number[];
  styles: string[];
  defSubset: string;
  variable: boolean;
  lastModified: string;
  category: string;
  license: string;
  type: string;
}

type FontVariantURL = {
  woff2?: string;
};

type FontVariant = {
  url: FontVariantURL;
};

type StyleVariant = {
  [subset: string]: FontVariant;
};

type WeightVariants = {
  [style: string]: StyleVariant;
};

export interface FontSource {
  id: string;
  category: string;
  family: string;
  subsets: string[];
  weights: number[];
  styles: string[];
  variants: {
    [weight: string]: WeightVariants;
  };
  unicodeRange?: Record<string, string>;
}
