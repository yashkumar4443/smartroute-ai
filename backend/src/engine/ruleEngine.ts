import { Rule } from '../types';

export interface CompiledRule {
  rule: Rule;
  regex: RegExp;
  placeholderNames: string[];
}

export interface RuleMatchResult {
  rule: Rule;
  placeholders: Record<string, string>;
  renderedResponse: string;
}

const TYPE_REGEX_MAP: Record<string, string> = {
  email: '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}',
  number: '\\d+(?:\\.\\d+)?',
  amount: '\\$?\\d+(?:\\.\\d{1,2})?',
  days: '\\d+',
  word: '[A-Za-z0-9_-]+',
  slug: '[A-Za-z0-9_-]+',
  order_id: '[A-Za-z0-9#-]{3,}',
  ticket_id: '[A-Za-z0-9#-]{3,}',
  invoice_id: '[A-Za-z0-9#-]{3,}',
  user_id: '[A-Za-z0-9_-]+',
  plan: '[A-Za-z0-9_-]+',
  any: '.+?',
};

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compiles a human-readable pattern such as:
 *   "order status {order_id}" or "reset password for {email}"
 * into a case-insensitive RegExp with named capture groups.
 */
export function compileRulePattern(pattern: string): {
  regex: RegExp;
  placeholderNames: string[];
} {
  const placeholderNames: string[] = [];
  const tokenRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)(?::([a-zA-Z_]+))?\}/g;

  let regexStr = '^\\s*';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(pattern)) !== null) {
    const literalPart = pattern.slice(lastIndex, match.index);
    if (literalPart) {
      // Collapse literal spaces to flexible whitespace matching
      regexStr += escapeRegex(literalPart).replace(/\\?\s+/g, '\\s+');
    }

    const name = match[1];
    const explicitType = match[2]?.toLowerCase();
    const inferredType = explicitType || (TYPE_REGEX_MAP[name.toLowerCase()] ? name.toLowerCase() : 'any');
    const groupPattern = TYPE_REGEX_MAP[inferredType] || TYPE_REGEX_MAP.any;

    placeholderNames.push(name);
    regexStr += `(?<${name}>${groupPattern})`;
    lastIndex = tokenRegex.lastIndex;
  }

  const trailingLiteral = pattern.slice(lastIndex);
  if (trailingLiteral) {
    regexStr += escapeRegex(trailingLiteral).replace(/\\?\s+/g, '\\s+');
  }

  // Allow optional trailing punctuation (?, ., !) and whitespace
  regexStr += '[\\s?.!]*$';

  return {
    regex: new RegExp(regexStr, 'i'),
    placeholderNames,
  };
}

/**
 * Replaces both `{key}` and `{{key}}` placeholders in a response template.
 */
export function renderTemplate(
  template: string,
  placeholders: Record<string, string>
): string {
  return template.replace(/\{\{?([a-zA-Z_][a-zA-Z0-9_]*)\}?\}/g, (full, key: string) => {
    return key in placeholders ? placeholders[key] : full;
  });
}

export class RuleEngine {
  private compiledRules: CompiledRule[] = [];

  public loadRules(rules: Rule[]): void {
    this.compiledRules = rules
      .filter((r) => r.isActive)
      .sort((a, b) => a.priority - b.priority)
      .map((rule) => {
        const { regex, placeholderNames } = compileRulePattern(rule.pattern);
        return { rule, regex, placeholderNames };
      });
  }

  public match(query: string): RuleMatchResult | null {
    const normalizedQuery = query.trim().replace(/\s+/g, ' ');
    if (!normalizedQuery) return null;

    for (const compiled of this.compiledRules) {
      const m = compiled.regex.exec(normalizedQuery);
      if (m) {
        const placeholders: Record<string, string> = {};
        for (const name of compiled.placeholderNames) {
          if (m.groups && m.groups[name] !== undefined) {
            placeholders[name] = m.groups[name].trim();
          }
        }
        return {
          rule: compiled.rule,
          placeholders,
          renderedResponse: renderTemplate(compiled.rule.responseTemplate, placeholders),
        };
      }
    }

    return null;
  }
}

/**
 * Tests a single ad-hoc rule pattern + template against a sample query.
 */
export function testRulePattern(
  pattern: string,
  responseTemplate: string,
  query: string
): { matched: boolean; placeholders: Record<string, string>; renderedResponse: string | null } {
  const { regex, placeholderNames } = compileRulePattern(pattern);
  const m = regex.exec(query.trim().replace(/\s+/g, ' '));
  if (!m) {
    return { matched: false, placeholders: {}, renderedResponse: null };
  }
  const placeholders: Record<string, string> = {};
  for (const name of placeholderNames) {
    if (m.groups && m.groups[name] !== undefined) {
      placeholders[name] = m.groups[name].trim();
    }
  }
  return {
    matched: true,
    placeholders,
    renderedResponse: renderTemplate(responseTemplate, placeholders),
  };
}
