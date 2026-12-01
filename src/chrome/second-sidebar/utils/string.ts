export function ellipsis(text: string, limit: number): string {
  return text.length > limit ? text.slice(0, limit - 3) + "..." : text;
}

// Vaporfox: the theme returned the matched digits as a string, but the
// notification badge expects a number.
export function parseNotifications(text: string): number | null {
  const regex = /(^|[([ ])([0-9]+)[)\] ]/gm;
  const result = regex.exec(text);
  if (!result || result.length < 3) {
    return null;
  }
  return Number(result[2]);
}
