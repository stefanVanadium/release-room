import type { Submission } from '@rr/shared/types';
import type { BountySound } from '../bounties/sounds';

export interface ReportCsvInput {
  title: string;
  startsAt?: string;
  endsAt?: string;
  status?: string;
  totalViews: number;
  cpm: number | null;
  lift: number | null;
  spent?: number;
  budget?: number;
  submissions: Array<Submission & { soundId?: string | null; createdAt?: string; clipper?: { handle?: string } }>;
  clipperHandles?: Record<string, string>;
  soundRows: Array<{ sound: BountySound; clips: number; views: number }>;
  soundTotalViews: number;
}

function escapeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function row(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeCell).join(',');
}

export function buildReportCsv(input: ReportCsvInput): string {
  const soundById = new Map(input.soundRows.map((s) => [s.sound.id, s.sound]));
  const lines: string[] = [];

  lines.push(row(['Section', 'Metric', 'Value']));
  lines.push(row(['Summary', 'Campaign', input.title]));
  if (input.startsAt) lines.push(row(['Summary', 'Starts', input.startsAt.slice(0, 10)]));
  if (input.endsAt) lines.push(row(['Summary', 'Ends', input.endsAt.slice(0, 10)]));
  if (input.status) lines.push(row(['Summary', 'Status', input.status]));
  lines.push(row(['Summary', 'Approved views', Math.round(input.totalViews)]));
  lines.push(row(['Summary', 'Effective CPM (USD)', input.cpm === null ? '' : input.cpm.toFixed(2)]));
  lines.push(row(['Summary', 'Streaming lift (%)', input.lift === null ? '' : (input.lift * 100).toFixed(1)]));
  if (input.spent !== undefined) lines.push(row(['Summary', 'Budget spent (USD)', input.spent.toFixed(2)]));
  if (input.budget !== undefined) lines.push(row(['Summary', 'Budget total (USD)', input.budget.toFixed(2)]));

  lines.push('');
  lines.push(
    row([
      'Clip ID',
      'Clipper',
      'Platform',
      'Status',
      'Sound',
      'Views',
      'Estimated payout (USD)',
      'Payout (USD)',
      'URL',
    ]),
  );

  for (const sub of input.submissions) {
    const handle = sub.clipper?.handle ?? input.clipperHandles?.[sub.clipperId] ?? sub.clipperId;
    const sound = sub.soundId ? soundById.get(sub.soundId) : undefined;
    lines.push(
      row([
        sub.id,
        handle ? `@${handle.replace(/^@/, '')}` : '',
        sub.platform,
        sub.status,
        sound ? `${sound.title} — ${sound.artist}` : sub.soundId ?? '',
        Math.round(sub.views),
        sub.estimatedPayout.toFixed(2),
        sub.payout === null ? '' : sub.payout.toFixed(2),
        sub.url,
      ]),
    );
  }

  lines.push('');
  lines.push(row(['Sound', 'Artist', 'Clips', 'Views', 'Share (%)']));
  for (const item of input.soundRows) {
    const share = input.soundTotalViews > 0 ? (item.views / input.soundTotalViews) * 100 : 0;
    lines.push(
      row([
        item.sound.title,
        item.sound.artist,
        item.clips,
        Math.round(item.views),
        share.toFixed(1),
      ]),
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'campaign-report';
}

export function downloadReportCsv(title: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(title)}-report.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
