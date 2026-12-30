import type {Message} from '@layer';
import type {ReadingManagers} from '@lib/managers';
import type {ExportableMessage} from '@lib/exterayondMessageExport';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {toastNew} from '@components/toast';

const formatMessageTime = (unixSec: number): string | undefined => {
  if(!unixSec) return undefined;
  return new Date(unixSec * 1000).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
};

const getMessageText = (message: Message.message): string => {
  if(message.message) return message.message;
  const media = message.media;
  if(!media) return '';
  switch(media._) {
    case 'messageMediaPhoto':
      return '[photo]';
    case 'messageMediaDocument':
      return '[media]';
    case 'messageMediaGeo':
    case 'messageMediaGeoLive':
    case 'messageMediaVenue':
      return '[location]';
    case 'messageMediaContact':
      return media.first_name || '[contact]';
    case 'messageMediaPoll':
      return media.poll.question?.text || '[poll]';
    case 'messageMediaWebPage':
      return '[webpage]';
    default:
      return '[media]';
  }
};

export default async function openMessageExportPopup(
  managers: ReadingManagers,
  chatPeerId: PeerId,
  rawMessages: readonly (Message.message | Message.messageService)[]
): Promise<void> {
  const realMessages = rawMessages
  .filter((msg): msg is Message.message => !!msg && msg._ === 'message')
  .slice()
  .sort((a, b) => a.mid - b.mid)
  .slice(0, 100);

  if(!realMessages.length) {
    toastNew({langPackKey: 'Exterayond.MessageExport.Empty'});
    return;
  }

  const authorCache = new Map<string, string>();
  const resolveAuthor = async(peerId: PeerId | undefined): Promise<string> => {
    if(!peerId) return '';
    const key = String(peerId);
    const cached = authorCache.get(key);
    if(cached !== undefined) return cached;
    try {
      const title = await getPeerTitle({peerId, plainText: true, managers});
      authorCache.set(key, title);
      return title;
    } catch{
      authorCache.set(key, '');
      return '';
    }
  };

  const sourceTitle = await resolveAuthor(chatPeerId);
  const exportable: ExportableMessage[] = [];

  for(const msg of realMessages) {
    const authorPeer = msg.fromId || msg.peerId;
    const author = msg.fwd_from?.from_name || await resolveAuthor(authorPeer);

    let replySnippet: string | undefined;
    if(msg.reply_to?._ === 'messageReplyHeader') {
      const quoteText = msg.reply_to.quote_text;
      if(quoteText) {
        replySnippet = quoteText;
      } else if(msg.reply_to.reply_to_msg_id) {
        try {
          const replied = await managers.appMessagesManager.getMessageByPeer(msg.peerId, msg.reply_to.reply_to_msg_id);
          if(replied?._ === 'message' && replied.message) {
            replySnippet = replied.message.slice(0, 120);
          }
        } catch{}
      }
    }

    exportable.push({
      author,
      text: getMessageText(msg),
      time: formatMessageTime(msg.date),
      outgoing: !!msg.pFlags?.out,
      replySnippet
    });
  }

  const {default: showExterayondMessageExportPopup} = await import('@components/popups/exterayondMessageExport');
  showExterayondMessageExportPopup({
    sourceTitle,
    messages: exportable
  });
}
