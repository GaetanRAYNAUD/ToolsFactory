declare namespace Intl {
  interface DurationFormatOptions {
    style?: 'long' | 'short' | 'narrow' | 'digital';
    years?: 'long' | 'short' | 'narrow';
    months?: 'long' | 'short' | 'narrow';
    weeks?: 'long' | 'short' | 'narrow';
    days?: 'long' | 'short' | 'narrow';
    hours?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    minutes?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    seconds?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    milliseconds?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    microseconds?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    nanoseconds?: 'long' | 'short' | 'narrow' | 'numeric' | '2-digit';
    zeroDisplay?: 'drop' | 'always';
    fractionalDigits?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  }

  interface Duration {
    years?: number;
    months?: number;
    weeks?: number;
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
    milliseconds?: number;
    microseconds?: number;
    nanoseconds?: number;
  }

  class DurationFormat {
    constructor(locales?: string | string[], options?: DurationFormatOptions);
    format(duration: Duration): string;
  }
}