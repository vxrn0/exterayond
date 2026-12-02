import App from '@config/app';
import I18n from '@lib/langPack';
import filterUnique from '@helpers/array/filterUnique';

/**
 * The web port of Android's `UpdaterSheet` contract (app/exteraless/updater):
 * check the deployed `version` file against the running build, then fetch the
 * changelog of the deployed version the same way the in-app "what's new"
 * message does (`apiUpdatesManager`). Android downloads and installs; the web
 * client updates by reloading the page, so "available" carries the reload.
 */
export type UpdatesCheck = {
  state: 'checking' | 'latest' | 'available' | 'failed';
  /** The running build, "2.2 (680)". */
  currentVersion: string;
  /** The deployed build when `state` is 'available'. */
  newVersion?: string;
  /** The deployed version's changelog, rendered client-side. */
  changelog?: string;
};

const fetchText = (url: string): Promise<string | undefined> => {
  return fetch(url, {cache: 'no-cache'})
  .then((res) => (res.status === 200 && res.ok && res.text()) || Promise.reject())
  .then((text) => text.trim())
  // * a server that answers a miss with its SPA's index.html must not feed
  // * the page's own markup into a changelog
  .then((text) => (text.startsWith('<') ? undefined : text))
  .catch((): string | undefined => undefined);
};

const parseVersion = (version: string | undefined): {parts: number[], build: number} | null => {
  if(!version) return null;
  const match = version.trim().match(/^(\d+(?:\.\d+)*)(?:\s*\((\d+)\))?$/);
  if(!match) return null;
  return {
    parts: match[1].split('.').map(Number),
    build: match[2] ? parseInt(match[2], 10) : 0
  };
};

/**
 * Compares two version strings like `"2.2 (681)"` against `"2.2 (680)"`.
 * Returns `> 0` when `remote` is strictly newer, `0` when equal, `< 0` when older.
 */
export const compareVersions = (remote: string | undefined, current: string | undefined): number => {
  const a = parseVersion(remote);
  const b = parseVersion(current);
  if(!a || !b) {
    return (remote ?? '').trim() === (current ?? '').trim() ? 0 : 1;
  }

  const len = Math.max(a.parts.length, b.parts.length);
  for(let i = 0; i < len; ++i) {
    const av = a.parts[i] ?? 0;
    const bv = b.parts[i] ?? 0;
    if(av !== bv) return av > bv ? 1 : -1;
  }

  if(a.build !== b.build) return a.build > b.build ? 1 : -1;
  return 0;
};

export const checkForUpdates = async(): Promise<UpdatesCheck> => {
  const currentVersion = App.versionFull || '';
  const check: UpdatesCheck = {state: 'checking', currentVersion};

  const newVersion = await fetchText('version');
  if(!newVersion) {
    check.state = 'failed';
    return check;
  }

  if(compareVersions(newVersion, currentVersion) <= 0) {
    check.state = 'latest';
    return check;
  }

  check.state = 'available';
  check.newVersion = newVersion;

  // The same changelog resolution as apiUpdatesManager's what's-new message:
  // the account's language first, English as the fallback.
  const languages = filterUnique([I18n.langCodeNormalized() || 'en', 'en']);
  for(const language of languages) {
    const changelog = await fetchText(`changelogs/${language}_${newVersion.split(' ')[0]}.md`);
    if(changelog !== undefined) {
      check.changelog = changelog;
      break;
    }
  }

  return check;
};
