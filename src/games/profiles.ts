export function normalizeProfileName(name: string): string {
  return name.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es')
}
