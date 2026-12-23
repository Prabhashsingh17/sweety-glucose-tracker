export const slots = ['fasting','breakfast','lunch','dinner'];
export const slotNames = { fasting:'Morning (fasting)', breakfast:'After breakfast', lunch:'After lunch', dinner:'After dinner' };
export const todayUTC = () => new Date().toISOString().slice(0,10);
export function validDate(s) {
  if (typeof s !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return false;
  const value = new Date(s + 'T00:00:00Z');
  return Number.isFinite(value.getTime()) && value.toISOString().slice(0,10) === s && s >= '0001-01-01';
}
export function readingError(body={}, today=todayUTC()) {
  if (!body || typeof body !== 'object') return 'Please enter a reading.';
  const {date,slot,value}=body;
  if (!validDate(date)) return 'Please enter a valid date.';
  if (date > today) return 'Date cannot be in the future.';
  if (!slots.includes(slot)) return 'Please choose a time slot.';
  if (value === undefined || value === null || value === '') return 'Please enter a glucose value.';
  if (!Number.isInteger(value) || value < 40 || value > 600) return 'Value must be a whole number between 40 and 600 mg/dl.';
  return null;
}
export function reportRange(type, date) {
  if (!validDate(date)) throw new Error('Invalid selected date');
  if (type === 'daily') return [date,date];
  const monthStart=date.slice(0,7)+'-01';
  if (type === 'month-to-date') return [monthStart,date];
  if (type === 'previous-month') {
    const last=new Date(monthStart+'T00:00:00Z');
    last.setUTCDate(0);
    const end=last.toISOString().slice(0,10);
    return [end.slice(0,7)+'-01',end];
  }
  throw new Error('Unknown report type');
}
