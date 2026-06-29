export function sortTimes(times: string[]): string[] {
  return [...times].sort();
}

export function addTime(times: string[], time: string) {
  if (times.includes(time)) return times;
  return sortTimes([...times, time]);
}

export function removeTime(times: string[], time: string) {
  return times.filter((t) => t !== time);
}
