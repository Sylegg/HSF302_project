import type { Availability } from '../../api/tv2';

type Block = NonNullable<Availability['quote']>['blocks'][number];

// API prices use DECIMAL(19,4). Sum the quoted amounts without rounding or recalculating rates.
function units(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(4, '0').slice(0, 4));
}

function formatUnits(value: bigint) {
  return `${value / 10000n}.${String(value % 10000n).padStart(4, '0')}`;
}

/** Quoted total after an offer discount, when the order still stays above zero and meets the minimum. */
export function quoteWithDiscount(total: string, discount: string, minOrder = '0') {
  const due = units(total);
  const off = units(discount);
  const min = units(minOrder || '0');
  if (off <= 0n) return { payable: total, applied: false, reason: 'Ưu đãi không có mức giảm.' };
  if (due < min) return { payable: total, applied: false, reason: 'Đơn chưa đạt mức tối thiểu của ưu đãi này.' };
  if (due <= off) return { payable: total, applied: false, reason: 'Số phải trả sau giảm phải lớn hơn 0.' };
  return { payable: formatUnits(due - off), applied: true, reason: null as string | null };
}

export function groupCourtPrices(blocks: readonly Block[]) {
  const groups: Block[] = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (last && last.endTime === block.startTime && last.courtCount === block.courtCount
        && units(last.unitPrice) === units(block.unitPrice)) {
      last.endTime = block.endTime;
      const total = units(last.amount) + units(block.amount);
      last.amount = `${total / 10000n}.${String(total % 10000n).padStart(4, '0')}`;
    } else {
      groups.push({ ...block });
    }
  }
  return groups;
}
