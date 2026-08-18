import { format, parseISO } from 'date-fns';
import { toZonedTime, formatInTimeZone } from 'date-fns-tz';

const ISTANBUL_TZ = 'Europe/Istanbul';

export function formatDate(date, pattern = 'dd.MM.yyyy') {
  if (!date) return '-';
  return formatInTimeZone(new Date(date), ISTANBUL_TZ, pattern);
}

export function formatTime(date) {
  if (!date) return '-';
  return formatInTimeZone(new Date(date), ISTANBUL_TZ, 'HH:mm');
}

export function formatDateTime(date) {
  if (!date) return '-';
  return formatInTimeZone(new Date(date), ISTANBUL_TZ, 'dd.MM.yyyy HH:mm');
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '-';
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatPhone(phone) {
  if (!phone) return '-';
  // Normalize: keep only digits
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `0${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`;
  }
  if (digits.length === 11) {
    return `0${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9)}`;
  }
  return phone;
}

export function getIstanbulNow() {
  return toZonedTime(new Date(), ISTANBUL_TZ);
}

export function toIstanbulISO(date) {
  return formatInTimeZone(date, ISTANBUL_TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
}