/** One pastel per card of the week, in order: A, B and C never look alike */
const DAY_PASTEL = ['bg-pastel-coral', 'bg-pastel-mint', 'bg-pastel-lavender', 'bg-pastel-butter', 'bg-pastel-sage']

/** The pastel of the week's card at `index` (A is 0), the same on Home and in Progressi */
export const dayPastel = (index: number) => DAY_PASTEL[index % DAY_PASTEL.length]
