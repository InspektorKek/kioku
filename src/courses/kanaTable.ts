/**
 * Levels of the kana course: `kana romaji hint`, one sign per line. The hints name what
 * the sign's picture shows (`data/kanaPictures.json`); most follow the captions of the chart it comes from.
 * A second romaji after `/` is accepted too.
 */
export const HIRAGANA: readonly string[] = [
  `あ a Attention! says the drill sergeant.
い i An Easter egg.
う u A ukulele.
え e The edge of the cliff is here.
お o An oak tree drops a leaf.
か ka A cod: its fin is the sign.
き ki A key.
く ku A cuckoo with an open beak.
け ke A ketchup bottle.
こ ko A comb.`,
  `さ sa A pair of socks.
し shi A sheep.
す su A soup ladle in a pot.
せ se A security guard with a hat.
そ so Sew a stitch with needle and thread.
た ta The letters t and a, written close together.
ち chi "Cheep, cheep!" says the chick.
つ tsu A tsunami wave.
て te A person looks through a telescope.
と to A toaster with bread in it.`,
  `な na A nostril under a pair of glasses.
に ni A knee.
ぬ nu Noodles and chopsticks.
ね ne The next train arrives at 12:00: the sign ends like a 2.
の no No smoking.
は ha A hiking boot with laces.
ひ hi The heel of a foot.
ふ fu Mount Fuji.
へ he A headband.
ほ ho The door of a hotel room.`,
  `ま ma A mop and a bucket.
み mi The mean number is 21, between 20 and 22.
む mu A moose chewing leaves.
め me A medallion on a ribbon.
も mo A motor boat.
や ya A yawl: a boat with two masts.
ゆ yu Utensils for eating: a fork and a spoon.
よ yo Yoga: legs crossed, arms out.`,
  `ら ra A rod and a reel for fishing.
り ri Reach high with both arms.
る ru A rooster.
れ re A wrench.
ろ ro I wrote the number 3.
わ wa A wallaby.
を wo/o Oh! The water is too cold. Used only as a particle and said "o".
ん n The letter n in handwriting.`,
  `が ga か with two marks: k becomes g.
ぎ gi き with two marks.
ぐ gu く with two marks.
げ ge け with two marks.
ご go こ with two marks.
ざ za さ with two marks: s becomes z.
じ ji/zi し with two marks. It is "ji", not "zi".
ず zu す with two marks.
ぜ ze せ with two marks.
ぞ zo そ with two marks.`,
  `だ da た with two marks: t becomes d.
ぢ ji/di ち with two marks. It sounds like じ and is rare.
づ zu/du つ with two marks. It sounds like ず and is rare.
で de て with two marks.
ど do と with two marks.
ば ba は with two marks: h becomes b.
び bi ひ with two marks.
ぶ bu ふ with two marks.
べ be へ with two marks.
ぼ bo ほ with two marks.
ぱ pa は with a circle: h becomes p.
ぴ pi ひ with a circle.
ぷ pu ふ with a circle.
ぺ pe へ with a circle.
ぽ po ほ with a circle.`,
  `きゃ kya き and a small や, said as one beat.
きゅ kyu き and a small ゆ.
きょ kyo き and a small よ.
しゃ sha し and a small や.
しゅ shu し and a small ゆ.
しょ sho し and a small よ.
ちゃ cha ち and a small や.
ちゅ chu ち and a small ゆ.
ちょ cho ち and a small よ.
にゃ nya に and a small や. What a Japanese cat says.
にゅ nyu に and a small ゆ.
にょ nyo に and a small よ.`,
  `ひゃ hya ひ and a small や.
ひゅ hyu ひ and a small ゆ.
ひょ hyo ひ and a small よ.
みゃ mya み and a small や.
みゅ myu み and a small ゆ.
みょ myo み and a small よ.
りゃ rya り and a small や.
りゅ ryu り and a small ゆ.
りょ ryo り and a small よ.`,
  `ぎゃ gya ぎ and a small や.
ぎゅ gyu ぎ and a small ゆ.
ぎょ gyo ぎ and a small よ.
じゃ ja じ and a small や.
じゅ ju じ and a small ゆ.
じょ jo じ and a small よ.
びゃ bya び and a small や.
びゅ byu び and a small ゆ.
びょ byo び and a small よ.
ぴゃ pya ぴ and a small や.
ぴゅ pyu ぴ and a small ゆ.
ぴょ pyo ぴ and a small よ.`,
];

export const KATAKANA: readonly string[] = [
  `ア a The Eye of Horus.
イ i The eaves of a house.
ウ u A ukulele.
エ e The Empire State Building.
オ o The Olympic torch.
カ ka A cod: its fin is the sign.
キ ki A key.
ク ku A coonskin cap with a striped tail.
ケ ke The letter K, about to fall.
コ ko A comb.`,
  `サ sa One sock.
シ shi A shield. Two short strokes lie flat, the long one goes up.
ス su A suit and a tie.
セ se A security guard with a hat.
ソ so Sew on a button. One short stroke stands, the long one goes down.
タ ta A tomcat.
チ chi A cheese wedge.
ツ tsu A tsunami, a big one! Two short strokes stand, the long one comes down.
テ te A tent.
ト to A topiary: a tree cut into balls.`,
  `ナ na A knife.
ニ ni A knee.
ヌ nu A newborn baby in a stroller.
ネ ne A neck brace.
ノ no No smoking.
ハ ha Hot lava comes out of a volcano.
ヒ hi The heel of a boot.
フ fu A fool's hat.
ヘ he A headband.
ホ ho A holy cross in rays of light.`,
  `マ ma A mockingbird.
ミ mi The median of a road.
ム mu The moon looks down from above.
メ me A metal knife.
モ mo A motor boat.
ヤ ya A yawl: a boat with two masts.
ユ yu A U-turn.
ヨ yo Yoga shorts.`,
  `ラ ra A robber with a mask.
リ ri Reach high with both arms.
ル ru A rhubarb stalk.
レ re A referee's whistle.
ロ ro A road sign.
ワ wa A slice of watermelon.
ヲ wo/o Oatmeal in a bowl. Very rare.
ン n An envelope: the n is in its name. One short stroke lies flat, the long one goes up.`,
  `ガ ga カ with two marks.
ギ gi キ with two marks.
グ gu ク with two marks.
ゲ ge ケ with two marks.
ゴ go コ with two marks.
ザ za サ with two marks.
ジ ji/zi シ with two marks.
ズ zu ス with two marks.
ゼ ze セ with two marks.
ゾ zo ソ with two marks.`,
  `ダ da タ with two marks.
ヂ ji/di チ with two marks. Rare.
ヅ zu/du ツ with two marks. Rare.
デ de テ with two marks.
ド do ト with two marks.
バ ba ハ with two marks.
ビ bi ヒ with two marks.
ブ bu フ with two marks.
ベ be ヘ with two marks.
ボ bo ホ with two marks.
パ pa ハ with a circle.
ピ pi ヒ with a circle.
プ pu フ with a circle.
ペ pe ヘ with a circle.
ポ po ホ with a circle.`,
  `キャ kya キ and a small ヤ.
キュ kyu キ and a small ユ.
キョ kyo キ and a small ヨ.
シャ sha シ and a small ヤ.
シュ shu シ and a small ユ.
ショ sho シ and a small ヨ.
チャ cha チ and a small ヤ.
チュ chu チ and a small ユ.
チョ cho チ and a small ヨ.
ジャ ja ジ and a small ヤ.
ジュ ju ジ and a small ユ.
ジョ jo ジ and a small ヨ.`,
  `ティ ti テ and a small イ, as in パーティー (party).
ディ di デ and a small イ, as in ディスク (disc).
ファ fa フ and a small ア, as in ソファ (sofa).
フィ fi フ and a small イ, as in フィルム (film).
フェ fe フ and a small エ, as in カフェ (café).
フォ fo フ and a small オ, as in フォーク (fork).
ウィ wi ウ and a small イ, as in ウィンク (wink).
ウェ we ウ and a small エ, as in ウェブ (web).
シェ she シ and a small エ, as in シェフ (chef).
チェ che チ and a small エ, as in チェス (chess).
ジェ je ジ and a small エ, as in ジェット (jet).
ヴ vu ウ with two marks: the sound v.`,
];
