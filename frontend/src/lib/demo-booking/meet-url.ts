/** "meet.google.com/abc-d...", for link text. The link itself keeps the full URL. */
export function shortMeetUrl(url: string): string {
  const { host, pathname } = new URL(url);
  const code = pathname.slice(1);

  return `${host}/${code.length > 5 ? `${code.slice(0, 5)}...` : code}`;
}
