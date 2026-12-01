import {formatFullSentTimeRaw} from '@helpers/date';
import numberThousandSplitter from '@helpers/number/numberThousandSplitter';
import {User} from '@layer';
import {LangPackKey, i18n} from '@lib/langPack';
import {REPLIES_PEER_ID, SERVICE_PEER_ID} from '@appManagers/constants';
import {exterayondSettings} from '@stores/exterayondSettings';

export default function getUserStatusString(user: User.user): HTMLElement {
  if(!user) {
    return document.createElement('span');
  }

  let key: LangPackKey;
  let args: any[];

  switch(user.id) {
    case REPLIES_PEER_ID.toUserId():
      key = 'Peer.RepliesNotifications';
      break;
    case SERVICE_PEER_ID.toUserId():
      key = 'Peer.ServiceNotifications';
      break;
    default: {
      if(user.pFlags.bot) {
        if(user.bot_active_users === undefined) {
          key = 'Bot';
          break;
        }

        key = 'BotUsers';
        args = [numberThousandSplitter(user.bot_active_users)];
        break;
      }

      if(user.pFlags.support) {
        key = 'SupportStatus';
        break;
      }

      const localLastSeen = exterayondSettings.SaveLocalLastSeen ?
        (user as User.user & {exterayondLastSeen?: number}).exterayondLastSeen :
        undefined;
      const effectiveStatus = (
        localLastSeen &&
        user.status?._ !== 'userStatusOnline' &&
        user.status?._ !== 'userStatusOffline'
      ) ? {_: 'userStatusOffline' as const, was_online: localLastSeen} : user.status;

      switch(effectiveStatus?._) {
        case 'userStatusRecently': {
          key = 'Lately';
          break;
        }

        case 'userStatusLastWeek': {
          key = 'WithinAWeek';
          break;
        }

        case 'userStatusLastMonth': {
          key = 'WithinAMonth';
          break;
        }

        case 'userStatusOffline': {
          const date = effectiveStatus.was_online;
          const today = new Date();
          const now = today.getTime() / 1000 | 0;

          const diff = now - date;
          if(diff < 60) {
            key = 'Peer.Status.justNow';
          } else if(diff < 3600) {
            key = 'Peer.Status.minAgo';
            const c = diff / 60 | 0;
            args = [c];
          } else if(diff < 86400 && (exterayondSettings.OERelativeLastSeen || today.getDate() === new Date(date * 1000).getDate())) {
            // * exteraless relativeLastSeen: «N hours ago» up to a day back
            // * (Android's formatDateOnline(relative) branch), not only within
            // * the same calendar day
            key = 'LastSeen.HoursAgo';
            const c = diff / 3600 | 0;
            args = [c];
          } else {
            key = 'Peer.Status.LastSeenAt';
            const {dateEl, timeEl} = formatFullSentTimeRaw(date);
            args = [dateEl, timeEl];
          }

          break;
        }

        case 'userStatusOnline': {
          key = 'Online';
          break;
        }

        default: {
          key = 'ALongTimeAgo';
          break;
        }
      }

      break;
    }
  }

  return i18n(key, args);
}
