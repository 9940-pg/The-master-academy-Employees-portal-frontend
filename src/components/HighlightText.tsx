import { Fragment } from 'react';

interface HighlightTextProps {
  text: string | null | undefined;
  query?: string;
  terms?: string[];
  className?: string;
}

/**
 * Highlights matching keywords, partial words, or backend-matched synonyms inside text.
 */
export function HighlightText({ text, query, terms, className }: HighlightTextProps) {
  const source = text ?? '';
  if (!source) return null;

  const rawTokens = (query ?? '')
    .trim()
    .toLowerCase()
    .split(/[\s,;"]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const mergedTerms = Array.from(
    new Set([
      ...rawTokens,
      ...(terms ?? []).map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2),
    ]),
  ).sort((a, b) => b.length - a.length);

  if (mergedTerms.length === 0) {
    return <span className={className}>{source}</span>;
  }

  const escaped = mergedTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = source.split(regex);

  if (parts.length <= 1) {
    return <span className={className}>{source}</span>;
  }

  const lowerSet = new Set(mergedTerms);

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        lowerSet.has(part.toLowerCase()) ? (
          <mark
            key={idx}
            className="rounded bg-academy-primary/30 text-academy-accent px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </span>
  );
}
