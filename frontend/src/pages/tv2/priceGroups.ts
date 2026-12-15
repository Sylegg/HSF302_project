import type { Availability } from '../../api/tv2';

type Block = NonNullable<Availability['quote']>['blocks'][number];

// API prices use DECIMAL(19,4). Sum the quoted amounts without rounding or recalculating rates.
function units(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(4, '0'));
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
