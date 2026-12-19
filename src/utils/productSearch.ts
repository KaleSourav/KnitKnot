import type { ShopProduct } from '../data/allProductsData';
import { compareProductsNewestFirst, getShopifyCollection } from '../data/categories';

export interface SearchCategoryMatch {
  collectionKey: string;
  shopCategory: string;
  label: string;
  matchCount: number;
  totalInCategory: number;
}

export interface SearchProductMatch {
  product: ShopProduct;
  score: number;
  matchedFields: string[];
  exactPriceMatch: boolean;
  correctedTerms: Record<string, string>;
}

export interface ParsedPriceIntent {
  exactPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  hasExplicitRange: boolean;
  priceSummary: string | null;
  remainingTextQuery: string;
}

export interface ProductSearchResponse {
  results: SearchProductMatch[];
  matchedCategories: SearchCategoryMatch[];
  correctedQuery: string | null;
  priceIntent: ParsedPriceIntent;
  isFallbackNearPrice: boolean;
}

interface CollectionConfig {
  collectionKey: string;
  shopCategory: string;
  label: string;
  aliases: string[];
}

export const COLLECTION_SEARCH_CONFIGS: CollectionConfig[] = [
  {
    collectionKey: 'bouquets',
    shopCategory: 'Bouquets',
    label: 'Bouquets',
    aliases: ['bouquet', 'bouquets', 'bunch', 'bunches', 'arrangement', 'arrangements', 'guldasta'],
  },
  {
    collectionKey: 'flowers',
    shopCategory: 'Flowers',
    label: 'Flowers',
    aliases: ['flower', 'flowers', 'bloom', 'blooms', 'stem', 'stems', 'floral'],
  },
  {
    collectionKey: 'keychains',
    shopCategory: 'Keychains',
    label: 'Keychains & Bag Charms',
    aliases: ['keychain', 'keychains', 'keyring', 'keyrings', 'bagcharm', 'bagcharms', 'charm', 'charms', 'keyholder'],
  },
  {
    collectionKey: 'flower pots',
    shopCategory: 'Flower Pots',
    label: 'Flower Pots',
    aliases: ['flowerpot', 'flowerpots', 'pot', 'pots', 'planter', 'planters', 'potted'],
  },
  {
    collectionKey: 'plushies',
    shopCategory: 'Plushies',
    label: 'Plushies',
    aliases: ['plushie', 'plushies', 'plush', 'plushy', 'amigurumi', 'teddy', 'stuffed', 'softtoy'],
  },
  {
    collectionKey: 'home decor',
    shopCategory: 'Home Decor',
    label: 'Home Decor',
    aliases: ['homedecor', 'decor', 'decorative'],
  },
  {
    collectionKey: 'bags',
    shopCategory: 'Bags',
    label: 'Bags',
    aliases: ['bag', 'bags', 'tote', 'totes', 'pouch', 'pouches', 'sling', 'purse', 'purses', 'crossbody', 'handbag'],
  },
  {
    collectionKey: 'accessories',
    shopCategory: 'Accessories',
    label: 'Accessories',
    aliases: ['accessory', 'accessories'],
  },
];

const COLLECTION_BY_KEY = new Map(
  COLLECTION_SEARCH_CONFIGS.map((cfg) => [cfg.collectionKey, cfg])
);

/** Synonyms merged into query/document matching to bridge everyday phrases. */
const QUERY_SYNONYMS: Record<string, string[]> = {
  keyring: ['keychain'],
  keyholder: ['keychain'],
  bagcharm: ['keychain', 'charm'],
  planter: ['pot', 'flowerpot'],
  flowerpot: ['pot'],
  teddy: ['bear', 'plushie'],
  rabbit: ['bunny'],
  bunny: ['rabbit'],
  guldasta: ['bouquet'],
  bouquet: ['bunch', 'arrangement'],
  couple: ['gift', 'anniversary', 'valentine'],
  valentine: ['love', 'rose', 'heart', 'anniversary'],
  bf: ['gift', 'men', 'batman', 'spiderman'],
  gf: ['gift', 'bouquet', 'rose', 'tulip', 'lily', 'bunny'],
  mom: ['gift', 'flower', 'pot', 'bouquet'],
  mother: ['gift', 'flower', 'pot', 'bouquet'],
  friend: ['gift', 'keychain', 'charm', 'plushie'],
};

const BOILERPLATE_RE =
  /handmade crochet, made with love by our artisans in surat\. as each piece is crafted by hand, small variations in stitch and shape may occur\.?/gi;

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/₹/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[-_/+.,'’"!?():;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function singularizeToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (/(ches|shes|xes|ses|zes)$/.test(token) && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenizeNormalized(input: string): string[] {
  const norm = normalizeSearchText(input);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

/** Consonant skeleton retaining first character + consonants for typo resilience (e.g. bqouets -> bqt). */
function consonantSkeleton(word: string): string {
  if (word.length <= 2) return word;
  const first = word[0];
  let rest = '';
  for (let i = 1; i < word.length; i++) {
    const ch = word[i];
    if (!'aeiouy'.includes(ch) && ch !== rest[rest.length - 1]) {
      rest += ch;
    }
  }
  return first + rest;
}

function bigramDice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const aBigrams = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    aBigrams.set(bg, (aBigrams.get(bg) || 0) + 1);
  }
  let intersection = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = aBigrams.get(bg) || 0;
    if (count > 0) {
      intersection++;
      aBigrams.set(bg, count - 1);
    }
  }
  return (2 * intersection) / (a.length - 1 + (b.length - 1));
}

/** Optimal string alignment / Damerau-Levenshtein distance with early exit threshold. */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function isFuzzyTokenMatch(queryTok: string, targetTok: string): boolean {
  if (queryTok === targetTok) return true;
  if (queryTok.length < 3 || targetTok.length < 3) return false;
  if (Math.abs(queryTok.length - targetTok.length) > 3) return false;

  const dist = damerauLevenshtein(queryTok, targetTok);
  if (queryTok.length <= 5) {
    if (dist <= 1) return true;
  } else if (queryTok.length <= 7) {
    if (dist <= 2) return true;
  } else if (dist <= 2) {
    return true;
  }

  // Handle heavier transposition typos (e.g. "bqouets" vs "bouquets", "pluhsie" vs "plushie")
  // when starting character matches and consonant structure / character bigrams strongly align.
  if (
    queryTok.length >= 5 &&
    targetTok.length >= 5 &&
    queryTok[0] === targetTok[0] &&
    dist <= 3
  ) {
    const skelQ = consonantSkeleton(singularizeToken(queryTok));
    const skelT = consonantSkeleton(singularizeToken(targetTok));
    if (skelQ === skelT && bigramDice(queryTok, targetTok) >= 0.42) {
      return true;
    }
    if (bigramDice(queryTok, targetTok) >= 0.6) {
      return true;
    }
  }

  return false;
}

/** Formats INR cleanly without decimals. */
export function formatInrPrice(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/**
 * Extracts exact prices, under/below/over/above constraints, and numeric ranges
 * while stripping currency prefixes so text tokens stay focused on product intent.
 */
export function parsePriceIntent(rawQuery: string): ParsedPriceIntent {
  let working = rawQuery.toLowerCase().trim();
  let exactPrice: number | null = null;
  let minPrice: number | null = null;
  let maxPrice: number | null = null;
  let hasExplicitRange = false;

  const cleanNum = (val: string) => {
    const parsed = Number(val.replace(/,/g, ''));
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  };

  // Range: "between 500 and 1000" / "500 to 1000" / "500 - 1000"
  const rangeMatch = working.match(
    /(?:between\s+)?(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(?:-|to|and)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\b/
  );
  if (rangeMatch) {
    const a = cleanNum(rangeMatch[1]);
    const b = cleanNum(rangeMatch[2]);
    if (a !== null && b !== null) {
      minPrice = Math.min(a, b);
      maxPrice = Math.max(a, b);
      hasExplicitRange = true;
      working = working.replace(rangeMatch[0], ' ');
    }
  }

  // Upper bound: "under 500", "below ₹1,000", "less than 800", "< 500", "within 600", "upto 500"
  const maxMatch = working.match(
    /(?:under|below|less\s+than|up\s*to|upto|within|max|<=|<)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\b/
  );
  if (maxMatch) {
    const val = cleanNum(maxMatch[1]);
    if (val !== null) {
      maxPrice = val;
      hasExplicitRange = true;
      working = working.replace(maxMatch[0], ' ');
    }
  }

  // Lower bound: "above 1000", "over 1500", "more than 999", ">= 1000", "> 1000", "starting 500"
  const minMatch = working.match(
    /(?:above|over|more\s+than|greater\s+than|starting(?:\s+at|\s+from)?|min|>=|>)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\b/
  );
  if (minMatch) {
    const val = cleanNum(minMatch[1]);
    if (val !== null) {
      minPrice = val;
      hasExplicitRange = true;
      working = working.replace(minMatch[0], ' ');
    }
  }

  // Currency-prefixed exact price: "₹1", "₹ 999", "rs 350", "rs.1000", "inr 500"
  if (!hasExplicitRange) {
    const currencyExactMatch = working.match(/\b(?:rs\.?|inr)\s*(\d[\d,]*)\b|₹\s*(\d[\d,]*)\b/);
    if (currencyExactMatch) {
      const rawNum = currencyExactMatch[1] || currencyExactMatch[2];
      const val = cleanNum(rawNum);
      if (val !== null) {
        exactPrice = val;
        working = working.replace(currencyExactMatch[0], ' ');
      }
    }
  }

  // Bare standalone integer >= 50 (e.g. "1000", "999", "350", "pot 1000")
  if (!hasExplicitRange && exactPrice === null) {
    const standaloneNumMatch = working.match(/(?:^|\s)(\d[\d,]*)(?=\s|$)/);
    if (standaloneNumMatch) {
      const val = cleanNum(standaloneNumMatch[1]);
      if (val !== null && val >= 50) {
        exactPrice = val;
        working = working.replace(standaloneNumMatch[0], ' ');
      }
    }
  }

  const remainingTextQuery = working
    .replace(/\b(?:rs\.?|inr|rupees?|price)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let priceSummary: string | null = null;
  if (exactPrice !== null) {
    priceSummary = `Exact price ${formatInrPrice(exactPrice)}`;
  } else if (minPrice !== null && maxPrice !== null) {
    priceSummary = `${formatInrPrice(minPrice)} – ${formatInrPrice(maxPrice)}`;
  } else if (maxPrice !== null) {
    priceSummary = `Under ${formatInrPrice(maxPrice)}`;
  } else if (minPrice !== null) {
    priceSummary = `${formatInrPrice(minPrice)}+`;
  }

  return {
    exactPrice,
    minPrice,
    maxPrice,
    hasExplicitRange,
    priceSummary,
    remainingTextQuery,
  };
}

export interface IndexedProduct {
  product: ShopProduct;
  collectionKey: string | null;
  shopCategory: string | null;
  nameNorm: string;
  nameCollapsed: string;
  nameTokens: string[];
  nameSingularSet: Set<string>;
  categoryTokens: Set<string>;
  metaTokens: Set<string>;
  descTokens: Set<string>;
  allTokenSet: Set<string>;
  allPrices: number[];
}

export interface SearchIndex {
  items: IndexedProduct[];
  vocabulary: string[];
  categoryTotals: Map<string, number>;
}

/** Builds a memoizable search index across all catalog fields. */
export function buildProductSearchIndex(products: ShopProduct[]): SearchIndex {
  const vocabSet = new Set<string>();
  const categoryTotals = new Map<string, number>();

  for (const cfg of COLLECTION_SEARCH_CONFIGS) {
    for (const alias of cfg.aliases) {
      vocabSet.add(alias);
    }
  }

  const items: IndexedProduct[] = products.map((product) => {
    const collectionKey = getShopifyCollection(product);
    const cfg = collectionKey ? COLLECTION_BY_KEY.get(collectionKey) || null : null;
    if (collectionKey) {
      categoryTotals.set(collectionKey, (categoryTotals.get(collectionKey) || 0) + 1);
    }

    const nameNorm = normalizeSearchText(product.name || '');
    const nameCollapsed = nameNorm.replace(/\s+/g, '');
    const nameTokens = tokenizeNormalized(product.name || '');
    const nameSingularSet = new Set<string>();

    for (let i = 0; i < nameTokens.length; i++) {
      const tok = nameTokens[i];
      const sing = singularizeToken(tok);
      nameSingularSet.add(tok);
      nameSingularSet.add(sing);
      vocabSet.add(tok);
      vocabSet.add(sing);
      if (i < nameTokens.length - 1) {
        const joined = `${tok}${nameTokens[i + 1]}`;
        nameSingularSet.add(joined);
        vocabSet.add(joined);
      }
    }

    const categoryTokens = new Set<string>();
    const addCategoryField = (raw: string | undefined) => {
      if (!raw) return;
      const tokens = tokenizeNormalized(raw);
      for (const tok of tokens) {
        const sing = singularizeToken(tok);
        categoryTokens.add(tok);
        categoryTokens.add(sing);
        vocabSet.add(tok);
      }
      if (tokens.length > 1) {
        categoryTokens.add(tokens.join(''));
      }
    };

    product.collectionHandles?.forEach(addCategoryField);
    addCategoryField(product.category);
    addCategoryField(product.rawCategory);
    addCategoryField(product.subtitle);
    if (cfg) {
      for (const alias of cfg.aliases) {
        categoryTokens.add(alias);
        categoryTokens.add(singularizeToken(alias));
      }
    }

    const metaTokens = new Set<string>();
    const addMetaTokens = (arr: string[]) => {
      for (let i = 0; i < arr.length; i++) {
        const tok = arr[i];
        const sing = singularizeToken(tok);
        metaTokens.add(tok);
        metaTokens.add(sing);
        if (tok.length >= 4) vocabSet.add(tok);
        if (i < arr.length - 1) {
          metaTokens.add(`${tok}${arr[i + 1]}`);
        }
      }
    };

    if (product.handle) {
      addMetaTokens(tokenizeNormalized(product.handle));
    }
    if (product.color) {
      addMetaTokens(tokenizeNormalized(product.color));
    }
    for (const occ of product.occasions || []) {
      addMetaTokens(tokenizeNormalized(occ));
    }
    for (const tag of product.tags || []) {
      const cleanedTag = tag
        .replace(/^knotsnco-collection-/i, '')
        .replace(/^subtype-/i, '');
      addMetaTokens(tokenizeNormalized(cleanedTag));
    }
    for (const variant of product.variants || []) {
      addMetaTokens(tokenizeNormalized(variant.title || ''));
      for (const opt of variant.selectedOptions || []) {
        addMetaTokens(tokenizeNormalized(`${opt.name} ${opt.value}`));
      }
    }

    const cleanDesc = (product.description || '').replace(BOILERPLATE_RE, ' ');
    const descTokenList = tokenizeNormalized(cleanDesc);
    const descTokens = new Set<string>();
    for (let i = 0; i < descTokenList.length; i++) {
      const tok = descTokenList[i];
      descTokens.add(tok);
      descTokens.add(singularizeToken(tok));
      if (i < descTokenList.length - 1) {
        descTokens.add(`${tok}${descTokenList[i + 1]}`);
      }
    }

    const allTokenSet = new Set<string>([
      ...nameSingularSet,
      ...categoryTokens,
      ...metaTokens,
      ...descTokens,
    ]);

    const priceSet = new Set<number>();
    if (Number.isFinite(product.price)) {
      priceSet.add(Math.round(product.price));
    }
    for (const v of product.variants || []) {
      if (Number.isFinite(v.price)) {
        priceSet.add(Math.round(v.price));
      }
    }

    return {
      product,
      collectionKey,
      shopCategory: cfg ? cfg.shopCategory : null,
      nameNorm,
      nameCollapsed,
      nameTokens,
      nameSingularSet,
      categoryTokens,
      metaTokens,
      descTokens,
      allTokenSet,
      allPrices: Array.from(priceSet),
    };
  });

  return {
    items,
    vocabulary: Array.from(vocabSet).filter((w) => w.length >= 3),
    categoryTotals,
  };
}

function getEffectivePrices(item: IndexedProduct): number[] {
  return item.allPrices.length > 0 ? item.allPrices : [Math.round(item.product.price)];
}

function matchesPriceIntent(item: IndexedProduct, intent: ParsedPriceIntent): {
  passesFilter: boolean;
  exactMatch: boolean;
} {
  const prices = getEffectivePrices(item);

  if (intent.hasExplicitRange) {
    const ok = prices.some((p) => {
      if (intent.minPrice !== null && p < intent.minPrice) return false;
      if (intent.maxPrice !== null && p > intent.maxPrice) return false;
      return true;
    });
    return { passesFilter: ok, exactMatch: ok };
  }

  if (intent.exactPrice !== null) {
    const exactMatch = prices.includes(intent.exactPrice);
    return { passesFilter: exactMatch, exactMatch };
  }

  return { passesFilter: true, exactMatch: false };
}

/** Executes a multi-signal search over the pre-built index. */
export function runProductSearch(index: SearchIndex, rawQuery: string): ProductSearchResponse {
  const trimmed = rawQuery.trim();
  const priceIntent = parsePriceIntent(trimmed);

  if (!trimmed) {
    return {
      results: [],
      matchedCategories: [],
      correctedQuery: null,
      priceIntent,
      isFallbackNearPrice: false,
    };
  }

  const textQueryNorm = normalizeSearchText(priceIntent.remainingTextQuery);
  const textCollapsed = textQueryNorm.replace(/\s+/g, '');
  const rawTokens = tokenizeNormalized(priceIntent.remainingTextQuery);

  // Build normalized token units (including collapsed bigrams like "key chain" -> "keychain")
  const compoundPairs = new Set<string>();
  for (let i = 0; i < rawTokens.length - 1; i++) {
    compoundPairs.add(singularizeToken(`${rawTokens[i]}${rawTokens[i + 1]}`));
  }

  // Pre-compute fuzzy/synonym candidates for each raw token against catalog vocabulary
  const tokenCorrections: Record<string, string> = {};
  const tokenExpansions = rawTokens.map((tok) => {
    const sing = singularizeToken(tok);
    const directCandidates = new Set<string>([tok, sing]);
    for (const syn of QUERY_SYNONYMS[sing] || []) {
      directCandidates.add(syn);
    }

    const fuzzyMatches: string[] = [];
    const hasExactVocabHit =
      index.vocabulary.includes(tok) || index.vocabulary.includes(sing);

    if (!hasExactVocabHit && tok.length >= 4) {
      let bestWord = '';
      let bestScore = Infinity;
      for (const vocabWord of index.vocabulary) {
        if (isFuzzyTokenMatch(tok, vocabWord) || isFuzzyTokenMatch(sing, vocabWord)) {
          fuzzyMatches.push(vocabWord);
          const d = Math.min(damerauLevenshtein(tok, vocabWord), damerauLevenshtein(sing, vocabWord));
          const rankScore = d - bigramDice(tok, vocabWord);
          if (rankScore < bestScore) {
            bestScore = rankScore;
            bestWord = vocabWord;
          }
        }
      }
      if (bestWord) {
        tokenCorrections[tok] = bestWord;
      }
    }

    return {
      raw: tok,
      sing,
      directCandidates: Array.from(directCandidates),
      fuzzyMatches,
    };
  });

  // Evaluate all products
  const hasTextTerms = rawTokens.length > 0;
  let isFallbackNearPrice = false;

  const evaluateItems = (allowNearPriceFallback: boolean): SearchProductMatch[] => {
    const scored: SearchProductMatch[] = [];
    const nearWindow =
      priceIntent.exactPrice !== null
        ? Math.max(50, Math.round(priceIntent.exactPrice * 0.15))
        : 0;

    for (const item of index.items) {
      const priceCheck = matchesPriceIntent(item, priceIntent);
      let isNearPrice = false;

      if (!priceCheck.passesFilter) {
        if (
          allowNearPriceFallback &&
          priceIntent.exactPrice !== null &&
          !hasTextTerms
        ) {
          const closestDiff = Math.min(
            ...getEffectivePrices(item).map((p) => Math.abs(p - priceIntent.exactPrice!))
          );
          if (closestDiff <= nearWindow) {
            isNearPrice = true;
          } else {
            continue;
          }
        } else if (hasTextTerms && priceIntent.exactPrice !== null) {
          // If user typed both keywords + an exact price (e.g., "lotus 1000") and strict pass had hits,
          // strict pass handles exact matches; in relaxed pass allow text matches even without exact price.
          if (!allowNearPriceFallback) continue;
        } else {
          continue;
        }
      }

      if (!hasTextTerms) {
        // Pure price query (e.g. "1000", "₹999", "under 500")
        let score = priceCheck.exactMatch ? 1000 : 400;
        if (isNearPrice && priceIntent.exactPrice !== null) {
          const diff = Math.min(
            ...getEffectivePrices(item).map((p) => Math.abs(p - priceIntent.exactPrice!))
          );
          score = 600 - diff;
        }
        if (item.product.inStock) score += 25;
        if (item.product.badge) score += 10;
        if (item.product.price >= 100) score += 12;
        scored.push({
          product: item.product,
          score,
          matchedFields: [priceCheck.exactMatch ? 'price' : 'near-price'],
          exactPriceMatch: priceCheck.exactMatch,
          correctedTerms: {},
        });
        continue;
      }

      // Text scoring
      let score = 0;
      const matchedFields = new Set<string>();
      const itemCorrectedTerms: Record<string, string> = {};

      // Exact/phrase title boost
      if (item.nameNorm === textQueryNorm || item.nameCollapsed === textCollapsed) {
        score += 1200;
        matchedFields.add('exact-title');
      } else if (
        item.nameNorm.startsWith(textQueryNorm) ||
        item.nameCollapsed.startsWith(textCollapsed)
      ) {
        score += 650;
        matchedFields.add('title-prefix');
      } else if (
        textQueryNorm.length >= 3 &&
        (item.nameNorm.includes(textQueryNorm) || item.nameCollapsed.includes(textCollapsed))
      ) {
        score += 420;
        matchedFields.add('title-phrase');
      }

      // Compound-space phrase boost (e.g. "key chain" -> "keychain" or "flower pot" -> "flowerpot")
      let matchedCompoundInCategoryOrTitle = false;
      for (const cp of compoundPairs) {
        if (item.nameSingularSet.has(cp)) {
          score += 360;
          matchedFields.add('title');
          matchedCompoundInCategoryOrTitle = true;
        }
        if (item.categoryTokens.has(cp)) {
          score += 300;
          matchedFields.add('category');
          matchedCompoundInCategoryOrTitle = true;
        }
        if (item.metaTokens.has(cp)) {
          score += 180;
          matchedFields.add('tags');
        }
      }

      // Per-token evaluation (must match all tokens unless compound pair covered adjacent tokens)
      let matchedTokenCount = 0;
      for (const tokExp of tokenExpansions) {
        let tokBestScore = 0;

        for (const cand of tokExp.directCandidates) {
          if (item.nameSingularSet.has(cand)) {
            tokBestScore = Math.max(tokBestScore, 240);
            matchedFields.add('title');
          } else if (
            cand.length >= 3 &&
            item.nameTokens.some((nt) => nt.startsWith(cand))
          ) {
            tokBestScore = Math.max(tokBestScore, 165);
            matchedFields.add('title');
          }

          if (item.categoryTokens.has(cand)) {
            tokBestScore = Math.max(tokBestScore, 195);
            matchedFields.add('category');
          }

          if (item.metaTokens.has(cand)) {
            tokBestScore = Math.max(tokBestScore, 145);
            matchedFields.add('tags');
          } else if (
            cand.length >= 4 &&
            Array.from(item.metaTokens).some((mt) => mt.includes(cand))
          ) {
            tokBestScore = Math.max(tokBestScore, 110);
            matchedFields.add('tags');
          }

          if (item.descTokens.has(cand)) {
            tokBestScore = Math.max(tokBestScore, 60);
            matchedFields.add('description');
          }
        }

        // Fuzzy token rescue when exact candidates didn't match well
        if (tokBestScore === 0 && tokExp.fuzzyMatches.length > 0) {
          for (const fuz of tokExp.fuzzyMatches) {
            if (item.nameSingularSet.has(fuz)) {
              tokBestScore = Math.max(tokBestScore, 150);
              matchedFields.add('title-fuzzy');
              itemCorrectedTerms[tokExp.raw] = fuz;
            } else if (item.categoryTokens.has(fuz)) {
              tokBestScore = Math.max(tokBestScore, 130);
              matchedFields.add('category-fuzzy');
              itemCorrectedTerms[tokExp.raw] = fuz;
            } else if (item.metaTokens.has(fuz)) {
              tokBestScore = Math.max(tokBestScore, 95);
              matchedFields.add('tags-fuzzy');
              itemCorrectedTerms[tokExp.raw] = fuz;
            }
          }
        }

        if (tokBestScore > 0) {
          matchedTokenCount++;
          score += tokBestScore;
        }
      }

      // Require every meaningful token to contribute OR compound collapsed phrase match
      const requiredMatches =
        matchedCompoundInCategoryOrTitle
          ? Math.max(1, rawTokens.length - 1)
          : rawTokens.length;

      if (matchedTokenCount < requiredMatches) {
        continue;
      }

      if (matchedTokenCount === rawTokens.length && rawTokens.length > 1) {
        score += 140;
      }

      // Concise title specificity bonus when query matches title directly or via typo correction
      if (
        matchedFields.has('title') ||
        matchedFields.has('title-fuzzy') ||
        matchedFields.has('title-phrase')
      ) {
        score += Math.round(40 / Math.max(1, item.nameTokens.length));
      }

      // Direct collection intent bonus so "flower pot" prioritizes Flower Pots over decor magnets
      const itemCollectionCfg = item.collectionKey
        ? COLLECTION_BY_KEY.get(item.collectionKey)
        : undefined;
      if (
        itemCollectionCfg &&
        (compoundPairs.has(item.collectionKey!.replace(/\s+/g, '')) ||
          itemCollectionCfg.aliases.some(
            (a) =>
              compoundPairs.has(a) ||
              rawTokens.some((rt) => singularizeToken(rt) === singularizeToken(a)) ||
              Object.values(tokenCorrections).some(
                (corr) => singularizeToken(corr) === singularizeToken(a)
              )
          ))
      ) {
        score += 110;
      }

      if (priceCheck.exactMatch) {
        score += 350;
      }
      if (item.product.inStock) score += 20;
      if (item.product.badge) score += 8;

      scored.push({
        product: item.product,
        score,
        matchedFields: Array.from(matchedFields),
        exactPriceMatch: priceCheck.exactMatch,
        correctedTerms: itemCorrectedTerms,
      });
    }

    return scored;
  };

  let results = evaluateItems(false);

  // Relaxed pass only when an exact price produced 0 hits (e.g. searching "985" or "lotus 999")
  if (results.length === 0 && priceIntent.exactPrice !== null) {
    results = evaluateItems(true);
    if (results.length > 0 && !hasTextTerms) {
      isFallbackNearPrice = true;
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return compareProductsNewestFirst(a.product, b.product) || a.product.name.localeCompare(b.product.name);
  });

  // Identify matching Shopify categories to show quick collection pills
  const categoryHitCounts = new Map<string, number>();
  for (const r of results) {
    const ck = getShopifyCollection(r.product);
    if (ck) {
      categoryHitCounts.set(ck, (categoryHitCounts.get(ck) || 0) + 1);
    }
  }

  const matchedCategories: SearchCategoryMatch[] = [];
  if (hasTextTerms) {
    for (const cfg of COLLECTION_SEARCH_CONFIGS) {
      const catHits = categoryHitCounts.get(cfg.collectionKey) || 0;
      const directCatQueryMatch =
        cfg.aliases.some(
          (alias) =>
            alias === textCollapsed ||
            rawTokens.some((rt) => singularizeToken(rt) === singularizeToken(alias)) ||
            compoundPairs.has(alias) ||
            Array.from(Object.values(tokenCorrections)).some(
              (corr) => singularizeToken(corr) === singularizeToken(alias)
            )
        ) || isFuzzyTokenMatch(textCollapsed, cfg.collectionKey.replace(/\s+/g, ''));

      if (directCatQueryMatch && catHits > 0) {
        matchedCategories.push({
          collectionKey: cfg.collectionKey,
          shopCategory: cfg.shopCategory,
          label: cfg.label,
          matchCount: catHits,
          totalInCategory: index.categoryTotals.get(cfg.collectionKey) || catHits,
        });
      }
    }
  }

  matchedCategories.sort((a, b) => b.matchCount - a.matchCount);

  // Determine clean typo-correction notice if any token was rescued by fuzzy matching
  let correctedQuery: string | null = null;
  if (results.length > 0) {
    const mergedCorrections: Record<string, string> = { ...tokenCorrections };
    for (const key of Object.keys(results[0].correctedTerms)) {
      mergedCorrections[key] = results[0].correctedTerms[key];
    }
    if (Object.keys(mergedCorrections).length > 0) {
      const rebuilt = rawTokens.map((t) => mergedCorrections[t] || t).join(' ');
      if (rebuilt !== rawTokens.join(' ')) {
        correctedQuery = rebuilt;
      }
    }
  }

  return {
    results,
    matchedCategories,
    correctedQuery,
    priceIntent,
    isFallbackNearPrice,
  };
}
