'use strict';
document.addEventListener('input', event => {
  const input = event.target;
  if (input.matches('input[type=tel],input[name=otp]')) input.value = input.value.replace(/[^0-9]/g, '');
  if (input.type === 'datetime-local') dateBounds(Date.now());
  if (input.form) for (const field of input.form.elements) field.setCustomValidity?.('');
});
document.addEventListener('change', event => {
  const field = event.target;
  if (field.matches('[data-voucher]') && field.value) field.form.elements.collectionMode.value = 'online';
  if (field.name === 'collectionMode' && field.value !== 'online' && field.form.elements.voucherId)
    field.form.elements.voucherId.value = '';
  if (field.matches('select[data-branch]') && field.form.method === 'get') {
    const url = new URL(location.href);
    if (url.pathname === '/availability' || url.pathname === '/ops/bookings' || url.pathname === '/ops/schedule') {
      for (const key of ['date','durationMinutes','startTime']) {
        const value = field.form.elements.namedItem(key)?.value;
        if (value) url.searchParams.set(key,value);
      }
      for (const key of ['courtTypeId','courtCount','page','endTime']) url.searchParams.delete(key);
    } else url.search = '';
    url.searchParams.set('branchId',field.value);
    location.assign(url);
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-back')) history.back();
  if (button.hasAttribute('data-page')) {
    const url = new URL(location.href);
    url.searchParams.set('page', button.dataset.page);
    location.assign(url);
  }
  if (button.hasAttribute('data-remove')) {
    const row = button.closest('.row');
    const rows = [...button.form.querySelectorAll('.row')];
    if (rows.length === 1) return;
    row.remove();
    rows.filter(r => r !== row).forEach((r,i) => r.querySelectorAll('[name]').forEach(el => {
      el.name = el.name.replace(/\[\d+\]/, '[' + i + ']');
    }));
  }
  if (button.hasAttribute('data-copy')) {
    const row = button.previousElementSibling;
    const copy = row.cloneNode(true);
    copy.querySelectorAll('input,select').forEach(field => {
      field.name = field.name.replace(/\[(\d+)\]/, (_, n) => '[' + (Number(n) + 1) + ']');
    });
    row.after(copy);
  }
});
document.addEventListener('submit', event => {
  const form = event.target;
  if (event.submitter?.formNoValidate) return;
  refreshTime();
  if (form.querySelector('[data-expired]:not([hidden])') || !form.reportValidity()) {
    event.preventDefault();
    return;
  }
  for (const [start,end] of [['startTime','endTime'],['periodStart','periodEnd'],['fromDate','toDate'],['effectiveFrom','effectiveUntil']]) {
    const a = form.elements.namedItem(start), b = form.elements.namedItem(end);
    if (a?.value && b?.value && (a.value > b.value || (start === 'startTime' && a.value === b.value))) {
      event.preventDefault();
      b.setCustomValidity('Vui lòng kiểm tra thời điểm kết thúc.');
      b.reportValidity();
      return;
    }
  }
  const question = event.submitter?.dataset.confirm || form.dataset.confirm;
  if (question && !window.confirm(question)) event.preventDefault();
});
function checkQuickSearch() {
  const form = document.querySelector('.quick');
  if (!form) return;
  const date = form.elements.date.value;
  const duration = Number(form.elements.durationMinutes.value);
  for (const option of form.elements.startTime.options) {
    if (!option.value) continue;
    const [hours, minutes] = option.value.split(':').map(Number);
    option.disabled = hours * 60 + minutes + duration >= 1440
      || Date.parse(date + 'T' + option.value + ':00+07:00') <= Date.now();
  }
  if (form.elements.startTime.selectedOptions[0]?.disabled) form.elements.startTime.value = '';
}
document.addEventListener('change',checkQuickSearch);
const vnDate = ms => new Date(ms + 7 * 3600000).toISOString().slice(0,10);
function dateBounds(now) {
  const today = vnDate(now);
  for (const input of document.querySelectorAll('input[type=date][min]')) {
    if (!input.dataset.initialMin) input.dataset.initialMin = input.min;
    const isReplacement = input.name.endsWith('.replacement.date');
    input.min = isReplacement && input.dataset.initialMin > today ? input.dataset.initialMin : today;
    if (input.name === 'date' && input.max) input.max = vnDate(now + 30 * 86400000);
  }
  for (const field of document.querySelectorAll('[type=datetime-local]')) {
    const old = field.defaultValue;
    // Browsers trim trailing zeroes and sometimes seconds in datetime-local values.
    const unchanged = old && Date.parse(old + '+07:00') === Date.parse(field.value + '+07:00');
    field.min = unchanged ? field.value : today + 'T00:00';
  }
  const warning = document.querySelector('[data-expired]');
  if (warning) {
    const form = warning.closest('form');
    const expired = form.elements.namedItem('series.periodStart').value < today ||
      [...form.querySelectorAll('[data-preview]')].some(row => Date.parse(row.dataset.preview) <= now);
    warning.hidden = !expired;
    const confirm = form.querySelector('button');
    if (confirm) confirm.disabled = expired;
  }
}
function refreshTime() {
  dateBounds(Date.now());
  checkQuickSearch();
  const now = Date.now();
  for (const row of document.querySelectorAll('[data-slot]')) row.hidden = Date.parse(row.dataset.slot) <= now;
  for (const control of document.querySelectorAll('[data-from],[data-until]')) {
    control.hidden = now < Date.parse(control.dataset.from) || now >= Date.parse(control.dataset.until);
  }
  const clock = document.querySelector('[data-clock]');
  if (clock) clock.textContent = new Date(now).toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh'});
}
refreshTime();
window.addEventListener('focus', refreshTime);
if (document.querySelector('input[type=date][min],input[type=datetime-local],[data-expired],.quick,[data-clock],[data-slot],[data-from],[data-until]')) setInterval(refreshTime, 1000);

document.querySelectorAll('[data-instant]').forEach(node => {
  const date = new Date(node.textContent);
  if (Number.isFinite(date.valueOf())) node.textContent = date.toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh'});
});
