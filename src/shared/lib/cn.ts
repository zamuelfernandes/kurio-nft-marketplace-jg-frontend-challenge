import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Junta classes condicionais e resolve conflitos do Tailwind (padrão shadcn). */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
