// the pages a browser sees: the server's own, and the one an invite's link opens, as chats don't make a link of
// phigrospp:// themselves
import type { Summary } from "./match.ts";

const MOD = "srxomoiden/phigros-tournament-mod";
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escaped = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

const page = (title: string, about: string, body: string) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 32px 20px;
    box-sizing: border-box; background: #0b0b0c; color: #fff; font: 18px/1.5 system-ui, sans-serif; text-align: center }
  h1 { margin: 0; font-size: 52px; line-height: 1.1; font-weight: 500; letter-spacing: 6px; text-indent: 6px }
  p { margin: 0; max-width: 34ch; color: #ffffffb3 }
  a { color: #fff }
  .button { display: block; margin: 20px 0; padding: 14px 56px; background: #fff; color: #0b0b0c; font-size: 20px;
    text-decoration: none; clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%) }
  .button:focus-visible, a:focus-visible { outline: 3px solid #7db8ff; outline-offset: 4px }
  small { max-width: 38ch; font-size: 15px; color: #ffffff99 }
</style>
${body}
</html>
`;

export const FRONT = page("Phigros 1v1", "A pick and ban 1v1 for Phigros++", "<p>The 1v1 server is running.</p>");

export const GONE = page("Phigros 1v1", "This room is closed", `<p>This room is closed.</p>
<small>Ask for a new invite, or open 1v1 in the game to see the rooms waiting for a player.</small>`);

export function invite({ code, host, range, songs }: Summary) {
  const [low, high] = range.map((constant) => (constant / 10).toFixed(1));
  const rules = `${low} to ${high} · ${songs} songs`;
  return page(`1v1 against ${escaped(host.name)}`, rules, `<p>${escaped(host.name)} invites you to a 1v1</p>
<h1>${code}</h1>
<p>${rules}</p>
<a class="button" href="phigrospp://1v1/${code}">Join in the game</a>
<small>It needs <a href="https://github.com/ggmolly/PhigrosPlusPlus-Installer/releases/latest">Phigros++</a> and
<a href="phigrospp://install/${MOD}">the 1v1 mod</a>. The code also works from 1v1 in the game.</small>`);
}
