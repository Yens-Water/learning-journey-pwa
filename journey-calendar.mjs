export const calendarScope = 'https://www.googleapis.com/auth/calendar.events.owned.readonly';

function localDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function nextDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

export function calendarTag(folderName) {
  return '#' + folderName.normalize('NFKC').trim().replace(/\s+/g, '_');
}

export function calendarEventsByDate(events, days, tag) {
  const safeTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = new RegExp(safeTag + '(?![\\p{L}\\p{M}\\p{N}_])', 'iu');
  const grouped = new Map(days.map(day => [day, []]));
  const time = new Intl.DateTimeFormat('zh-TW', {hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  for (const event of events) {
    const title = event.summary || '';
    const description = (event.description || '').replace(/<[^>]*>/g, ' ');
    if (event.status === 'cancelled' || !matches.test((title + '\n' + description).normalize('NFKC'))) continue;
    const start = event.start;
    const end = event.end;
    if (!start || !end) continue;
    const dayStart = start.dateTime && new Date(start.dateTime);
    const dayEnd = end.dateTime && new Date(end.dateTime);
    for (const [day, entries] of grouped) {
      const midnight = localDate(day);
      if (start.date ? day >= start.date && day < end.date : dayStart < nextDay(midnight) && dayEnd > midnight) {
        entries.push({title:title || tag, time:start.date ? '全天' : dayStart >= midnight ? time.format(dayStart) : '跨日'});
      }
    }
  }
  return grouped;
}

export async function readGoogleWeek(token, days, signal) {
  const query = new URLSearchParams({
    timeMin: localDate(days[0]).toISOString(),
    timeMax: nextDay(localDate(days.at(-1))).toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    singleEvents: 'true',
    orderBy: 'startTime',
    fields: 'nextPageToken,items(summary,description,start,end,status)'
  });
  const entries = [];
  do {
    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?' + query, {
      headers:{Authorization:'Bearer ' + token}, signal
    });
    if (!response.ok) throw Object.assign(new Error('Google Calendar 讀取失敗'), {status:response.status});
    const result = await response.json();
    entries.push(...(result.items || []));
    if (!result.nextPageToken) return entries;
    query.set('pageToken', result.nextPageToken);
  } while (true);
}

export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => resolve(window.google.accounts.oauth2);
    script.onerror = () => { script.remove(); reject(new Error('Google 授權服務載入失敗')); };
    document.head.append(script);
  });
}
