import type {DocumentAttribute, MessageEntity} from '@layer';
import type {MyDocument} from '@appManagers/appDocsManager';
import type {AppManagers} from '@lib/managers';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';

/**
 * Fallback helper for non-Premium users (`CHAT-07`): finds locked custom emoji
 * entities in an outgoing message so they can be sent as sticker/document media.
 */
export function extractCustomEmojiDocIds(entities: readonly MessageEntity[] | undefined): DocId[] {
  if(!entities?.length) return [];
  const seen = new Set<DocId>();
  const out: DocId[] = [];
  for(const entity of entities) {
    if(entity._ !== 'messageEntityCustomEmoji') continue;
    const id = entity.document_id;
    if(!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function isLockedCustomEmojiDocument(doc: MyDocument | undefined): doc is MyDocument {
  if(!doc || doc._ !== 'document') return false;
  const attr = doc.attributes?.find(
    (a): a is DocumentAttribute.documentAttributeCustomEmoji => a._ === 'documentAttributeCustomEmoji'
  );
  if(!attr) return false;
  return !attr.pFlags?.free;
}

export async function resolveLockedCustomEmojiDocs(
  entities: readonly MessageEntity[] | undefined,
  managers: AppManagers,
  isPremium: boolean,
  isSavedMessages: boolean
): Promise<MyDocument[]> {
  if(isPremium || isSavedMessages) return [];
  const docIds = extractCustomEmojiDocIds(entities);
  if(!docIds.length) return [];
  const bound = bindManagersToSession(managers);
  const docs = await bound.appEmojiManager.getCustomEmojiDocuments(docIds);
  return (docs ?? []).filter(isLockedCustomEmojiDocument);
}
