import {strToU8, zipSync} from 'fflate';
import type {Document, Message, MessageMedia, Photo} from '@layer';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {getCurrentAccount} from '@lib/accounts/getCurrentAccount';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {
  exportAyuDatabase,
  getDeletedMessagesForPeer,
  type AyuDatabaseExport,
  type AyuDeletedMessageRecord
} from '@lib/exterayondAyu';

export type ExportFormat = 'md' | 'json' | 'html';
export type ExportScope = 'chat' | 'ayu';

export interface ExportOptions {
  scope: ExportScope;
  format: ExportFormat;
  peerId?: PeerId;
  threadId?: number;
  limit?: number; // 0 = unlimited
  dateFrom?: number; // unix seconds inclusive
  dateTo?: number; // unix seconds inclusive
  includeService?: boolean;
  includeAyu?: boolean;
  includeMedia?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: {fetched: number; phase: string}) => void;
}

export interface NormalizedExportMessage {
  id: number;
  date: number;
  senderId?: number;
  senderName: string;
  out?: boolean;
  isService?: boolean;
  isDeleted?: boolean;
  text: string;
  mediaSummary?: string;
  replyToMsgId?: number;
  editHistory?: {editDate: number; text: string}[];
}

export interface ExportPayload {
  title: string;
  scope: ExportScope;
  exportedAt: string;
  peerId?: number;
  messages: NormalizedExportMessage[];
  ayuDatabase?: AyuDatabaseExport;
}

function summarizeMedia(media?: MessageMedia): string | undefined {
  if(!media) return undefined;
  switch(media._) {
    case 'messageMediaPhoto': return '[Photo]';
    case 'messageMediaGeo':
    case 'messageMediaGeoLive': return '[Location]';
    case 'messageMediaContact': return `[Contact: ${media.first_name || ''} ${media.last_name || ''}]`.trim();
    case 'messageMediaPoll': return `[Poll: ${media.poll?.question?.text || ''}]`;
    case 'messageMediaWebPage': return media.webpage && 'url' in media.webpage ? `[Link: ${media.webpage.url}]` : '[WebPage]';
    case 'messageMediaDocument': {
      const doc = media.document;
      if(!doc || doc._ === 'documentEmpty') return '[File]';
      const mime = doc.mime_type || '';
      const attrs = doc.attributes || [];
      if(attrs.some((a) => a._ === 'documentAttributeSticker')) return '[Sticker]';
      if(attrs.some((a) => a._ === 'documentAttributeAudio' && a.pFlags?.voice)) return '[Voice message]';
      if(attrs.some((a) => a._ === 'documentAttributeVideo' && a.pFlags?.round_message)) return '[Video message]';
      if(attrs.some((a) => a._ === 'documentAttributeAudio')) return '[Audio]';
      if(attrs.some((a) => a._ === 'documentAttributeVideo')) return '[Video]';
      const fileNameAttr = attrs.find((a) => a._ === 'documentAttributeFilename') as {file_name?: string} | undefined;
      if(fileNameAttr?.file_name) return `[File: ${fileNameAttr.file_name}]`;
      if(mime.startsWith('image/')) return '[Image]';
      return '[File]';
    }
    default: return `[${media._}]`;
  }
}

function getMessageText(message: Message.message | Message.messageService): string {
  if(message._ === 'messageService') {
    return `[Service: ${message.action?._ || 'action'}]`;
  }
  return message.message || '';
}

function formatTimestamp(unixSeconds: number): string {
  if(!unixSeconds) return '';
  return new Date(unixSeconds * 1000).toISOString().replace('T', ' ').slice(0, 19);
}

function escapeHtml(input: string): string {
  return input
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');
}

function getAccountId(): string {
  return String(rootScope.myId || getCurrentAccount());
}

async function resolveSenderName(
  peerId: PeerId | undefined,
  cache: Map<PeerId, string>
): Promise<string> {
  if(!peerId) return 'Unknown';
  const cached = cache.get(peerId);
  if(cached) return cached;
  try {
    const title = (await getPeerTitle({peerId, plainText: true})) || String(peerId);
    cache.set(peerId, title);
    return title;
  } catch{
    const fallback = String(peerId);
    cache.set(peerId, fallback);
    return fallback;
  }
}

function extractPeerIdFromMsg(msg: Message.message | Message.messageService): PeerId | undefined {
  const from = msg.from_id;
  if(!from) return undefined;
  if(from._ === 'peerUser') return from.user_id.toPeerId(false);
  if(from._ === 'peerChat') return from.chat_id.toPeerId(true);
  if(from._ === 'peerChannel') return from.channel_id.toPeerId(true);
  return undefined;
}

export async function collectExportPayload(options: ExportOptions): Promise<ExportPayload> {
  const managers = bindManagersToSession(rootScope.managers);
  const accountId = getAccountId();
  const exportedAt = new Date().toISOString();

  if(options.scope === 'ayu') {
    options.onProgress?.({fetched: 0, phase: 'Reading AyuMoments database...'});
    const db = await exportAyuDatabase(accountId);
    const messages: NormalizedExportMessage[] = [];
    const editsByKey = new Map<string, AyuDatabaseExport['editedMessages']>();
    for(const edit of db.editedMessages) {
      const key = `${edit.peerId}:${edit.mid}`;
      const list = editsByKey.get(key) || [];
      list.push(edit);
      editsByKey.set(key, list);
    }

    for(const del of db.deletedMessages) {
      const date = del.message?.date || Math.floor(del.deletedAt / 1000);
      if(options.dateFrom && date < options.dateFrom) continue;
      if(options.dateTo && date > options.dateTo) continue;
      messages.push({
        id: del.mid,
        date,
        senderName: `Peer ${del.peerId}`,
        isDeleted: true,
        text: del.message?.message || '',
        mediaSummary: summarizeMedia(del.message?.media),
        editHistory: editsByKey.get(`${del.peerId}:${del.mid}`)?.map((e) => ({
          editDate: e.editDate || Math.floor(e.savedAt / 1000),
          text: e.text || ''
        }))
      });
    }

    for(const [key, edits] of editsByKey) {
      const [peerIdStr, midStr] = key.split(':');
      const peerId = Number(peerIdStr);
      const mid = Number(midStr);
      if(messages.some((m) => m.id === mid && m.senderName === `Peer ${peerId}`)) continue;
      const latest = edits[edits.length - 1];
      const date = latest?.editDate || Math.floor((latest?.savedAt || 0) / 1000);
      if(options.dateFrom && date < options.dateFrom) continue;
      if(options.dateTo && date > options.dateTo) continue;
      messages.push({
        id: mid,
        date,
        senderName: `Peer ${peerId}`,
        text: latest?.text || '',
        editHistory: edits.map((e) => ({
          editDate: e.editDate || Math.floor(e.savedAt / 1000),
          text: e.text || ''
        }))
      });
    }

    messages.sort((a, b) => a.date - b.date);
    options.onProgress?.({fetched: messages.length, phase: 'Formatting export...'});
    return {
      title: 'AyuMoments History',
      scope: 'ayu',
      exportedAt,
      messages,
      ayuDatabase: db
    };
  }

  const peerId = options.peerId;
  if(!peerId) throw new Error('No chat selected for export');

  const title = (await getPeerTitle({peerId, plainText: true})) || String(peerId);
  const senderCache = new Map<PeerId, string>();
  const collected: (Message.message | Message.messageService)[] = [];
  const limit = options.limit && options.limit > 0 ? options.limit : Infinity;
  let offsetId = 0;

  while(collected.length < limit) {
    if(options.signal?.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }
    const batchSize = Math.min(100, limit - collected.length);
    const result = await managers.appMessagesManager.getHistory({
      peerId,
      threadId: options.threadId,
      offsetId,
      limit: batchSize,
      backLimit: 0
    });

    const ids = result.history || [];
    if(!ids.length) break;

    let oldestId = offsetId;
    let reachedBeforeDateFrom = false;

    for(const mid of ids) {
      const msg = await managers.appMessagesManager.getMessageByPeer(peerId, mid) as Message.message | Message.messageService | undefined;
      if(!msg) continue;
      if(!oldestId || mid < oldestId) oldestId = mid;
      if(options.dateFrom && msg.date < options.dateFrom) {
        reachedBeforeDateFrom = true;
        continue;
      }
      if(options.dateTo && msg.date > options.dateTo) continue;
      if(msg._ === 'messageService' && !options.includeService) continue;
      collected.push(msg);
      if(collected.length >= limit) break;
    }

    options.onProgress?.({fetched: collected.length, phase: `Fetched ${collected.length} messages...`});
    if(result.isEnd?.top || reachedBeforeDateFrom || oldestId === offsetId || !oldestId) break;
    offsetId = oldestId;
    await new Promise((r) => setTimeout(r, 40));
  }

  let deletedRecords: AyuDeletedMessageRecord[] = [];
  const editedByMid = new Map<number, AyuDatabaseExport['editedMessages']>();
  if(options.includeAyu) {
    try {
      deletedRecords = await getDeletedMessagesForPeer(accountId, peerId);
      const db = await exportAyuDatabase(accountId);
      for(const edit of db.editedMessages) {
        if(edit.peerId !== peerId) continue;
        const list = editedByMid.get(edit.mid) || [];
        list.push(edit);
        editedByMid.set(edit.mid, list);
      }
    } catch{}
  }

  const messages: NormalizedExportMessage[] = [];
  const existingIds = new Set<number>();

  for(const msg of collected) {
    existingIds.add(msg.id);
    const isOut = !!msg.pFlags?.out;
    const fromPeer = extractPeerIdFromMsg(msg) || (isOut ? rootScope.myId : peerId);
    const senderName = await resolveSenderName(fromPeer, senderCache);
    const edits = editedByMid.get(msg.id);
    const replyTo = (msg as Message.message).reply_to;
    messages.push({
      id: msg.id,
      date: msg.date,
      senderId: fromPeer,
      senderName,
      out: isOut,
      isService: msg._ === 'messageService',
      text: getMessageText(msg),
      mediaSummary: msg._ === 'message' ? summarizeMedia(msg.media) : undefined,
      replyToMsgId: replyTo && 'reply_to_msg_id' in replyTo ? replyTo.reply_to_msg_id : undefined,
      editHistory: edits?.map((e) => ({
        editDate: e.editDate || Math.floor(e.savedAt / 1000),
        text: e.text || ''
      }))
    });
  }

  if(options.includeAyu && deletedRecords.length) {
    for(const del of deletedRecords) {
      if(existingIds.has(del.mid)) continue;
      const date = del.message?.date || Math.floor(del.deletedAt / 1000);
      if(options.dateFrom && date < options.dateFrom) continue;
      if(options.dateTo && date > options.dateTo) continue;
      messages.push({
        id: del.mid,
        date,
        senderName: title,
        isDeleted: true,
        text: del.message?.message || '',
        mediaSummary: summarizeMedia(del.message?.media),
        editHistory: editedByMid.get(del.mid)?.map((e) => ({
          editDate: e.editDate || Math.floor(e.savedAt / 1000),
          text: e.text || ''
        }))
      });
    }
  }

  messages.sort((a, b) => a.date - b.date || a.id - b.id);
  return {
    title,
    scope: 'chat',
    exportedAt,
    peerId,
    messages
  };
}

export function formatExportMarkdown(payload: ExportPayload): string {
  const lines: string[] = [
    `# ${payload.title}`,
    '',
    `- **Exported:** ${payload.exportedAt}`,
    `- **Scope:** ${payload.scope}`,
    `- **Messages:** ${payload.messages.length}`,
    '',
    '---',
    ''
  ];

  for(const msg of payload.messages) {
    const flags: string[] = [];
    if(msg.isDeleted) flags.push('[Deleted]');
    if(msg.isService) flags.push('[Service]');
    const header = `### ${msg.senderName} — ${formatTimestamp(msg.date)}${flags.length ? ' ' + flags.join(' ') : ''} (#${msg.id})`;
    lines.push(header);
    if(msg.replyToMsgId) lines.push(`> Reply to #${msg.replyToMsgId}`);
    if(msg.mediaSummary) lines.push(msg.mediaSummary);
    if(msg.text) lines.push(msg.text);
    if(msg.editHistory?.length) {
      lines.push('');
      lines.push('**Edit History:**');
      for(const edit of msg.editHistory) {
        lines.push(`- *${formatTimestamp(edit.editDate)}:* ${edit.text.replace(/\n/g, ' ')}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function formatExportJson(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function formatExportHtml(payload: ExportPayload): string {
  const itemsHtml = payload.messages.map((msg) => {
    const badges: string[] = [];
    if(msg.isDeleted) badges.push('<span class="badge deleted">Deleted</span>');
    if(msg.isService) badges.push('<span class="badge service">Service</span>');
    const editsHtml = msg.editHistory?.length ?
      `<div class="edits"><strong>Edit History:</strong>${msg.editHistory.map((e) =>
        `<div><span>${escapeHtml(formatTimestamp(e.editDate))}</span> ${escapeHtml(e.text)}</div>`
      ).join('')}</div>` :
      '';
    const replyHtml = msg.replyToMsgId ? `<div class="reply">Reply to #${msg.replyToMsgId}</div>` : '';
    const mediaHtml = msg.mediaSummary ? `<div class="media">${escapeHtml(msg.mediaSummary)}</div>` : '';
    const textHtml = msg.text ? `<div class="text">${escapeHtml(msg.text).replace(/\n/g, '<br>')}</div>` : '';
    const cls = ['msg', msg.out ? 'out' : 'in', msg.isDeleted ? 'is-deleted' : '', msg.isService ? 'is-service' : ''].filter(Boolean).join(' ');
    const searchData = escapeHtml(`${msg.senderName} ${msg.text} ${msg.mediaSummary || ''}`.toLowerCase());
    return `<article class="${cls}" data-search="${searchData}">
  <div class="meta"><strong>${escapeHtml(msg.senderName)}</strong> ${badges.join(' ')} <time>${escapeHtml(formatTimestamp(msg.date))}</time> <span class="id">#${msg.id}</span></div>
  ${replyHtml}${mediaHtml}${textHtml}${editsHtml}
</article>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(payload.title)} — exterayond Export</title>
<style>
:root{--bg:#f4f5f7;--card:#fff;--out:#e6f2ff;--text:#111827;--muted:#6b7280;--border:#e5e7eb;--accent:#3390ec;--danger:#e53935}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--card:#1a1d24;--out:#1d3550;--text:#f3f4f6;--muted:#9ca3af;--border:#2b303b;--accent:#64b5f6;--danger:#ef5350}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text)}
header{position:sticky;top:0;background:var(--card);border-bottom:1px solid var(--border);padding:12px 20px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;z-index:10}
header h1{margin:0;font-size:18px}header .sub{color:var(--muted);font-size:13px}
header input{padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);min-width:240px}
main{max-width:900px;margin:16px auto;padding:0 16px 40px;display:flex;flex-direction:column;gap:8px}
.msg{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px 14px;max-width:85%;align-self:flex-start}
.msg.out{background:var(--out);align-self:flex-end}
.msg.is-service{align-self:center;text-align:center;font-size:13px;color:var(--muted)}
.msg.is-deleted{border-color:var(--danger);opacity:.88}
.meta{display:flex;gap:8px;align-items:center;font-size:12px;color:var(--muted);margin-bottom:4px;flex-wrap:wrap}
.meta strong{color:var(--accent)}.id{opacity:.7}
.badge{padding:1px 6px;border-radius:6px;font-size:11px;font-weight:600;background:var(--bg);color:var(--muted)}
.badge.deleted{background:color-mix(in srgb,var(--danger) 18%,transparent);color:var(--danger)}
.reply{border-left:2px solid var(--accent);padding-left:8px;font-size:12px;color:var(--muted);margin-bottom:4px}
.media{font-size:13px;font-weight:600;color:var(--muted);margin-bottom:2px}
.text{font-size:14px;line-height:1.45;word-break:break-word}
.edits{margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);font-size:12px;color:var(--muted)}
.hidden{display:none!important}
</style>
</head>
<body>
<header>
  <div><h1>${escapeHtml(payload.title)}</h1><div class="sub">${payload.messages.length} messages · Exported ${escapeHtml(payload.exportedAt)}</div></div>
  <input id="q" type="search" placeholder="Filter messages..." autocomplete="off">
</header>
<main id="list">
${itemsHtml}
</main>
<script>
const q=document.getElementById('q');
const items=[...document.querySelectorAll('.msg')];
q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();for(const el of items){el.classList.toggle('hidden',!!v&&!el.dataset.search.includes(v));}});
</script>
</body>
</html>`;
}

export function formatExportPayload(payload: ExportPayload, format: ExportFormat): {content: string; mime: string; ext: string} {
  if(format === 'json') {
    return {content: formatExportJson(payload), mime: 'application/json;charset=utf-8', ext: 'json'};
  }
  if(format === 'html') {
    return {content: formatExportHtml(payload), mime: 'text/html;charset=utf-8', ext: 'html'};
  }
  return {content: formatExportMarkdown(payload), mime: 'text/markdown;charset=utf-8', ext: 'md'};
}

function sanitizeFilename(name: string): string {
  return (name || 'export').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_').slice(0, 64).trim() || 'export';
}

export async function saveExportFile(content: string, baseName: string, mime: string, ext: string): Promise<void> {
  const filename = `${sanitizeFilename(baseName)}-${new Date().toISOString().slice(0, 10)}.${ext}`;
  const picker = (window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<{createWritable: () => Promise<{write: (d: string) => Promise<void>; close: () => Promise<void>}>}>;
  }).showSaveFilePicker;

  if(typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: filename,
        types: [{description: `${ext.toUpperCase()} file`, accept: {[mime.split(';')[0]]: [`.${ext}`]}}]
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return;
    } catch(err) {
      if((err as {name?: string})?.name === 'AbortError') return;
    }
  }

  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const MAX_ZIP_ARCHIVE_BYTES = 100 * 1024 * 1024; // 100 MB safety ceiling for in-memory ZIP fallback

interface DirHandle {
  getFileHandle: (name: string, opts?: {create?: boolean}) => Promise<{
    createWritable: () => Promise<{write: (data: Blob | string | Uint8Array) => Promise<void>; close: () => Promise<void>}>;
  }>;
  getDirectoryHandle: (name: string, opts?: {create?: boolean}) => Promise<DirHandle>;
}

const pickMediaFileName = (msgId: number, media: MessageMedia): {fileName: string; target: Photo.photo | Document.document} | undefined => {
  if(media._ === 'messageMediaPhoto' && media.photo?._ === 'photo') {
    return {fileName: `${msgId}-photo.jpg`, target: media.photo};
  }
  if(media._ === 'messageMediaDocument' && media.document?._ === 'document') {
    const doc = media.document;
    const attr = doc.attributes?.find((a) => a._ === 'documentAttributeFilename') as {file_name?: string} | undefined;
    const extFromMime = doc.mime_type?.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
    const rawName = attr?.file_name || `file.${extFromMime}`;
    return {fileName: `${msgId}-${sanitizeFilename(rawName)}`, target: doc};
  }
  return undefined;
};

export interface TakeoutArchiveResult {
  messages: number;
  mediaSaved: number;
  mediaSkipped: number;
  mode: 'directory' | 'zip';
}

/**
 * Exports chat history together with downloadable media files. Prefers the
 * File System Access API (`showDirectoryPicker`) to stream files directly to
 * disk, and falls back to a bounded `fflate` ZIP download (<= 100 MB).
 */
export async function exportTakeoutArchive(options: ExportOptions): Promise<TakeoutArchiveResult> {
  const managers = bindManagersToSession(rootScope.managers);
  const payload = await collectExportPayload(options);
  const formatted = formatExportPayload(payload, options.format);
  const baseName = `${sanitizeFilename(payload.title)}-${new Date().toISOString().slice(0, 10)}`;
  const exportFileName = `${baseName}.${formatted.ext}`;

  const peerId = options.peerId;
  const mediaEntries: Array<{fileName: string; target: Photo.photo | Document.document}> = [];

  if(peerId && options.includeMedia) {
    options.onProgress?.({fetched: payload.messages.length, phase: 'Scanning media attachments...'});
    for(const item of payload.messages) {
      if(options.signal?.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      if(!item.mediaSummary || item.isDeleted) continue;
      const rawMsg = await managers.appMessagesManager.getMessageByPeer(peerId, item.id) as Message.message | undefined;
      if(!rawMsg || rawMsg._ !== 'message' || !rawMsg.media) continue;
      const info = pickMediaFileName(item.id, rawMsg.media);
      if(info) mediaEntries.push(info);
    }
  }

  const dirPicker = (window as unknown as {showDirectoryPicker?: () => Promise<DirHandle>}).showDirectoryPicker;
  if(typeof dirPicker === 'function') {
    let rootDir: DirHandle | undefined;
    try {
      rootDir = await dirPicker();
    } catch(err) {
      if((err as {name?: string})?.name === 'AbortError') {
        throw err;
      }
    }

    if(rootDir) {
      const exportHandle = await rootDir.getFileHandle(exportFileName, {create: true});
      const exportWritable = await exportHandle.createWritable();
      await exportWritable.write(formatted.content);
      await exportWritable.close();

      let mediaSaved = 0;
      let mediaSkipped = 0;
      if(mediaEntries.length) {
        const mediaDir = await rootDir.getDirectoryHandle('media', {create: true});
        for(let i = 0; i < mediaEntries.length; i++) {
          if(options.signal?.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          const entry = mediaEntries[i];
          options.onProgress?.({
            fetched: payload.messages.length,
            phase: `Saving media ${i + 1}/${mediaEntries.length}...`
          });
          try {
            const blob = await managers.apiFileManager.downloadMedia({media: entry.target});
            const fileHandle = await mediaDir.getFileHandle(entry.fileName, {create: true});
            const writable = await fileHandle.createWritable();
            await writable.write(blob);
            await writable.close();
            mediaSaved++;
          } catch{
            mediaSkipped++;
          }
        }
      }

      return {messages: payload.messages.length, mediaSaved, mediaSkipped, mode: 'directory'};
    }
  }

  // Fallback: bounded in-memory ZIP via fflate
  const files: Record<string, Uint8Array> = {
    [exportFileName]: strToU8(formatted.content)
  };
  let totalBytes = files[exportFileName].byteLength;
  let mediaSaved = 0;
  let mediaSkipped = 0;

  for(let i = 0; i < mediaEntries.length; i++) {
    if(options.signal?.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }
    const entry = mediaEntries[i];
    options.onProgress?.({
      fetched: payload.messages.length,
      phase: `Archiving media ${i + 1}/${mediaEntries.length}...`
    });
    try {
      const blob = await managers.apiFileManager.downloadMedia({media: entry.target});
      if(totalBytes + blob.size > MAX_ZIP_ARCHIVE_BYTES) {
        mediaSkipped++;
        continue;
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      files[`media/${entry.fileName}`] = bytes;
      totalBytes += bytes.byteLength;
      mediaSaved++;
    } catch{
      mediaSkipped++;
    }
  }

  options.onProgress?.({fetched: payload.messages.length, phase: 'Building ZIP archive...'});
  const zipped = zipSync(files, {level: 0});
  const zipBlob = new Blob([zipped as unknown as BlobPart], {type: 'application/zip'});
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName}-takeout.zip`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return {messages: payload.messages.length, mediaSaved, mediaSkipped, mode: 'zip'};
}
