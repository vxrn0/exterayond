import AccountController from '@lib/accounts/accountController';
import bindManagersToAccount from '@lib/accounts/bindManagersToAccount';
import {getCurrentAccount} from '@lib/accounts/getCurrentAccount';
import type {AccountSessionData, ActiveAccountNumber} from '@lib/accounts/types';
import rootScope from '@lib/rootScope';
import type {AppManagers, TabManagers} from '@lib/managers';
import type {Chat, Message, MessageEntity, User} from '@layer';

export type CrossAccountOption = {
  accountNumber: ActiveAccountNumber;
  userId: UserId;
  label: string;
  phone?: string;
};

export type CrossAccountDialog = {
  peerId: PeerId;
  title: string;
  isSaved?: boolean;
};

export type CrossAccountPayload = {
  text: string;
  entities?: MessageEntity[];
  permalink?: string;
  hasMedia: boolean;
  /** True when the message only contains media that cannot be sent cross-account. */
  mediaOnlyNoLink: boolean;
};

export type CrossAccountForwardResult = {
  ok: boolean;
  mediaSkipped: boolean;
  reason?: 'empty' | 'error';
};

function formatAccountLabel(accountNumber: ActiveAccountNumber, data: AccountSessionData): string {
  const name = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
  if(name) return name;
  return `Account ${accountNumber}`;
}

function peerTitleFromObject(peer: User | Chat | undefined, fallbackId: PeerId): string {
  if(!peer) return `Peer ${fallbackId}`;
  if(peer._ === 'user') {
    const name = [peer.first_name, peer.last_name].filter(Boolean).join(' ').trim();
    return name || (peer.username ? `@${peer.username}` : `User ${peer.id}`);
  }
  if('title' in peer && typeof peer.title === 'string' && peer.title.trim()) {
    return peer.title;
  }
  return `Chat ${fallbackId}`;
}

/** Returns true when more than one account is signed in on this origin. */
export async function hasMultipleSignedInAccounts(): Promise<boolean> {
  try {
    return (await AccountController.getTotalAccounts()) > 1;
  } catch{
    return false;
  }
}

/** Returns signed-in accounts other than the currently active tab account. */
export async function getOtherSignedInAccounts(): Promise<CrossAccountOption[]> {
  const current = getCurrentAccount();
  try {
    const accounts = await AccountController.getAccounts();
    return accounts
      .filter(([accountNumber]) => accountNumber !== current)
      .map(([accountNumber, data]) => ({
        accountNumber,
        userId: data.userId,
        label: formatAccountLabel(accountNumber, data),
        phone: data.phone
      }));
  } catch{
    return [];
  }
}

/** Loads recent dialogs (plus Saved Messages pinned first) for a target account slot. */
export async function loadDialogsForAccount(
  accountNumber: ActiveAccountNumber,
  userId: UserId,
  query = '',
  limit = 30
): Promise<CrossAccountDialog[]> {
  const targetManagers = bindManagersToAccount(rootScope.managers, accountNumber);
  const savedPeerId = userId.toPeerId(false);
  const normalizedQuery = query.trim().toLowerCase();
  const results: CrossAccountDialog[] = [];

  if(!normalizedQuery || 'saved messages'.includes(normalizedQuery)) {
    results.push({peerId: savedPeerId, title: 'Saved Messages', isSaved: true});
  }

  try {
    const res = await targetManagers.dialogsStorage.getDialogs({
      query: query.trim() || undefined,
      limit
    });
    const peers = await Promise.all(
      res.dialogs.map(async(dialog) => {
        if(dialog.peerId === savedPeerId) return undefined;
        try {
          const peer = await targetManagers.appPeersManager.getPeer(dialog.peerId);
          return {
            peerId: dialog.peerId,
            title: peerTitleFromObject(peer as User | Chat | undefined, dialog.peerId)
          } as CrossAccountDialog;
        } catch{
          return {
            peerId: dialog.peerId,
            title: `Peer ${dialog.peerId}`
          } as CrossAccountDialog;
        }
      })
    );
    for(const item of peers) {
      if(item) results.push(item);
    }
  } catch{
    // If dialogs cannot be fetched yet on an inactive account, keep Saved Messages available.
  }

  return results;
}

/** Builds a cross-account forwarding payload from a message (text/caption and/or public permalink). */
export async function buildCrossAccountPayload(
  message: Message.message | undefined,
  peerId: PeerId,
  managers: TabManagers | AppManagers
): Promise<CrossAccountPayload> {
  if(!message) {
    return {text: '', hasMedia: false, mediaOnlyNoLink: true};
  }
  const hasMedia = !!message.media && message.media._ !== 'messageMediaWebPage';
  const text = (message.message || '').trim();
  let permalink: string | undefined;
  if(peerId.isAnyChat()) {
    try {
      const username = await managers.appPeersManager.getPeerUsername(peerId);
      if(username) {
        permalink = `https://t.me/${username}/${message.id}`;
      }
    } catch{
      permalink = undefined;
    }
  }
  return {
    text,
    entities: text && message.entities?.length ? message.entities : undefined,
    permalink,
    hasMedia,
    mediaOnlyNoLink: hasMedia && !text && !permalink
  };
}

/** Sends the prepared payload to a peer on another signed-in account. */
export async function forwardMessageToAccount(
  targetAccountNumber: ActiveAccountNumber,
  targetPeerId: PeerId,
  payload: CrossAccountPayload
): Promise<CrossAccountForwardResult> {
  if(payload.mediaOnlyNoLink || (!payload.text && !payload.permalink)) {
    return {ok: false, mediaSkipped: payload.hasMedia, reason: 'empty'};
  }

  const targetManagers = bindManagersToAccount(rootScope.managers, targetAccountNumber);
  let outText = payload.text;
  let outEntities = payload.entities;

  if(payload.permalink) {
    if(outText) {
      outText = `${outText}\n\n${payload.permalink}`;
    } else {
      outText = payload.permalink;
      outEntities = undefined;
    }
  }

  try {
    await targetManagers.appMessagesManager.sendText({
      peerId: targetPeerId,
      text: outText,
      entities: outEntities,
      noMarkdown: true
    });
    return {ok: true, mediaSkipped: payload.hasMedia && !payload.permalink};
  } catch{
    return {ok: false, mediaSkipped: false, reason: 'error'};
  }
}
