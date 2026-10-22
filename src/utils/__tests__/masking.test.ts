import {
  digitGroupMasks,
  maskNumberText,
  numberMasks,
  rectFromPoints,
  type WordBox,
} from '../masking';

const word = (text: string, x: number, y = 0.5, width = 0.1): WordBox => ({
  text,
  x,
  y,
  width,
  height: 0.04,
});

const aadhaarLine = [word('1234', 0.2), word('5678', 0.32), word('9012', 0.44)];

describe('numberMasks', () => {
  it('hides all but the last four digits of a known number with one bar', () => {
    const boxes = numberMasks([word('Name', 0.1, 0.2), ...aadhaarLine], '1234 5678 9012');
    expect(boxes).toHaveLength(1);
    // Padded a little past the first group, stopping short of 9012 (at 0.44).
    expect(boxes[0]!.x).toBeCloseTo(0.188);
    expect(boxes[0]!.x + boxes[0]!.width).toBeCloseTo(0.426);
  });

  it('covers part of a word when the number is printed in one piece', () => {
    const [box] = numberMasks([word('ABCDE1234F', 0.3, 0.5, 0.2)], 'abcde1234f');
    // 6 of 10 characters hidden.
    expect(box!.width).toBeCloseTo(0.12 + 0.012 + 0.006);
  });

  it('finds every copy and ignores words on other lines', () => {
    const back = aadhaarLine.map((w) => ({ ...w, y: 0.8 }));
    expect(numberMasks([...aadhaarLine, ...back], '123456789012')).toHaveLength(2);
    const split = [word('1234', 0.2), word('5678', 0.32, 0.9), word('9012', 0.44, 0.9)];
    expect(numberMasks(split, '123456789012')).toHaveLength(0);
  });
});

describe('digitGroupMasks', () => {
  it('spots Aadhaar and VID groups without knowing the number', () => {
    const vid = [0.1, 0.22, 0.34, 0.46].map((x) => word('1111', x, 0.7));
    expect(digitGroupMasks([...aadhaarLine, ...vid])).toHaveLength(2);
    expect(digitGroupMasks([word('123456789012', 0.2, 0.5, 0.3)])).toHaveLength(1);
    expect(digitGroupMasks([word('2024', 0.1), word('Male', 0.3)])).toHaveLength(0);
    // "VID : 9111 …" read with the label stuck to the first group: only its digits hide.
    const glued = [
      word('VID:9111', 0.1, 0.5, 0.16),
      ...[0.3, 0.4, 0.5].map((x) => word('2222', x)),
    ];
    const boxes = digitGroupMasks(glued);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.x).toBeCloseTo(0.18 - 0.012);
    expect(boxes[0]!.x + boxes[0]!.width).toBeCloseTo(0.5 + 0.006);
    expect(digitGroupMasks([word('12/2024', 0.1), word('3333', 0.3), word('4444', 0.4)])).toEqual(
      [],
    );
  });
});

describe('maskNumberText', () => {
  it('keeps the last four characters', () => {
    expect(maskNumberText('1234 5678 9012')).toBe('XXXX XXXX 9012');
    expect(maskNumberText('ABCDE1234F')).toBe('XXXXXX234F');
    expect(maskNumberText('12')).toBe('12');
  });
});

describe('rectFromPoints', () => {
  it('orders and clamps corners', () => {
    const rect = rectFromPoints({ x: 0.6, y: 1.2 }, { x: 0.2, y: 0.4 });
    expect(rect.x).toBe(0.2);
    expect(rect.y).toBe(0.4);
    expect(rect.width).toBeCloseTo(0.4);
    expect(rect.height).toBeCloseTo(0.6);
  });
});
