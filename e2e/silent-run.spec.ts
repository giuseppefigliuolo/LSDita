import { expect, test } from './fixtures'

test('speech is recorded, never spoken, during e2e runs', async ({ page }) => {
  await page.goto('')
  const spoken = await page.evaluate(() => {
    speechSynthesis.cancel()
    speechSynthesis.speak(new SpeechSynthesisUtterance('Prova silenziosa'))
    return { texts: window.__spokenTexts, speaking: speechSynthesis.speaking, pending: speechSynthesis.pending }
  })
  expect(spoken).toEqual({ texts: ['Prova silenziosa'], speaking: false, pending: false })
})
