import { expect, test } from './fixtures'

test('warmup page shows computed finger ramp from CR and warns when CR is missing', async ({ page }) => {
  // Week 2 (Oct 12, 2026): Lead has cr_half_crimp 77 kg and bodyweight 67 kg
  await page.clock.setFixedTime(new Date('2026-10-12T10:00:00+02:00'))
  await page.goto('#/warmup')
  await expect(page.getByText('Rampa dita · settimana 2')).toBeVisible()
  await expect(page.getByText('50%', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('70%', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('85%', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/giornata 65,5 kg/).first()).toBeVisible()

  // Missing CR benchmark -> shows "Manca il CR"
  await page.addInitScript(() => {
    localStorage.setItem(
      'LSDita-benchmarks',
      JSON.stringify({
        state: {
          results: {
            lead_autumn_2026: {
              w0: { cr_half_crimp: '', cr_open_hand: '' },
              deload1: { cr_half_crimp: '', cr_open_hand: '' },
            },
          },
          bodyweightKg: null,
        },
        version: 0,
      }),
    )
  })
  await page.reload()
  await expect(page.getByText('Manca il CR').first()).toBeVisible()
})

test('guide-only day can be marked done and daily sessions track weekly count per day', async ({ page }) => {
  // Week 7 of Lead (Nov 16, 2026): has "dita" daily session and guide-only tuesday session
  await page.clock.setFixedTime(new Date('2026-11-16T10:00:00+01:00'))

  // Mark guide-only Tuesday session done manually
  await page.goto('#/workout/7/tuesday')
  await page.getByRole('button', { name: /Segna come completata/ }).click()
  await expect(page.getByRole('button', { name: /Sessione completata/ })).toBeDisabled()

  await page.goto('#/')
  await expect(page.getByRole('button', { name: /Martedì.*fatto/ })).toBeVisible()

  // Complete daily "dita" session on Monday Nov 16
  await page.goto('#/workout/7/dita/active')
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Salta', exact: true }).first().click()
    await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  }
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page).toHaveURL(/#\/$/)

  // Today: daily row shows ", fatto" and "1 volta questa settimana"
  await expect(page.getByRole('button', { name: /Abrahangs · dita ogni giorno.*fatto/ })).toBeVisible()
  await expect(page.getByText('1 volta questa settimana')).toBeVisible()

  // Tomorrow (Nov 17): daily session is reset to todo while keeping weekly count
  await page.clock.setFixedTime(new Date('2026-11-17T10:00:00+01:00'))
  await page.reload()
  await expect(page.getByRole('button', { name: /Abrahangs · dita ogni giorno.*fatto/ })).toHaveCount(0)
  await expect(page.getByText('1 volta questa settimana')).toBeVisible()
})

test('logbook supports adding, filtering, editing and deleting climbs', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-22T10:00:00+01:00'))
  await page.goto('#/logbook')
  await expect(page.getByText('Nessuna scalata registrata')).toBeVisible()

  // Add a sport flash
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Luna Nascente')
  await page.getByPlaceholder(/Finale Ligure/).fill('Ferentillo')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()
  await expect(page.getByRole('heading', { name: 'Aggiungi scalata' })).toHaveCount(0)
  await expect(page.getByText('Luna Nascente')).toBeVisible()

  // Add a boulder onsight
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Blocco Blu')
  await page.locator('label', { hasText: 'Stile' }).locator('select').selectOption('boulder')
  await page.locator('label', { hasText: 'Grado' }).locator('select').selectOption('6b')
  await page.locator('label', { hasText: 'Tipo di salita' }).locator('button', { hasText: 'A vista' }).click()
  await page.getByPlaceholder(/Finale Ligure/).fill('Meschia')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()
  await expect(page.getByRole('heading', { name: 'Aggiungi scalata' })).toHaveCount(0)

  // Filter by Boulder -> only Blocco Blu visible
  await page.getByRole('button', { name: 'Boulder', exact: true }).click()
  await expect(page.getByText('Blocco Blu')).toBeVisible()
  await expect(page.getByText('Luna Nascente')).toHaveCount(0)

  // Reset style filter, filter by Flash -> only Luna Nascente visible
  await page.getByRole('button', { name: 'Tutto', exact: true }).click()
  await page.getByRole('button', { name: 'Flash', exact: true }).click()
  await expect(page.getByText('Luna Nascente')).toBeVisible()
  await expect(page.getByText('Blocco Blu')).toHaveCount(0)

  // Edit Luna Nascente and then delete Blocco Blu
  await page.getByRole('button', { name: 'Tutti gli stili', exact: true }).click()
  await page.getByText('Luna Nascente').click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Luna Piena')
  await page.getByRole('button', { name: 'Salva modifiche' }).click()
  await expect(page.getByRole('heading', { name: 'Modifica scalata' })).toHaveCount(0)
  await expect(page.getByText('Luna Piena')).toBeVisible()

  await page.getByText('Blocco Blu').click()
  await page.getByRole('button', { name: 'Elimina' }).click()
  await expect(page.getByRole('heading', { name: 'Modifica scalata' })).toHaveCount(0)
  await expect(page.getByText('Blocco Blu')).toHaveCount(0)
  await expect(page.getByText('Luna Piena')).toBeVisible()
})
