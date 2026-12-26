import { useSettingsStore } from '../../store/useSettingsStore'
import type { ProgramId } from '../../types'

/** Whose name and logo the gym app wears */
export interface PtBrand {
  /** "Il programma di …", and the wordmark of the week's poster */
  name: string
  /** The tab's title, the PT switch, the poster's signature */
  title: string
  /** Under the name where there's room: Impostazioni's last line, the poster without a logo */
  role: string
  /** File in public/icons, drawn in the same 444-unit box as gc-logo.svg */
  logo: string
  /** Start of the shared image's file name */
  slug: string
  /** Who writes the next card: "Chiedi a …" and "finché … non ti dà la scheda nuova" */
  asks: string
  giver: string
  /** Who the week's poster is for: "per …" */
  reader: string
}

/** The coach the gym app was made for: its default */
const COACH: PtBrand = {
  name: 'Giovanni Chiurazzi',
  title: 'Giovanni Chiurazzi PT',
  role: 'Personal Trainer',
  logo: 'gc-logo.svg',
  slug: 'chiurazzi',
  asks: 'a Giovanni Chiurazzi',
  giver: 'Giovanni Chiurazzi',
  reader: 'Giovanni Chiurazzi PT',
}

/** Cards that wear a name of their own: the athlete's, for a personal card */
const BRANDS: Partial<Record<ProgramId, PtBrand>> = {
  salvatore_ipertrofia: {
    name: 'Salvatore Tursi',
    title: 'Salvatore Tursi',
    role: 'Scheda personalizzata',
    logo: 'st-logo.svg',
    slug: 'salvatore',
    asks: 'al tuo trainer',
    giver: 'il tuo trainer',
    reader: 'il tuo trainer',
  },
}

export function ptBrand(program: ProgramId): PtBrand {
  return BRANDS[program] ?? COACH
}

export function brandLogoUrl(brand: PtBrand): string {
  return `${import.meta.env.BASE_URL}icons/${brand.logo}`
}

/** The brand of the program in use */
export function usePtBrand(): PtBrand {
  return ptBrand(useSettingsStore((s) => s.selectedProgram))
}
