import { z } from 'zod';

// Formatos reaproveitados pelas rotas. Tudo que vem do cliente é validado antes de tocar no banco.

export const id = z.coerce.number().int().positive();
export const dia = z.iso.date(); // "2027-01-15"
export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'); // "09:30"

/** Guarda só os números. Aceita (11) 98765-4321, 11987654321, +55 11 9..., etc. */
export const telefone = z
  .string()
  .transform((t) => t.replace(/\D/g, ''))
  .pipe(z.string().min(10, 'Telefone com DDD').max(13, 'Telefone inválido'));

export const fuso = z.string().refine((f) => {
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: f });
    return true;
  } catch {
    return false;
  }
}, 'Fuso horário inválido (ex.: America/Sao_Paulo)');

/** Lê o :id da URL (lança 400 se não for um número válido). */
export const lerId = (valor: unknown) => id.parse(valor);
