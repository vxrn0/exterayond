import AccountController from '@lib/accounts/accountController';
import {getCurrentAccount} from '@lib/accounts/getCurrentAccount';
import type {AccountSessionData, ActiveAccountNumber} from '@lib/accounts/types';
import {exterayondSettings} from '@stores/exterayondSettings';
import type {AppManagers, TabManagers} from '@lib/managers';

export type SignedInAccountEntry = {
  accountNumber: ActiveAccountNumber;
  userId: UserId;
  label: string;
};

const bypassedPeerIds = new Set<PeerId>();

function formatAccountLabel(accountNumber: ActiveAccountNumber, data: AccountSessionData): string {
  const name = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
  if(name) return name;
  return `Account ${accountNumber}`;
}

export async function getSignedInAccountEntries(): Promise<SignedInAccountEntry[]> {
  try {
    const accounts = await AccountController.getAccounts();
    return accounts.map(([accountNumber, data]) => ({
      accountNumber,
      userId: data.userId,
      label: formatAccountLabel(accountNumber, data)
    }));
  } catch{
    return [];
  }
}

async function openBotOnAccount(
  targetAccount: ActiveAccountNumber,
  username: string | undefined,
  startParam?: string
) {
  const [{default: switchAccount}, {default: appImManager}, {toastNew}] = await Promise.all([
    import('@lib/accounts/switchAccount'),
    import('@lib/appImManager'),
    import('@components/toast')
  ]);
  await switchAccount(targetAccount);
  toastNew({langPackKey: 'Exterayond.BotRouter.Switched'});
  if(username) {
    void appImManager.openUsername({
      userName: username,
      startParam
    });
  }
}

/**
 * Intercepts opening a bot chat when Bot Privacy Routing is enabled and more
 * than one account is signed in. Returns `true` to continue opening on the
 * current account, or `false` when the router switched accounts or prompted
 * the user.
 */
export async function maybeRouteBotToPreferredAccount(
  peerId: PeerId,
  managers: TabManagers | AppManagers,
  onContinue: () => void,
  startParam?: string
): Promise<boolean> {
  if(!exterayondSettings.OEGeneralBotPrivacyEnabled || !peerId.isUser()) {
    return true;
  }
  if(bypassedPeerIds.has(peerId)) {
    bypassedPeerIds.delete(peerId);
    return true;
  }

  let isBot = false;
  try {
    isBot = await managers.appPeersManager.isBot(peerId);
  } catch{
    return true;
  }
  if(!isBot) {
    return true;
  }

  const accounts = await getSignedInAccountEntries();
  if(accounts.length <= 1) {
    return true;
  }

  const currentAccount = getCurrentAccount();
  const preferredUserIdRaw = exterayondSettings.OEGeneralBotPrivacyUserId.trim();
  const preferred = preferredUserIdRaw
    ? accounts.find((acc) => String(acc.userId) === preferredUserIdRaw)
    : undefined;

  let username: string | undefined;
  try {
    username = await managers.appPeersManager.getPeerUsername(peerId) || undefined;
  } catch{
    username = undefined;
  }

  if(!exterayondSettings.OEGeneralBotPrivacyAlwaysAsk) {
    if(!preferred || preferred.accountNumber === currentAccount) {
      return true;
    }
    void openBotOnAccount(preferred.accountNumber, username, startParam);
    return false;
  }

  const {default: showPeerPopup} = await import('@components/popups/peer');
  showPeerPopup('popup-bot-account-router', {
    titleLangKey: 'Exterayond.BotRouter.PromptTitle',
    descriptionLangKey: 'Exterayond.BotRouter.PromptSubtitle',
    footer: true,
    buttons: accounts.map((entry) => ({
      text: document.createTextNode(entry.label),
      isSecondary: entry.accountNumber !== currentAccount,
      callback: () => {
        if(entry.accountNumber === currentAccount) {
          bypassedPeerIds.add(peerId);
          onContinue();
          return;
        }
        void openBotOnAccount(entry.accountNumber, username, startParam);
      }
    }))
  });

  return false;
}
