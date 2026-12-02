import {
  CLIENT_STRINGS as clientStrings,
  CLIENT_STRINGS_REF as referenceClientStrings
} from '@/assets/data'
import type { TranslationDict } from '@/assets/data'
import { PARSER_CLIENT_STRING_ALIASES as generatedClientStringAliases } from './client-string-variants.generated'

// Only include keys that need parser-side compatibility variants.
// Keeping this list narrow reduces type churn when syncing upstream.
export type ClientStringVariantKey =
  | 'PREFIX_MODIFIER'
  | 'SUFFIX_MODIFIER'
  | 'CRAFTED_PREFIX'
  | 'CRAFTED_SUFFIX'
  | 'IMPLICIT_MODIFIER'
  | 'FRACTURED_PREFIX'
  | 'FRACTURED_SUFFIX'
  | 'RARE_ONLY_PREFIX'
  | 'RARE_ONLY_SUFFIX'
  | 'CORRUPTED_IMPLICIT'
  | 'FOULBORN_MODIFIER'
  | 'VESTIGIAL_IMPLICIT'
  | 'SPLIT'
  | 'UNSCALABLE_VALUE'
  | 'MEMORY_STRANDS'

export type ClientStringRegexKey = {
  [K in keyof TranslationDict]-?: NonNullable<TranslationDict[K]> extends RegExp ? K : never
}[keyof TranslationDict]

type ClientStringAliasMap = Partial<Record<ClientStringVariantKey, readonly string[]>>
type ClientStringStripResult = { matched: boolean, value: string }

// Generated from the exported ClientStrings tables by the Helper project.
const PARSER_CLIENT_STRING_ALIASES: ClientStringAliasMap = generatedClientStringAliases

/**
 * Returns the canonical translation value together with any parser-only
 * compatibility variants.
 *
 * Example:
 * `getClientStringVariants('SPLIT')`
 * -> `['Split', '分裂(Split)']`
 *
 * `getClientStringVariants('CRAFTED_PREFIX')`
 * -> `['Master Crafted Prefix Modifier', '▲ 工艺前缀', '大师工艺 ▲ 前缀词缀']`
 */
export function getClientStringVariants (
  key: ClientStringVariantKey
): readonly string[] {
  const canonical = clientStrings[key]
  const aliases = PARSER_CLIENT_STRING_ALIASES[key] ?? []
  return canonical === undefined
    ? aliases
    : [...new Set([canonical, ...aliases])]
}

function getSortedClientStringVariants (key: ClientStringVariantKey): string[] {
  return [...getClientStringVariants(key)]
    .sort((left, right) => right.length - left.length)
}

/**
 * Checks whether `value` matches any canonical or compatibility string for one
 * key or a group of keys.
 *
 * Example:
 * `matchesClientString('SPLIT', 'Split')`
 * -> `true`
 *
 * `matchesClientString(['IMPLICIT_MODIFIER', 'CORRUPTED_IMPLICIT'], '基底词缀')`
 * -> `true`
 */
export function matchesClientString (
  keyOrKeys: ClientStringVariantKey | readonly ClientStringVariantKey[],
  value: string
): boolean {
  const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]
  return keys.some(key => getClientStringVariants(key).includes(value))
}

export function execClientStringRegex (
  keyOrKeys: ClientStringRegexKey | readonly ClientStringRegexKey[],
  value: string
): { key: ClientStringRegexKey, match: RegExpExecArray } | null {
  const keys = (Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]) as readonly ClientStringRegexKey[]
  // These dictionaries are initialized after this module is loaded.
  const dictionaries = [referenceClientStrings, clientStrings] as const

  for (const key of keys) {
    for (const dictionary of dictionaries) {
      const regex = dictionary[key]
      if (!regex) continue
      regex.lastIndex = 0
      const match = regex.exec(value)
      if (match) {
        return { key, match }
      }
    }
  }

  return null
}

export function testClientStringRegex (
  keyOrKeys: ClientStringRegexKey | readonly ClientStringRegexKey[],
  value: string
): boolean {
  return execClientStringRegex(keyOrKeys, value) !== null
}

/**
 * Removes a trailing canonical or compatibility string and tells the caller
 * whether a suffix was stripped.
 *
 * Example:
 * `stripTrailingClientString('UNSCALABLE_VALUE', 'Nearby Allies have +10% to Critical Strike Multiplier - 数值不可调整')`
 * -> `{ matched: true, value: 'Nearby Allies have +10% to Critical Strike Multiplier' }`
 */
export function stripTrailingClientString (
  key: ClientStringVariantKey,
  value: string
): ClientStringStripResult {
  const variants = getSortedClientStringVariants(key)

  for (const variant of variants) {
    if (value.endsWith(variant)) {
      return {
        matched: true,
        value: value.slice(0, -variant.length)
      }
    }
  }

  return { matched: false, value }
}

/**
 * Removes a leading canonical or compatibility string and tells the caller
 * whether a heading was stripped.
 */
export function stripLeadingClientString (
  key: ClientStringVariantKey,
  value: string
): ClientStringStripResult {
  const variants = getSortedClientStringVariants(key)

  for (const variant of variants) {
    if (value.startsWith(variant)) {
      return {
        matched: true,
        value: value.slice(variant.length)
      }
    }
  }

  return { matched: false, value }
}
