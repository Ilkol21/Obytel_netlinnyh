import type { StoryMeta } from '../types';
import { coverSvg } from '../art/sketches';
import { esc } from './dom';

/** Каркас сторінки. Усі тексти — зі story.json; сюди додаються лише службові елементи. */
export function shellHtml(story: StoryMeta, chrome?: { profile: string }): string {
  const g = story.gate;
  const lines = g.lines
    .map((l) => `<p class="ln"><i>${esc(l.initial)}</i>${esc(l.rest)}</p>`)
    .join('');
  return `
<section id="vGate" class="gate" hidden>
  <div class="page" id="gatePage">
    <h2>${esc(g.title)}</h2>
    <p class="hint">${esc(g.hint)}</p>
    ${lines}
    <form class="code" id="fCode"><input id="iCode" autocomplete="off" placeholder="${esc(g.placeholder)}" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${esc(g.inputLabel)}"><button>${esc(g.submit)}</button></form>
    <p class="err" id="eCode" role="alert"></p>
  </div>
</section>
<section id="vCover" class="cover" hidden>
  <div class="fig">${coverSvg(story.cover.labels)}</div>
  <h2>${esc(story.cover.heading)}</h2>
  <p>${esc(story.cover.text)}</p>
  <button class="big" id="bTake">${esc(story.cover.button)}</button>
</section>
<div id="vApp" hidden>
  <header class="top">
    <div class="bar1"><h1>${esc(story.title)}</h1><svg class="eye" viewBox="0 0 34 20" aria-hidden="true"><path d="M1 10 Q17 -4 33 10 Q17 24 1 10Z" fill="none" stroke="#8fa3b8" stroke-width="1.5"/><circle id="pupil" cx="17" cy="10" r="4" fill="#c3141b"/></svg>${chrome ? `<button class="prof" id="bProfile">${esc(chrome.profile)}</button>` : ''}</div>
    <nav class="tabs" id="tabs"></nav>
  </header>
  <main class="wrap" id="view"></main>
  <div class="wrap"><p class="foot">${esc(story.ui.footer)} <button id="bReset">${esc(story.ui.restart)}</button></p></div>
</div>
<div class="pressure" id="pressure" aria-hidden="true"></div>
<div class="flash" id="flash" aria-hidden="true">${esc(story.fx.flashText)}</div>
<div class="ov" id="ovNote"><div class="paper" id="paper"></div><button class="close" id="cNote">${esc(story.ui.closeNote)}</button></div>
<div class="ov" id="ovProfile"><div class="panel" id="profile"></div></div>`;
}
