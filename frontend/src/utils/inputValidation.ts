export const phonePattern = '0[0-9]{9}';
export const phoneHint = 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.';
const phoneRegex = new RegExp('^' + phonePattern + '$');

export function validPhone(value: string) {
  return phoneRegex.test(value);
}

export function futureSlot(date: string, time: string, now = Date.now()) {
  return Date.parse(date + 'T' + time + '+07:00') > now;
}
