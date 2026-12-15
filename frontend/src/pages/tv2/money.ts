export function formatMoneyDraft(amount: string) {
  const [integer, fraction] = amount.split('.');
  const decimals = fraction?.replace(/0+$/, '');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (!decimals) return grouped;
  return grouped.length <= 3 && decimals.length === 3 ? `${grouped},${decimals}0` : `${grouped},${decimals}`;
}

export function parseMoneyDraft(draft: string, allowZero: boolean) {
  const value = draft.trim();
  if (/^[1-9][0-9]{0,2},[0-9]{3}$/.test(value)) {
    return { error: 'Số tiền chưa rõ. Dùng dấu chấm để nhóm hàng nghìn hoặc thêm 0 nếu dấu phẩy chỉ phần lẻ.' } as const;
  }
  if (!/^(?:[0-9]+|[1-9][0-9]{0,2}(?:\.[0-9]{3})+)(?:,[0-9]{1,4})?$/.test(value)) {
    return { error: 'Nhập số tiền theo định dạng Việt Nam, ví dụ 50.000 hoặc 50.000,25.' } as const;
  }
  const [integer, fraction] = value.replace(/\./g, '').split(',');
  const whole = integer.replace(/^0+(?=\d)/, '');
  const decimals = fraction?.replace(/0+$/, '');
  if (whole.length > 15) {
    return { error: 'Phần nguyên của số tiền chỉ được có tối đa 15 chữ số.' } as const;
  }
  if (!allowZero && whole === '0' && !decimals) {
    return { error: 'Giá thuê sân phải lớn hơn 0 đồng.' } as const;
  }
  return { amount: decimals ? `${whole}.${decimals}` : whole } as const;
}
