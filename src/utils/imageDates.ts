export { emptyCamera, newId } from '../model';

export function fileDate(value: unknown) {
  if (!(value instanceof Date) || Number.isNaN(value.valueOf())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate())
    + 'T' + pad(value.getHours()) + ':' + pad(value.getMinutes()) + ':' + pad(value.getSeconds());
}
