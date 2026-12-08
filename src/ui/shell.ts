import { coverSvg } from '../art/sketches';

const gateLines: [string, string][] = [
  ['С', 'вітло згасне першим.'],
  ['В', 'огню не бійся, бійся темряви за ним.'],
  ['І', 'ноді шафа порожня лише для тих, хто не шукає.'],
  ['Ч', 'ужі голоси пишуть твоїми руками.'],
  ['К', 'ожна сторінка — чиєсь життя.'],
  ['А', ' розплата — не за горами.'],
];

export function shellHtml(): string {
  const lines = gateLines.map(([a, b]) => `<p class="ln"><i>${a}</i>${b}</p>`).join('');
  return `
<section id="vGate" class="gate" hidden>
  <div class="page" id="gatePage">
    <h2>Книга без назви</h2>
    <p class="hint">Біла м'яка обкладинка, жодного слова. На першому аркуші — шість рядків тим самим ідеальним почерком. Щоб гортати далі, назви те, що вони ховають.</p>
    ${lines}
    <form class="code" id="fCode"><input id="iCode" autocomplete="off" placeholder="Слово" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Слово-ключ"><button>Відкрити</button></form>
    <p class="err" id="eCode" role="alert"></p>
  </div>
</section>
<section id="vCover" class="cover" hidden>
  <div class="fig">${coverSvg()}</div>
  <h2>Шістнадцятиповерхівка</h2>
  <p>Харків, Олексіївка. Дев'ятий поверх. Художник, який пів року не торкався пензля, і книга, якої не було в шафі. Кожна записка в ній — чиясь смерть. Кожна смерть — нитка до однієї розплати.</p>
  <button class="big" id="bTake">Розгорнути книгу</button>
</section>
<div id="vApp" hidden>
  <header class="top">
    <div class="bar1"><h1>Обитель нетлінних</h1><svg class="eye" viewBox="0 0 34 20" aria-hidden="true"><path d="M1 10 Q17 -4 33 10 Q17 24 1 10Z" fill="none" stroke="#8fa3b8" stroke-width="1.5"/><circle id="pupil" cx="17" cy="10" r="4" fill="#c3141b"/></svg></div>
    <nav class="tabs" id="tabs"></nav>
  </header>
  <main class="wrap" id="view"></main>
  <div class="wrap"><p class="foot">Ілюстрації — тимчасові ескізи. Прогрес зберігається в цьому браузері. <button id="bReset">Почати спочатку</button></p></div>
</div>
<div class="pressure" id="pressure" aria-hidden="true"></div>
<div class="flash" id="flash" aria-hidden="true">Розплата — не за горами</div>
<div class="ov" id="ovNote"><div class="paper" id="paper"></div><button class="close" id="cNote">Закрити книгу</button></div>`;
}
