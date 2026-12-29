/**
 * What the meaning story of a part or a kanji looks like, drawn with the emoji of the system. A line is the sign,
 * then the things it is made of (`emoji name`, the name as the story says it), then `=` and what they give.
 * A sign without a line has a story that no picture makes clearer.
 */
const PARTS = `一|=➖
丨|=🦯
人|=🚶
口|=👄
木|=🌳
日|=☀️
八|=💔
乙|=🪝
冂|=🖼️
囗|=🚧
白|=🤍
小|=🤏
冫|=🧊
氵|=💧
儿|=🦵
目|=👁️
扌|=✋
田|=🚜
力|=💪
牛|=🐄
女|=👩
子|=🧒
車|=🚗
𠂇|=🫲
工|=📐
雨|=🌧️
匕|=🥄
亻|=🧍
彳|=🛣️
食|=🍱
立|=🧍‍♂️
米|=🍚
夕|=🌆
刂|=🔪
交|=🧘
幺|=🧵
夂|=🐌
門|=🚪
玉|=💎
毋|=🤱
又|=🫱
言|=💬
舌|=👅
耳|=👂
士|=⚔️
聿|=🖌️
礻|=⛩️
云|=☁️
自|=👃
犬|=🐕
灬|=🔥
丁|=🪧
宀|=🏠
艹|=🌱
化|=🔄
反|=🙅
欠|=🥱
尸|=🚩
𡗗|=👨‍👩‍👦
禾|=🌾
𠦝|=🌫️
尺|=📏
广|=🛖
占|=🔮
斤|=🪓
豕|=🐖
至|=🛬
馬|=🐎
首|=🦒
辶|=👣
弓|=🏹
市|=🛍️
未|=⏳
王|=👑
耂|=👴
厶|=🔒
方|=🧭
矢|=⬆️
昜|=🌅
也|=🦂
官|=👔
阝|=⛰️
疒|=🤒
匚|=📦
心|=❤️
音|=🔊
亜|=🥈
弋|=🪵
乍|=🪚
吏|=🧑‍💼
寺|=🛕
开|=🥢
昔|=🏺
貝|=🐚
止|=🛑
走|=🏃
己|=🐍
羊|=🐑
甬|=🧪
軍|=🪖
刍|=✊
罒|=🥅
勿|=🪶
斗|=🥄
里|=🏘️
艮|=🥕
羽|=🦅
孝|=🙇
攵|=🥊
免|=🥷
虫|=🪲
石|=🪨
穴|=🕳️
頁|=📄
是|=✅
竹|=🎋
合|=🧩
央|=🎯
可|=👌
糸|=🧣
氏|=👪
廴|=👟
予|=👉
周|=🔁
翟|=🦚
隹|=🐦
帚|=🧹
介|=🥪
癶|=🎪
歹|=🦴
式|=🎓
㑒|=🔍`;

const KANJI = `一|=1️⃣
二|➖ line|➖ line|=2️⃣
三|➖ line|➖ line|➖ line|=3️⃣
十|➖ line|🦯 stick|=🔟
人|=🚶
大|🚶 person|🙆 arms stretched|=🐘
日|☀️ sun|=📅
月|🌙 moon|☁️ clouds|=🗓️
木|=🌳
口|=👄
四|🚧 fence|🦵 legs|=4️⃣
五|🪢 knot|=5️⃣
六|🥚 eggs|💔 split|=6️⃣
七|🙃 upside down|=7️⃣
八|💔 split|=8️⃣
九|🔟 ten|🪝 hook|=9️⃣
百|➖ line|🤍 white|=💯
千|🔟 ten|💯 hundred|=🎉
円|🖼️ frame|🪙 coin|=💴
小|🦯 stick|💧 drop|=🐜
山|=⛰️
川|🌊 streams|=🏞️
水|=💧
火|🙋 person|✨ sparks|=🔥
土|✝️ cross|=🟫
金|🏠 roof|👑 king|=🥇
上|➖ line|=⬆️
下|➖ line|=⬇️
中|🦯 stick|👄 mouth|=🎯
本|🌳 tree|🥕 root|=📖
女|=👩
子|=👶
目|=👁️
手|=✋
田|=🌾
力|=💪
男|💪 power|🚜 field|=👨
年|🐄 cow|📦 load|=🎆
生|🟫 soil|🪴 plant|=🌱
先|🐄 cow|🦵 legs|=🥇
車|=🚗
東|☀️ sun|🌳 tree|=🌅
西|🐦 bird|🪺 nest|=🌇
南|⛺ tent|💴 yen|=🌴
北|🧍 two people|🧍 back to back|=❄️
左|🫲 left hand|📐 tool|=⬅️
右|🫱 hand|👄 mouth|=➡️
天|➖ line|🧍 person|=🌌
気|🍚 rice|♨️ steam|=⚡
雨|☁️ cloud|💧 drops|=🌧️
立|🎩 hat|🚶 person|=🧍
足|🦵 knee|=🦶
見|👁️ eye|🦵 legs|=👀
行|🛣️ crossroads|=🚶
来|🍚 rice|=👋
出|🪴 pot|🌱 plant|=🚪
入|🙇 person bows|🚪 door|=📥
休|🧍 person|🌳 tree|=😴
食|🍱 food|=😋
白|☀️ sun|=🤍
学|🧒 child|💡 ideas|=🎒
校|🧘 crossing|🌳 tree|=🏫
名|🌆 evening|👄 mouth|=📛
外|🌆 evening|🚶 outside|=🏕️
半|🐄 cow|💔 halves|=🌓
分|🔪 knife|💔 splits|=🍰
今|🏠 roof|🕰️ clock|=👇
前|🌱 grass|🌙 moon|🔪 knife|=⏮️
後|🛣️ road|🧵 thread|🐌 slow feet|=⏭️
時|☀️ sun|🛕 temple|=⏰
万|➖ line|🧍 man|📦 things on his back|=🔢
毎|🧍 person|🤱 mother|=🔁
父|🥸 moustache|🙅‍♂️ crossed arms|=👨‍🍼
母|🤱 mother|=👩‍🍼
友|🫲 left hand|🫱 right hand|=🤝
何|🧍 person|📦 box|=❓
高|🗼 tower|🏠 roof|🪟 windows|=🏙️
長|💇 long hair|💨 wind|=📏
国|💎 jewel|🚧 fence|=🗾
間|🚪 gate|☀️ sun|=↔️
言|👄 mouth|📝 words|=💬
話|💬 say|👅 tongue|=🗣️
読|💬 say|🏷️ sell|=📖
書|🖌️ brush|☀️ sun|=✍️
聞|🚪 gate|👂 ear|=🎧
語|💬 say|5️⃣ five|👄 mouth|=🔤
午|🐄 cow|=🕛
電|🌧️ rain|🚜 field|=⚡
会|🏠 roof|☁️ cloud|=👥
社|⛩️ altar|🟫 soil|=🏢
自|👃 nose|=🙋
犬|🐘 big|💧 drop|=🐕
牛|=🐄
魚|🚜 field|🔥 flames|=🐟
少|🤏 small|✂️ cuts off|=🪙
多|🌆 evening|🌆 evening|=🌃
早|☀️ sun|✝️ cross|=⏰
明|☀️ sun|🌙 moon|=💡
町|🚜 field|🪧 street sign|=🏘️
字|🏠 roof|🧒 child|=🔠
赤|🟫 soil|🔥 fire|=🔴
青|🪴 plants|🌙 moon|=🔵
黒|🚜 field|🔥 flames|=⚫
色|🧎 person|🖌️ paints|=🎨
花|🌱 grass|🔄 changes|=🌸
茶|🌱 grass|🧍 person|🌳 tree|=🍵
肉|🖼️ frame|🦴 ribs|=🥩
飯|🍱 food|🙅 against|=🍚
飲|🍱 food|🥱 yawn|=🥤
鳥|🪶 wings|🐾 four toes|=🐦
春|👨‍👩‍👦 three people|☀️ sun|=🌸
夏|👃 self|🐌 slow feet|=🏖️
秋|🌾 grain|🔥 fire|=🍁
冬|🐌 slow feet|🧊 ice|=⛄
朝|🌫️ morning mist|🌙 moon|=🌄
昼|📏 ruler|☀️ sun|=🕛
夜|🧍 person|🌆 evening|=🌃
夕|🌙 thin moon|=🌆
海|💧 water|🔁 every|=🌊
京|👄 mouth|🤏 small|=🏯
店|🛖 shelter|🔮 fortune|=🏪
古|🔟 ten|👄 mouths|=🏚️
新|🌳 tree|🪓 axe|=🆕
安|🏠 roof|👩 woman|=🏷️
家|🏠 roof|🐖 pig|=🏡
室|🏠 roof|🛬 arrive|=🛋️
屋|🚩 flag|🛬 arrive|=🏬
駅|🐎 horse|📏 ruler|=🚉
道|🦒 neck|👣 walk|=🛣️
兄|👄 mouth|🦵 legs|=👦
弟|🏹 bow|🎀 ribbon|=👶
姉|👩 woman|🛍️ market|=👧
妹|👩 woman|⏳ not yet|=👧
主|👑 king|=🏠
者|👴 old man|☀️ sun|=🧑
私|🌾 grain|🔒 private|=🙋
親|🧍 stand|🌳 tree|👀 see|=👨‍👩‍👧
族|🧭 direction|⬆️ arrows|=👪
以|🧍 person|💧 drop|=➡️
方|🚩 flag|=🧭
旅|👥 group|🧭 direction|=🧳
場|🌅 sunbeams|🟫 soil|=📍
地|🦂 scorpion|🟫 soil|=🌍
図|🚧 fence|✖️ marks|=🗺️
館|🍱 food|👔 officials|=🏛️
院|⛰️ hill|🏠 roof|🥕 origin|=🏥
病|🛏️ bed|🛖 shelter|=🤒
医|⬆️ arrow|📦 box|=💊
住|🧍 person|👑 master|=🏠
堂|👄 mouth|🟫 soil|=🏛️
心|=❤️
思|🚜 field|❤️ heart|=💭
意|🔊 sound|❤️ heart|=🧠
悪|🥈 sub|❤️ heart|=😈
元|➖ two|🦵 legs|=🐣
体|🧍 person|📖 book|=🏋️
代|🧍 person|🪵 stake|=👶
不|🐦 bird|➖ line|=🚫
正|🦶 foot|➖ line|=✅
真|🔟 ten|👁️ eyes|=💯
有|🫲 left hand|🌙 moon|=👜
作|🧍 person|🪚 saw|=🔨
使|🧍 person|🧑‍💼 clerk|=🛠️
仕|🧍 person|⚔️ samurai|=🙇
事|✋ hand|🚩 flag|=📋
持|✋ hand|🛕 temple|=🎁
待|🛣️ road|🛕 temple|=⌛
切|7️⃣ seven|🔪 knife|=✂️
開|🚪 gate|🥢 two poles|=🔓
借|🧍 person|🏺 long ago|=🤲
貸|👶 generation|🐚 shell|=💸
考|👴 old man|=🤔
止|🦶 foot|=🛑
歩|🛑 stop|🤏 few|=🚶
走|🟫 soil|🦶 feet|=🏃
起|🏃 run|🐍 snake|=⏰
着|🐑 sheep|👁️ eye|=🧥
近|👣 walk|🪓 axe|=🫂
通|👣 walk|🧪 tube|=🚇
送|👣 walks|🎁 gift|=📮
運|🪖 army|👣 walk|=🚚
転|🚗 car|☁️ cloud|=🛞
急|✊ grabs|❤️ heart|=🏃
買|🥅 net|🐚 shells|=🛒
売|⚔️ samurai|🦵 legs|=🏷️
物|🐄 cow|🪶 feathers|=📦
品|👄 mouths|📦 boxes|=🛍️
料|🍚 rice|🥄 ladle|=🧾
理|👑 king|🏘️ village|=⚖️
重|🎉 thousand|🏘️ villages|=🏋️
銀|🥇 gold|🥕 root|=🥈
工|📐 square|=👷
業|🔨 tools|🌳 trees|=💼
台|🔒 private|👄 mouth|=🗄️
知|⬆️ arrow|👄 mouth|=💡
教|🙇 respect|🥊 strike|=👩‍🏫
習|🤍 white|🦅 wings|=🐥
勉|🥷 excuse|💪 power|=📚
強|🏹 bow|🔒 private|🪲 insect|=💪
研|🪨 stone|🥢 two poles|=✨
究|9️⃣ nine|🕳️ hole|=🔬
問|🚪 gate|👄 mouth|=❓
題|✅ right so|📄 page|=📰
答|🎋 bamboo|🧩 fits|=🙋
質|🪓 axes|🐚 shell|=⭐
文|🖊️ writing|=📝
漢|💧 water|🌱 grass|👄 mouth|🧍 person|=🇨🇳
英|🌱 grass|🎯 centre|=💂
歌|👌 possible|👌 possible|🥱 yawn|=🎤
音|🧍 stands|☀️ sun|=🔊
楽|🥁 drum|🌳 wood|=🎶
映|☀️ sun|🎯 centre|=🪞
画|🚜 field|🖼️ frame|=🎨
写|🖼️ picture|=📷
紙|🧣 silk|👪 clan|=📄
味|👄 mouth|⏳ not yet|=😋
建|🖌️ brush|👟 long stride|=🏗️
広|🛖 shelter|🔒 private|=🏟️
服|🌙 moon|✋ hand|=👕
洋|💧 water|🐑 sheep|=🌊
空|🕳️ hole|📐 tool|=🌤️
風|🪲 insect|🖼️ frame|=🌬️
野|🏘️ village|👉 in advance|=🏞️
週|👣 walk|🔁 around|=🗓️
曜|☀️ sun|🦚 pheasant|=📆
去|🟫 soil|🔒 private|=👋
帰|🔪 knife|🧹 broom|=🏡
世|🔟 tens|👶 generation|=🌍
界|🚜 field|🥪 between two|=🌐
発|🎪 open tent|🦵 legs|=🚀
員|👄 mouth|🐚 shell|=🪪
度|🛖 shelter|🫱 right hand|=🌡️
同|➖ line|👄 mouth|🖼️ frame|=👯
公|💔 split|🔒 private|=🏛️
動|🏋️ heavy|💪 power|=🏃
用|🚧 fence|=🛠️
計|💬 say|🔟 ten|=🧮
集|🐦 small birds|🌳 tree|=👥
別|👄 mouth|💪 power|🔪 knife|=🔀
特|🐄 cow|🛕 temple|=⭐
始|👩 woman|🎤 speak|=▶️
終|🧵 thread|⛄ winter|=🔚
死|🦴 bare bones|🥄 spoon|=💀
注|💧 water|👑 master|=🫗
試|💬 say|🎓 ceremony|=✏️
験|🐎 horse|🔍 inspect|=🧪
園|👘 robes|🚧 fence|=🏡`;

interface Thing {
  emoji: string;
  name: string;
}
export interface Picture {
  parts: Thing[];
  result: string;
}

const read = (table: string) =>
  new Map<string, Picture>(
    table.split('\n').map((line) => {
      const [sign, ...things] = line.split('|');
      const result = things.pop()!.slice(1);
      return [sign, { result, parts: things.map((thing) => ({ emoji: thing.slice(0, thing.indexOf(' ')), name: thing.slice(thing.indexOf(' ') + 1) })) }];
    }),
  );

let tables: { Sign: Map<string, Picture>; Kanji: Map<string, Picture> } | undefined;

/** `kind` is the first field of the note type: a part and a kanji can be the same sign with another story. */
export function kanjiPicture(kind: 'Sign' | 'Kanji', sign: string): Picture | undefined {
  tables ??= { Sign: read(PARTS), Kanji: read(KANJI) };
  return tables[kind].get(sign);
}

const STORY = '<div class="story">';
const ROW = 'display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:4px 10px;margin-top:16px;line-height:1.2';
const tile = (emoji: string, size: number, name: string) =>
  `<div style="max-width:92px"><div style="font-size:${size}px">${emoji}</div><div style="font-size:13px;opacity:.7">${name}</div></div>`;
/** A sign and what follows it stay on one line. */
const after = (sign: string, next: string) =>
  `<div style="display:flex;gap:10px"><div style="font-size:24px;line-height:48px;opacity:.5">${sign}</div>${next}</div>`;

/** The emoji picture of a card: the kanji course's cards have them, the other courses never do. The second card of a kanji asks for its reading, which has a story of its own. */
export function cardKanjiPicture(notetype: { name: string; fields: string[] }, fields: readonly string[], ord: number): Picture | undefined {
  const [kind] = notetype.fields;
  if (ord !== 0 || !notetype.name.startsWith('Kioku Kanji') || (kind !== 'Sign' && kind !== 'Kanji')) return undefined;
  return kanjiPicture(kind, fields[0]);
}

/** Whether a card shows a SonnaKanji drawing: the meaning card of a kanji in the kanji and the WaniKani course. */
export const showsDrawing = (card: { isCourse: boolean; notetype: { name: string }; ord: number }): boolean =>
  card.isCourse && card.ord === 0 && (card.notetype.name === 'Kioku Kanji' || card.notetype.name === 'Kioku WaniKani Kanji');

/** The back of a card with a drawing above its meaning story. On a light ground in dark mode too: its lines are dark. */
export const withDrawing = (back: string, address: string): string =>
  back.replace(
    STORY,
    () =>
      `<img alt="" style="display:block;width:min(50%,180px);margin:16px auto 0;border-radius:20px;background:#d8e8fb" src="${address}"><div style="font-size:12px;opacity:.6;margin-top:4px">Drawing: sonnakanji.com</div>${STORY}`,
  );

/** The back of a card with a picture above its meaning story. VoiceOver skips it: the story says the same in words. */
export function withKanjiPicture(back: string, { parts, result }: Picture, meaning: string): string {
  const drawn = parts.length === 0
    ? tile(result, 72, '')
    : parts.map(({ emoji, name }, i) => (i === 0 ? tile(emoji, 40, name) : after('+', tile(emoji, 40, name)))).join('') + after('→', tile(result, 40, `<b>${meaning}</b>`));
  return back.replace(STORY, () => `<div aria-hidden="true" style="${ROW}">${drawn}</div>${STORY}`);
}
