import formatBytesPure from '@helpers/formatBytesPure';
import type {Document, DocumentAttribute, Message, Photo} from '@layer';

export interface MessageDetailRow {
  key: string;
  label: string;
  value: string;
}

const formatUtcTimestamp = (unixSeconds: number): string => {
  const iso = new Date(unixSeconds * 1000).toISOString();
  return `${iso.slice(0, 19).replace('T', ' ')} UTC (${unixSeconds})`;
};

const extractDocumentFileName = (doc: Partial<Document.document>): string | undefined => {
  if('file_name' in doc && typeof (doc as {file_name?: unknown}).file_name === 'string') {
    const direct = (doc as {file_name: string}).file_name;
    if(direct) return direct;
  }
  const attrs = doc.attributes as DocumentAttribute[] | undefined;
  const filenameAttr = attrs?.find((attr): attr is DocumentAttribute.documentAttributeFilename =>
    attr?._ === 'documentAttributeFilename'
  );
  return filenameAttr?.file_name;
};

/**
 * Gate for the `W-4` ("Details") message context menu item: visible whenever
 * `NekoConfig.showMessageDetails` is enabled and a message object is attached.
 */
export function verifyMessageDetailsContext(showMessageDetails: boolean, message: unknown): boolean {
  return Boolean(showMessageDetails && message && typeof message === 'object');
}

/**
 * Extracts key/value metadata rows for the `W-4` Message Details popup
 * (`MessageDetailsActivity` web equivalent).
 */
export function buildMessageDetailsRows(
  message: Message.message | Message.messageService,
  peerId?: PeerId
): MessageDetailRow[] {
  const rows: MessageDetailRow[] = [];
  const push = (key: string, label: string, value: string | number | bigint | undefined | null) => {
    if(value === undefined || value === null || value === '') return;
    rows.push({key, label, value: String(value)});
  };

  const msgId = (message as {mid?: number}).mid ?? message.id;
  push('id', 'Message ID', msgId);
  push('peer_id', 'Peer ID', peerId ?? (message as {peerId?: PeerId}).peerId);

  const fromId = (message as {fromId?: PeerId}).fromId;
  if(message.from_id || fromId !== undefined) {
    push('from_id', 'Sender ID', fromId);
  }

  if(message._ === 'message') {
    push('post_author', 'Post Author', message.post_author);
    push('grouped_id', 'Grouped ID', message.grouped_id);
  }

  if(typeof message.date === 'number') {
    push('date', 'Date', formatUtcTimestamp(message.date));
  }

  if(message._ === 'message') {
    if(typeof message.edit_date === 'number') {
      push('edit_date', 'Edited', formatUtcTimestamp(message.edit_date));
    }
    if(message.pFlags?.is_scheduled) {
      push('scheduled', 'Scheduled', 'Yes');
    }
    if(typeof message.views === 'number') {
      push('views', 'Views', message.views);
    }
    if(typeof message.forwards === 'number') {
      push('forwards', 'Forwards', message.forwards);
    }

    if(message.fwd_from) {
      const fwd = message.fwd_from;
      const parts: string[] = [];
      if(fwd.from_name) parts.push(fwd.from_name);
      if(fwd.from_id) {
        const peerVal = 'user_id' in fwd.from_id ? fwd.from_id.user_id :
          'channel_id' in fwd.from_id ? `-100${fwd.from_id.channel_id}` :
          'chat_id' in fwd.from_id ? `-${fwd.from_id.chat_id}` : undefined;
        if(peerVal !== undefined) parts.push(`peer:${peerVal}`);
      }
      if(typeof fwd.channel_post === 'number') parts.push(`post:${fwd.channel_post}`);
      if(typeof fwd.date === 'number') parts.push(formatUtcTimestamp(fwd.date));
      push('fwd_from', 'Forwarded From', parts.join(' · ') || 'Yes');
    }

    if(Array.isArray(message.restriction_reason) && message.restriction_reason.length > 0) {
      push(
        'restriction_reason',
        'Restriction Reason',
        message.restriction_reason.map((r) => `${r.platform}:${r.reason}${r.text ? ` (${r.text})` : ''}`).join('; ')
      );
    }

    if(message.media) {
      push('media_type', 'Media Type', message.media._);
      if(message.media._ === 'messageMediaDocument' && message.media.document?._ === 'document') {
        const doc = message.media.document;
        push('document_id', 'Document ID', doc.id);
        push('dc_id', 'DC ID', doc.dc_id);
        push('file_name', 'File Name', extractDocumentFileName(doc));
        push('mime_type', 'MIME Type', doc.mime_type);
        if(typeof doc.size === 'number') {
          push('file_size', 'File Size', `${formatBytesPure(doc.size)} (${doc.size} B)`);
        }
      } else if(message.media._ === 'messageMediaPhoto' && message.media.photo?._ === 'photo') {
        const photo = message.media.photo as Partial<Photo.photo>;
        push('photo_id', 'Photo ID', photo.id);
        push('dc_id', 'DC ID', photo.dc_id);
      }
    }
  } else if(message._ === 'messageService' && message.action) {
    push('action', 'Service Action', message.action._);
  }

  return rows;
}

/**
 * Serializes a message object to formatted JSON, handling `BigInt` values and
 * circular object references safely.
 */
export function serializeMessageDetailsJson(message: unknown): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(message, (_key, value: unknown) => {
    if(typeof value === 'bigint') {
      return value.toString();
    }
    if(typeof value === 'function') {
      return undefined;
    }
    if(value && typeof value === 'object') {
      if(seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);
    }
    return value;
  }, 2) ?? 'null';
}
