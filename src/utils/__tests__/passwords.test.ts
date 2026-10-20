import { buildPassword, hostOf, isPasswordOld, passwordStrength, webAddress } from '../passwords';

/** Deterministic byte source: counts up and wraps. */
function counter(start = 0) {
  let next = start;
  return (count: number) => Uint8Array.from({ length: count }, () => next++ % 256);
}

describe('buildPassword', () => {
  it('has the requested length and one of every chosen class', () => {
    const password = buildPassword({ length: 20, digits: true, symbols: true }, counter(7));
    expect(password).toHaveLength(20);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[2-9]/);
    expect(password).toMatch(/[!@#$%^&*\-_=+?]/);
  });

  it('leaves out classes that are switched off and look-alike characters', () => {
    for (let seed = 0; seed < 50; seed++) {
      const password = buildPassword({ length: 32, digits: false, symbols: false }, counter(seed));
      expect(password).toMatch(/^[A-Za-z]+$/);
      expect(password).not.toMatch(/[0O1lI]/);
    }
  });

  it('generates strong passwords by default length', () => {
    const password = buildPassword({ length: 16, digits: true, symbols: true }, counter(3));
    expect(passwordStrength(password)).toBeGreaterThanOrEqual(3);
  });
});

describe('addresses', () => {
  it('pulls the host out of what people type', () => {
    expect(hostOf('https://www.netflix.com/login')).toBe('netflix.com');
    expect(hostOf('kite.zerodha.com')).toBe('kite.zerodha.com');
    expect(hostOf('Home wifi')).toBeNull();
    expect(hostOf('')).toBeNull();
  });

  it('adds https:// to bare domains only', () => {
    expect(webAddress('amazon.in')).toBe('https://amazon.in');
    expect(webAddress('http://192.168.1.1')).toBe('http://192.168.1.1');
    expect(webAddress('not a site')).toBeNull();
  });
});

describe('isPasswordOld', () => {
  it('flags passwords older than a year', () => {
    const now = new Date('2026-10-20T00:00:00Z');
    expect(isPasswordOld('2025-10-01T00:00:00Z', now)).toBe(true);
    expect(isPasswordOld('2026-01-01T00:00:00Z', now)).toBe(false);
  });
});
