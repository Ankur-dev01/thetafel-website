// Pure checks for the readable-slug rules (lib/restaurants/slug.ts).
import { test, expect } from '@playwright/test'
import {
  buildSlugBase,
  slugCandidate,
  slugify,
  slugProblem,
  RESERVED_SLUGS,
  SLUG_MAX,
} from '../../../lib/restaurants/slug'

test.describe('slugify', () => {
  test('accents are removed, only a-z 0-9 and single hyphens remain', () => {
    expect(slugify('Café de Zon')).toBe('cafe-de-zon')
    expect(slugify('Crêperie Ça va?')).toBe('creperie-ca-va')
    expect(slugify('Ñandú & Søn')).toBe('nandu-en-son')
    expect(slugify('Straße 42')).toBe('strasse-42')
    expect(slugify('  --Hello___World--  ')).toBe('hello-world')
    expect(slugify('!!!')).toBe('')
  })
})

test.describe('buildSlugBase', () => {
  test('display name + city', () => {
    expect(buildSlugBase('OTS', 'Eindhoven')).toBe('ots-eindhoven')
    expect(buildSlugBase('Restaurant Wings Hoogvliet', 'Rotterdam')).toBe('restaurant-wings-hoogvliet-rotterdam')
  })
  test('legal forms are dropped from the name', () => {
    expect(buildSlugBase('Restaurant Babbels V.O.F', 'Haarlem')).toBe('restaurant-babbels-haarlem')
    expect(buildSlugBase('De Gouden Lepel B.V.', 'Utrecht')).toBe('de-gouden-lepel-utrecht')
    expect(buildSlugBase('Bistro Bravo VOF', 'Delft')).toBe('bistro-bravo-delft')
  })
  test('legal-form letters inside a word are kept', () => {
    expect(buildSlugBase('Bovine Bistro', 'Leiden')).toBe('bovine-bistro-leiden')
  })
  test('the city is not repeated when the name already has it', () => {
    expect(buildSlugBase('Eindhoven Eethuis', 'Eindhoven')).toBe('eindhoven-eethuis')
    expect(buildSlugBase('Brasserie Den Haag', 'Den Haag')).toBe('brasserie-den-haag')
  })
  test('no city → name only; nothing usable → empty', () => {
    expect(buildSlugBase('OTS', null)).toBe('ots')
    expect(buildSlugBase('', 'Utrecht')).toBe('')
    expect(buildSlugBase(null, 'Utrecht')).toBe('')
  })
  test('long names are cut to the limit on a word boundary', () => {
    const base = buildSlugBase('Het Allerbeste Restaurant van de Wereld en Omstreken Met Een Hele Lange Naam', 'Amsterdam')
    expect(base.length).toBeLessThanOrEqual(SLUG_MAX)
    expect(base.endsWith('-')).toBe(false)
    expect(base.startsWith('het-allerbeste-restaurant')).toBe(true)
  })
})

test.describe('slugCandidate', () => {
  test('numbering for collisions', () => {
    expect(slugCandidate('ots-eindhoven', 1)).toBe('ots-eindhoven')
    expect(slugCandidate('ots-eindhoven', 2)).toBe('ots-eindhoven-2')
    expect(slugCandidate('ots-eindhoven', 12)).toBe('ots-eindhoven-12')
  })
  test('the suffix never pushes the slug over the limit', () => {
    const base = 'a'.repeat(SLUG_MAX)
    for (const n of [2, 9, 10, 40]) {
      const c = slugCandidate(base, n)
      expect(c.length).toBeLessThanOrEqual(SLUG_MAX)
      expect(c.endsWith(`-${n}`)).toBe(true)
    }
  })
})

test.describe('slugProblem', () => {
  test('accepts normal slugs', () => {
    for (const ok of ['ots-eindhoven', 'cafe-de-zon-2', 'abc', 'a1b2c3']) expect(slugProblem(ok)).toBeNull()
  })
  test('shape problems', () => {
    expect(slugProblem('ab')).toBe('too_short')
    expect(slugProblem('a'.repeat(SLUG_MAX + 1))).toBe('too_long')
    for (const bad of ['Café', 'has space', '-lead', 'trail-', 'double--hyphen', 'under_score', 'dot.dot']) {
      expect(slugProblem(bad), bad).toBe('invalid_chars')
    }
  })
  test('reserved words and draft prefix are never allowed', () => {
    for (const w of ['dashboard', 'api', 'en', 'r', 'q', 'admin', 'login', 'www']) {
      expect(RESERVED_SLUGS.has(w), w).toBe(true)
    }
    expect(slugProblem('dashboard')).toBe('reserved')
    expect(slugProblem('admin')).toBe('reserved')
    expect(slugProblem('www')).toBe('reserved')
    expect(slugProblem('draft-0123456789abcdef')).toBe('draft_prefix')
  })
})
