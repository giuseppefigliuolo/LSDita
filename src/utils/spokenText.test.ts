import { describe, expect, it } from 'vitest'
import { numberToItalian, spokenGrade, toSpoken } from './spokenText'

describe('numberToItalian', () => {
  it.each([
    [0, 'zero'],
    [5, 'cinque'],
    [10, 'dieci'],
    [17, 'diciassette'],
    [20, 'venti'],
    [21, 'ventuno'],
    [28, 'ventotto'],
    [45, 'quarantacinque'],
    [90, 'novanta'],
    [100, 'cento'],
    [120, 'centoventi'],
    [180, 'centottanta'],
    [240, 'duecentoquaranta'],
    [1200, '1200'],
  ])('%i → %s', (n, words) => {
    expect(numberToItalian(n)).toBe(words)
  })
})

describe('spokenGrade', () => {
  it('reads the digit as a word and the plus as "più"', () => {
    expect(spokenGrade('6b+')).toBe('sei b più')
    expect(spokenGrade('7a')).toBe('sette a')
  })
})

describe('toSpoken', () => {
  it('turns "Allez" into "Alé", any case, keeping punctuation', () => {
    expect(toSpoken('Allez Picasass!')).toBe('Alé Picasass!')
    expect(toSpoken('Allez! Nuovo massimo')).toBe('Alé! Nuovo massimo')
    expect(toSpoken('ALLEZ, dai')).toBe('Alé, dai')
    expect(toSpoken('dai allez.')).toBe('dai alé.')
  })

  it('reads kilos naturally', () => {
    expect(toSpoken('Togli 1,5 kg.')).toBe('Togli un chilo e mezzo.')
    expect(toSpoken('Togli 26,5 kg')).toBe('Togli 26 chili e mezzo')
    expect(toSpoken('Togli 0,5 kg')).toBe('Togli mezzo chilo')
    expect(toSpoken('Togli 1 kg')).toBe('Togli un chilo')
    expect(toSpoken('Zavorra +3 kg')).toBe('Zavorra più 3 chili')
    expect(toSpoken('Trazioni Zavorrate +10kg')).toBe('Trazioni Zavorrate più 10 chili')
    expect(toSpoken('ultimo peso −2 kg')).toBe('ultimo peso meno 2 chili')
    expect(toSpoken('2,3 kg')).toBe('2 virgola 3 chili')
  })

  it('reads ranges as "o"', () => {
    expect(toSpoken('zaino 8-10 kg')).toBe('zaino 8 o 10 chili')
    expect(toSpoken('+3-5kg')).toBe('più 3 o 5 chili')
  })

  it('reads plain decimals', () => {
    expect(toSpoken('1,5')).toBe('uno e mezzo')
    expect(toSpoken('2,5 volte')).toBe('2 e mezzo volte')
    expect(toSpoken('3,2')).toBe('3 virgola 2')
  })

  it('reads climbing grades, not other number+letter words', () => {
    expect(toSpoken('Nuovo massimo, 6b+')).toBe('Nuovo massimo, sei b più')
    expect(toSpoken('Alé! Nuovo massimo, 7a')).toBe('Alé! Nuovo massimo, sette a')
    expect(toSpoken('Negative Lente 5s')).toBe('Negative Lente 5 secondi')
  })

  it('reads units, ratios and symbols', () => {
    expect(toSpoken('Trave semi-arcuata 20 mm')).toBe('Trave semi-arcuata 20 millimetri')
    expect(toSpoken('Max Hang 20mm')).toBe('Max Hang 20 millimetri')
    expect(toSpoken('Sfere Legno 12cm')).toBe('Sfere Legno 12 centimetri')
    expect(toSpoken('Repeaters 7/3 su 20mm')).toBe('Repeaters 7 su 3 su 20 millimetri')
    expect(toSpoken('Lock-off Isometrici 90°')).toBe('Lock-off Isometrici 90 gradi')
    expect(toSpoken('3×10')).toBe('3 per 10')
    expect(toSpoken('Sospensioni 7" · presa comoda')).toBe('Sospensioni 7 secondi, presa comoda')
    expect(toSpoken('Lift 20 mm · mano destra')).toBe('Lift 20 millimetri, mano destra')
    expect(toSpoken('70% del CR')).toBe('70 per cento del ci erre')
  })

  it('leaves plain cues alone', () => {
    for (const cue of ['Vai!', 'Preparati!', 'Serie 2. Vai!', 'Più trenta secondi', 'Riposo, due minuti', 'Cambia mano']) {
      expect(toSpoken(cue)).toBe(cue)
    }
  })
})
