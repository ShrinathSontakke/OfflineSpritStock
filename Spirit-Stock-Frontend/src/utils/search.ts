import React from 'react';

// Search index for fast lookups
interface SearchIndex {
  [key: string]: Set<number>; // word -> set of item indices
}

// Fuzzy search configuration
interface FuzzySearchConfig {
  threshold: number; // 0-1, higher = more strict
  maxDistance: number; // Maximum edit distance
  caseSensitive: boolean;
}

// Search result with relevance score
interface SearchResult<T> {
  item: T;
  index: number;
  score: number;
  matches: string[];
}

/**
 * Creates a search index from an array of items
 * @param items - Array of items to index
 * @param fields - Fields to index for searching
 * @returns Search index for fast lookups
 */
export function createSearchIndex<T>(
  items: T[],
  fields: (keyof T)[]
): SearchIndex {
  const index: SearchIndex = {};
  
  items.forEach((item, itemIndex) => {
    fields.forEach(field => {
      const value = String(item[field]).toLowerCase();
      const words = value.split(/\s+/).filter(word => word.length > 0);
      
      words.forEach(word => {
        if (!index[word]) {
          index[word] = new Set();
        }
        index[word].add(itemIndex);
      });
    });
  });
  
  return index;
}

/**
 * Performs fuzzy string matching using Levenshtein distance
 * @param query - Search query
 * @param text - Text to search in
 * @param config - Fuzzy search configuration
 * @returns Match score (0-1, higher = better match)
 */
export function fuzzyMatch(
  query: string,
  text: string,
  config: FuzzySearchConfig = {
    threshold: 0.3,
    maxDistance: 3,
    caseSensitive: false
  }
): number {
  const q = config.caseSensitive ? query : query.toLowerCase();
  const t = config.caseSensitive ? text : text.toLowerCase();
  
  if (q === t) return 1;
  if (t.includes(q)) return 0.9;
  if (q.includes(t)) return 0.8;
  
  const distance = levenshteinDistance(q, t);
  const maxLength = Math.max(q.length, t.length);
  const similarity = 1 - (distance / maxLength);
  
  return similarity >= config.threshold ? similarity : 0;
}

/**
 * Calculates Levenshtein distance between two strings
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Edit distance
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
  
  for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1, // deletion
        matrix[j - 1][i] + 1, // insertion
        matrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }
  
  return matrix[str2.length][str1.length];
}

/**
 * Performs optimized search using index and fuzzy matching
 * @param items - Array of items to search
 * @param query - Search query
 * @param index - Pre-built search index
 * @param fields - Fields to search in
 * @param config - Search configuration
 * @returns Sorted search results with relevance scores
 */
export function searchItems<T>(
  items: T[],
  query: string,
  index: SearchIndex,
  fields: (keyof T)[],
  config: FuzzySearchConfig = {
    threshold: 0.3,
    maxDistance: 3,
    caseSensitive: false
  }
): SearchResult<T>[] {
  if (!query.trim()) {
    return items.map((item, index) => ({
      item,
      index,
      score: 1,
      matches: []
    }));
  }
  
  const queryWords = query.toLowerCase().split(/\s+/).filter(word => word.length > 0);
  const results = new Map<number, { score: number; matches: string[] }>();
  
  // First pass: exact matches using index
  queryWords.forEach(word => {
    if (index[word]) {
      index[word].forEach(itemIndex => {
        const current = results.get(itemIndex) || { score: 0, matches: [] };
        current.score += 1;
        current.matches.push(word);
        results.set(itemIndex, current);
      });
    }
  });
  
  // Second pass: fuzzy matching for items not found in index
  items.forEach((item, itemIndex) => {
    if (!results.has(itemIndex)) {
      let bestScore = 0;
      const matches: string[] = [];
      
      fields.forEach(field => {
        const fieldValue = String(item[field]);
        queryWords.forEach(word => {
          const score = fuzzyMatch(word, fieldValue, config);
          if (score > bestScore) {
            bestScore = score;
            matches.push(word);
          }
        });
      });
      
      if (bestScore > 0) {
        results.set(itemIndex, { score: bestScore, matches });
      }
    }
  });
  
  // Convert to array and sort by score
  return Array.from(results.entries())
    .map(([index, { score, matches }]) => ({
      item: items[index],
      index,
      score,
      matches
    }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Hook for optimized search with caching
 * @param items - Array of items to search
 * @param fields - Fields to index and search
 * @returns Search function and index
 */
export function useOptimizedSearch<T>(items: T[], fields: (keyof T)[]) {
  const [searchIndex, setSearchIndex] = React.useState<SearchIndex>({});
  const [lastItemsLength, setLastItemsLength] = React.useState(0);
  
  // Rebuild index when items change
  React.useEffect(() => {
    if (items.length !== lastItemsLength) {
      const newIndex = createSearchIndex(items, fields);
      setSearchIndex(newIndex);
      setLastItemsLength(items.length);
    }
  }, [items, fields, lastItemsLength]);
  
  const search = React.useCallback((query: string) => {
    return searchItems(items, query, searchIndex, fields);
  }, [items, searchIndex, fields]);
  
  return { search, searchIndex };
}

/**
 * Debounced search hook for better performance
 * @param searchFn - Search function
 * @param delay - Debounce delay in milliseconds
 * @returns Debounced search function
 */
export function useDebouncedSearch<T>(
  searchFn: (query: string) => T[],
  delay: number = 300
) {
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<T[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  
  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (query.trim()) {
        setIsSearching(true);
        const searchResults = searchFn(query);
        setResults(searchResults);
        setIsSearching(false);
      } else {
        setResults([]);
      }
    }, delay);
    
    return () => clearTimeout(timeoutId);
  }, [query, searchFn, delay]);
  
  return {
    query,
    setQuery,
    results,
    isSearching
  };
} 