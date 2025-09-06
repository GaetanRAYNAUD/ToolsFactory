const formatterShort = new Intl.DurationFormat('fr-FR', { style: 'short', zeroDisplay: 'drop' });

export function formatDuration(totalSeconds: number, includeSeconds: boolean = false): string {
  if (totalSeconds < 0) {
    totalSeconds = 0;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return formatterShort.format({ hours, minutes, seconds: includeSeconds ? seconds : 0 });
}
