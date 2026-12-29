import makeError from '@helpers/makeError';

/**
 * Security guard for sensitive MTProto / manager requests triggered by plugins
 * or without recent user activation. Requires an explicit `confirmationPopup`
 * before forwarding the request to the worker.
 */

export const SENSITIVE_TL_METHODS: Readonly<Record<string, string>> = {
  'payments.sendStarsForm': 'Send Stars payment',
  'payments.sendPaymentForm': 'Send payment',
  'payments.transferStarGift': 'Transfer Star Gift',
  'payments.convertStarGift': 'Convert Star Gift to Stars',
  'payments.upgradeStarGift': 'Upgrade Star Gift',
  'payments.resellStarGift': 'List Star Gift for resale',
  'payments.sendStarGiftOffer': 'Send Star Gift offer',
  'payments.refundStarsCharge': 'Refund Stars charge',
  'payments.buyStarGift': 'Buy Star Gift',
  'wallet.exportSecretPhrase': 'Export wallet recovery phrase',
  'wallet.sendTransfer': 'Send wallet transfer',
  'wallet.createTransfer': 'Create wallet transfer',
  'account.deleteAccount': 'Delete Telegram account',
  'account.resetAuthorization': 'Terminate active session',
  'auth.resetAuthorizations': 'Terminate all other sessions',
  'account.resetWebAuthorization': 'Terminate web session',
  'account.resetWebAuthorizations': 'Terminate all web sessions',
  'account.updateUsername': 'Change account username',
  'account.updatePasswordSettings': 'Change account password settings',
  'channels.editCreator': 'Transfer channel or group ownership',
  'channels.deleteChannel': 'Delete channel or supergroup',
  'channels.updateUsername': 'Change channel or group username',
  'messages.deleteChat': 'Delete group chat'
};

export const SENSITIVE_MANAGER_METHODS: Readonly<Record<string, string>> = {
  'appPaymentsManager.sendStarsForm': 'Send Stars payment',
  'appPaymentsManager.sendPaymentForm': 'Send payment',
  'appGiftsManager.transferStarGift': 'Transfer Star Gift',
  'appGiftsManager.convertStarGift': 'Convert Star Gift to Stars',
  'appGiftsManager.upgradeStarGift': 'Upgrade Star Gift',
  'appGiftsManager.resellStarGift': 'List Star Gift for resale',
  'appWalletManager.exportSecretPhrase': 'Export wallet recovery phrase',
  'appWalletManager.sendTransfer': 'Send wallet transfer',
  'appAccountManager.deleteAccount': 'Delete Telegram account',
  'appAccountManager.resetAuthorization': 'Terminate active session',
  'appAccountManager.resetAuthorizations': 'Terminate all other sessions',
  'appUsersManager.updateUsername': 'Change account username',
  'appChatsManager.deleteChannel': 'Delete channel or supergroup',
  'appChatsManager.editCreator': 'Transfer channel or group ownership',
  'appChatsManager.updateUsername': 'Change channel or group username',
  'appChatsManager.deleteChat': 'Delete group chat'
};

const API_INVOKE_METHODS = new Set([
  'invokeApi',
  'invokeApiSingle',
  'invokeApiHash',
  'invokeApiSingleProcess'
]);

let pluginExecutionDepth = 0;

export function enterPluginExecution(): void {
  pluginExecutionDepth++;
}

export function exitPluginExecution(): void {
  if(pluginExecutionDepth > 0) {
    pluginExecutionDepth--;
  }
}

export function isPluginExecutionActive(): boolean {
  return pluginExecutionDepth > 0;
}

export function runInPluginExecution<T>(fn: () => T): T {
  enterPluginExecution();
  try {
    return fn();
  } finally {
    exitPluginExecution();
  }
}

export type SensitiveRequestMatch = {
  id: string,
  label: string,
  alwaysConfirm: boolean
};

export function matchSensitiveRequest(
  managerName: string,
  method: string,
  args: unknown[]
): SensitiveRequestMatch | null {
  if(managerName === 'apiManager' && API_INVOKE_METHODS.has(method)) {
    const tlMethod = args[0];
    if(typeof tlMethod === 'string' && Object.prototype.hasOwnProperty.call(SENSITIVE_TL_METHODS, tlMethod)) {
      return {
        id: tlMethod,
        label: SENSITIVE_TL_METHODS[tlMethod],
        alwaysConfirm: true
      };
    }
  }

  const key = `${managerName}.${method}`;
  if(Object.prototype.hasOwnProperty.call(SENSITIVE_MANAGER_METHODS, key)) {
    return {
      id: key,
      label: SENSITIVE_MANAGER_METHODS[key],
      alwaysConfirm: false
    };
  }

  return null;
}

const hasActiveUserGesture = (): boolean => {
  if(typeof navigator === 'undefined') return true;
  const activation = (navigator as Navigator & {userActivation?: {isActive?: boolean}}).userActivation;
  if(!activation || typeof activation.isActive !== 'boolean') return true;
  return activation.isActive;
};

/**
 * Prompts the user with a danger confirmationPopup before allowing a sensitive
 * request to proceed when it is invoked directly via `apiManager.invokeApi*`,
 * during plugin execution, or without active user gesture.
 */
export async function confirmSensitiveRequestIfNeeded(
  managerName: string,
  method: string,
  args: unknown[]
): Promise<void> {
  const match = matchSensitiveRequest(managerName, method, args);
  if(!match) return;

  const needsConfirm = match.alwaysConfirm || isPluginExecutionActive() || !hasActiveUserGesture();
  if(!needsConfirm) return;

  const {default: confirmationPopup} = await import('@components/confirmationPopup');
  try {
    await confirmationPopup({
      titleLangKey: 'Exterayond.Security.SensitiveRequest.Title',
      descriptionLangKey: 'Exterayond.Security.SensitiveRequest.Desc',
      descriptionLangArgs: [match.label, match.id],
      button: {
        langKey: 'Confirm',
        isDanger: true
      }
    });
  } catch(e) {
    throw makeError('SENSITIVE_REQUEST_CANCELLED' as ErrorType);
  }
}
