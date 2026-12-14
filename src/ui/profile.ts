import type { AuthUser } from '../auth/auth';
import type { SyncStatus } from '../store/autosave';
import type { AskInfo } from '../sync/reconcile';
import { progressScore } from '../store/merge';
import { CHROME, fill } from './chrome';
import { esc } from './dom';

export interface ProfileView {
  cloudAvailable: boolean;
  user: AuthUser | null;
  status: SyncStatus;
  /** Повідомлення про результат входу (код надіслано / помилка) */
  notice: string;
  /** Пошта, на яку надіслано код; null — крок введення пошти */
  codeFor: string | null;
  settingsHtml: string;
}

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: CHROME.statusIdle,
  saving: CHROME.statusSaving,
  saved: CHROME.statusSaved,
  offline: CHROME.statusOffline,
};

export function renderProfile(v: ProfileView): string {
  let account: string;
  if (!v.cloudAvailable) {
    account = `<p class="sub">${esc(CHROME.cloudOff)}</p>`;
  } else if (v.user) {
    const who = v.user.name ?? v.user.email ?? '';
    account = `<p>${esc(CHROME.signedAs)} <b>${esc(who)}</b></p><p class="sub" role="status">${esc(STATUS_TEXT[v.status])}</p><div class="ch">${v.status === 'offline' ? `<button data-act="retry">${esc(CHROME.retry)}</button>` : ''}<button data-act="signout">${esc(CHROME.signOut)}</button></div>`;
  } else {
    account = `<p class="sub">${esc(CHROME.guestInfo)}</p><div class="ch"><button data-act="google">${esc(CHROME.google)}</button></div>${v.codeFor === null ? `<form class="code" id="fEmail"><input id="iEmail" type="email" autocomplete="email" inputmode="email" placeholder="${esc(CHROME.emailLabel)}" aria-label="${esc(CHROME.emailLabel)}" required><button>${esc(CHROME.emailSend)}</button></form>` : `<form class="code" id="fCodeIn"><input id="iOtp" inputmode="numeric" autocomplete="one-time-code" placeholder="${esc(CHROME.codeLabel)}" aria-label="${esc(CHROME.codeLabel)}" required><button>${esc(CHROME.codeSubmit)}</button></form>`}`;
  }
  const notice = v.notice ? `<p class="sub" role="status">${esc(v.notice)}</p>` : '';
  return `<h2 class="vh">${esc(CHROME.profile)}</h2>${account}${notice}${v.settingsHtml}<button class="close" data-act="close">${esc(CHROME.close)}</button>`;
}

export function renderAsk(info: AskInfo): string {
  const when = (ms: number): string => new Date(ms).toLocaleString('uk-UA');
  const card = (kind: 'local' | 'cloud', title: string, s: AskInfo['local']): string =>
    `<button class="item btn" data-pick="${kind}"><span class="av"></span><span><h4>${esc(title)}${info.newer === kind ? ` · ${esc(CHROME.askNewer)}` : ''}</h4><p>${esc(when(s.updatedAt))}<br>${esc(fill(CHROME.askProgress, { n: progressScore(s.state) }))}</p></span></button>`;
  return `<h2 class="vh">${esc(CHROME.askTitle)}</h2><p class="sub">${esc(CHROME.askText)}</p><div class="list">${card('local', CHROME.askLocal, info.local)}${card('cloud', CHROME.askCloud, info.cloud)}</div>`;
}
