import { render, screen } from '@testing-library/react';
import { ProductMark, type Product } from './ProductMark';

it('draws the check over the hold-short line on the dial, with the amber heading bug', () => {
  render(
    <>
      <ProductMark product="clearance" />
      <ProductMark product="clearance" size={48} />
    </>,
  );
  const marks = screen.getAllByRole('img', { name: 'clearance mark' });
  expect(marks.map(mark => mark.getAttribute('width'))).toEqual(['24', '48']);
  for (const mark of marks) {
    // The brand file's geometry: a check over the hold-short line and its dashed pair.
    expect(mark.querySelector('path[d^="M35,37"]')).toBeTruthy();
    expect(mark.querySelector('line[stroke-dasharray]')).toBeTruthy();
    // The dial: the ring, eight ticks and the bug.
    expect(mark.querySelectorAll('circle')).toHaveLength(1);
    expect(mark.querySelectorAll('g > line')).toHaveLength(8);
    expect(mark.querySelector('polygon[points="44,2 52,2 48,9"]')).toBeTruthy();
  }
});

it("does not draw Clearance's mark under another name", () => {
  render(<ProductMark product={'autopilot' as Product} />); // code that is not type-checked
  const mark = screen.getByRole('img', { name: 'autopilot mark' });
  expect(mark.querySelectorAll('circle')).toHaveLength(1);
  expect(mark.querySelector('path')).toBeNull();
});
