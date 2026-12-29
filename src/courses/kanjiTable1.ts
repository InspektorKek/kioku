/**
 * Levels 1 to 12 of the kanji course. One item per line, fields separated by `|`:
 * `r sign|name|hint`, `k kanji|meanings|readings|meaning story|reading story`, `w word|reading|meanings`.
 * The first meaning and reading are the ones to learn, the others are accepted too. `*…*` marks a part's name.
 * The names of the parts, the stories and the order are written for this app.
 */
export const LEVELS_1: readonly string[] = [
  `r 一|line|One flat stroke. As a part it is a floor, a ceiling or a lid.
r 丨|stick|One upright stroke.
r 人|person|Two legs in the middle of a step.
r 口|mouth|An open mouth, or any box-shaped opening.
r 木|tree|A trunk, two branches and roots.
r 日|sun|The round sun, drawn with corners, with a line across it.
k 一|one|いち; いつ; ひと|One *line* is one.|One itchy finger: いち.
k 二|two|に; ふた|Two *lines*, one above the other.|Two knees: に.
k 三|three|さん; み|Three *lines* in a stack.|Three rays of the sun: さん.
k 十|ten|じゅう; とお|A *line* and a *stick* cross like a tally mark for ten.|Ten glasses of juice: じゅう.
k 人|person; human|ひと; じん; にん|A *person* walking.|He took her hand: ひと, a person.
k 大|big; large|だい; たい; おお|A *person* with arms stretched out to show how big.|The big one was to die for: だい.
k 日|day; sun|ひ; にち; じつ; び; か|The *sun* comes up and it is a new day.|He looks at the sun: ひ.
k 月|month; moon|つき; げつ; がつ|A crescent moon with two clouds in front of it. One moon is one month.|The moon was a round tsuki-yaki pan: つき.
k 木|tree; wood|き; もく; ぼく|A *tree* with its branches and roots.|The key hangs on a tree: き.
k 口|mouth|くち; こう|An open *mouth*.|A mouth can be cute, she said: くち.
w 一つ|ひとつ|one thing; one
w 二つ|ふたつ|two things; two
w 三つ|みっつ|three things; three
w 一人|ひとり|one person; alone
w 二人|ふたり|two people
w 三人|さんにん|three people
w 十人|じゅうにん|ten people
w 大人|おとな|adult; grown-up
w 大きい|おおきい|big; large
w 一月|いちがつ|January
w 三日|みっか|the third; three days
w 人口|じんこう|population
w 木|き|tree; wood
w 十日|とおか|the tenth; ten days`,
  `r 八|split|Two strokes that fall apart from each other.
r 乙|hook|A line that ends in a hook.
r 冂|frame|A frame that is open at the bottom.
r 囗|fence|A big box around everything inside.
r 白|white|The *sun* with a small ray on top shines white.
r 小|small|Something split into tiny parts.
k 四|four|よん; し; よ|A *fence* with two legs inside: one room with four walls.|Four people yawning: よん.
k 五|five|ご; いつ|Five strokes would be too many, so it is a neat knot of four lines.|High five and go: ご.
k 六|six|ろく; む|A lid over a *split*. Six eggs under one lid.|Six rocks: ろく.
k 七|seven|なな; しち; なの|A crossed seven, turned upside down.|Seven bananas: なな.
k 八|eight|はち; や; よう|A *split* in two: eight halves easily.|Eight people in hot chilli: はち.
k 九|nine|きゅう; く; ここの|Ten with a *hook*: it lost one, so nine.|Nine people wait in the queue: きゅう.
k 百|hundred|ひゃく; びゃく; ぴゃく|A *line* over *white*: a hundred white hairs in one line.|A hundred yaks, he yaks on: ひゃく.
k 千|thousand|せん; ち; ぜん|Ten with a stroke on top: ten times a hundred.|A thousand cents: せん.
k 円|yen; circle|えん; まる|A *frame* with a coin tray inside: yen in the till.|The yen comes to an end: えん.
k 小|small; little|ちい; しょう; こ|One *stick* with a small drop on each side.|A small chihuahua: ちい.
w 四つ|よっつ|four things; four
w 四月|しがつ|April
w 五つ|いつつ|five things; five
w 五日|いつか|the fifth; five days
w 六つ|むっつ|six things; six
w 七つ|ななつ|seven things; seven
w 七月|しちがつ|July
w 八つ|やっつ|eight things; eight
w 九つ|ここのつ|nine things; nine
w 九月|くがつ|September
w 三百|さんびゃく|three hundred
w 百円|ひゃくえん|one hundred yen
w 三千|さんぜん|three thousand
w 千円|せんえん|one thousand yen
w 小さい|ちいさい|small; little`,
  `r 冫|ice|Two drops that froze.
r 氵|water|Three drops of water.
r 亠|lid|A lid with a knob.
r 儿|legs|Two legs, one of them kicking.
k 山|mountain|やま; さん|Three peaks, the middle one the highest.|A llama on the mountain: やま.
k 川|river|かわ; がわ; せん|Three streams that flow side by side.|A car washed away by the river: かわ.
k 水|water|みず; すい|A stream with splashes on both sides.|Miss, the water is on the floor: みず.
k 火|fire|ひ; か; び|A *person* waving with sparks on both sides: fire!|He, he, he, he laughs by the fire: ひ.
k 土|soil; earth; ground|つち; ど; と|A cross stuck in the ground: soil.|Soil in your shoes: tsk, cheap shoes: つち.
k 金|gold; money|きん; かね; こん; がね|Under a roof, a king guards two nuggets of gold.|The king's gold: きん.
k 上|up; above; over|うえ; じょう; うわ; あ; のぼ|The mark is above the *line*: up.|Up there, way up: うえ.
k 下|down; below; under|した; か; げ; さ; くだ; お|The mark hangs below the *line*: down.|She taps her foot down below: した.
k 中|middle; inside; center|なか; ちゅう; じゅう|A *stick* goes through the middle of a *mouth*.|A knack for finding the middle: なか.
k 本|book; origin|ほん; もと; ぼん; ぽん|A *tree* with a mark at its root: the origin. Books are made of trees.|Honk if you love books: ほん.
w 山|やま|mountain
w 川|かわ|river
w 水|みず|water
w 火|ひ|fire
w 火山|かざん|volcano
w お金|おかね|money
w 上|うえ|up; above; on top
w 上がる|あがる|to go up; to rise
w 下|した|down; below; under
w 下がる|さがる|to go down; to hang
w 中|なか|inside; middle
w 一日中|いちにちじゅう|all day long
w 日本|にほん|Japan
w 日本人|にほんじん|Japanese person
w 本|ほん|book`,
  `r 目|eye|An eye turned on its side.
r 扌|hand|A hand as it looks on the left side of a kanji.
r 田|field|A rice field with four plots.
r 力|power|A bent arm that shows its muscle.
r 牛|cow|A cow with one horn.
r 女|woman|A woman who sits with her legs crossed.
r 子|child|A child with open arms.
k 女|woman; female|おんな; じょ; め|A *woman* sitting down.|The woman said: "Own a car!" おんな.
k 子|child|こ; し; す|A *child* wrapped in a blanket, arms free.|A child with a cold: こ.
k 目|eye|め; もく; ま|An *eye* with its pupil, standing up.|Look me in the eye: め.
k 手|hand|て; しゅ; た|A palm with lines and fingers.|Hands around a cup of tea, then ten: て.
k 田|rice field; field|た; でん; だ|A *field* seen from the sky.|Tar on the rice field: た.
k 力|power; strength|ちから; りょく; りき|A bent arm full of *power*.|Cheeky Lara has power: ちから.
k 男|man; male|おとこ; だん; なん|*Power* in the *field*: a man at work.|The man ate an octopus: "Oh, tako!" おとこ.
k 年|year|とし; ねん|A *cow* with a load walks its yearly round.|Toss a coin at New Year: とし.
k 生|life; birth; raw|せい; い; う; なま; しょう; は|A plant grows out of the *soil*: life.|"Say, it's alive!": せい.
k 先|previous; ahead; tip|せん; さき|A *cow* with *legs* runs ahead.|I sent it ahead: せん.
w 女の人|おんなのひと|woman
w 女子|じょし|girl; woman
w 子ども|こども|child; children
w 男の子|おとこのこ|boy
w 男子|だんし|boy; man
w 目|め|eye
w 手|て|hand
w 上手|じょうず|good at; skilful
w 下手|へた|bad at; unskilful
w 田んぼ|たんぼ|rice field; paddy
w 力|ちから|power; strength
w 年|とし|year; age
w 三年|さんねん|three years
w 生きる|いきる|to live
w 生まれる|うまれる|to be born
w 人生|じんせい|life; human life
w 先生|せんせい|teacher
w 先月|せんげつ|last month`,
  `r 車|car|A cart from above: two wheels and an axle.
r 𠂇|left hand|A hand that reaches in from the left.
r 工|tool|A carpenter's square.
r 雨|rain|Drops behind a window.
r 匕|spoon|A bent spoon, or someone who sits.
k 車|car; vehicle|くるま; しゃ|A cart from above: a *car*.|A cool llama drives the car: くるま.
k 東|east|ひがし; とう|The *sun* rises behind a *tree*: the east.|He got a sheep in the east: ひがし.
k 西|west|にし; せい; さい|A bird sits on its nest when the sun sets in the west.|My niece sheared sheep in the west: にし.
k 南|south|みなみ; なん|A warm tent with a yen sign inside: go south for the winter.|Me and Nana and me go south: みなみ.
k 北|north|きた; ほく; ほっ|Two people sit back to back to keep warm in the north.|A guitar freezes in the north: きた.
k 左|left|ひだり; さ|The *left hand* holds the *tool*.|He dared to turn left: ひだり.
k 右|right|みぎ; う; ゆう|The hand that brings food to the *mouth* is the right one.|Me, give me the right one: みぎ.
k 天|heaven; sky|てん; あま|A *line* above a *big* person: the sky.|Ten stars in the sky: てん.
k 気|spirit; mood; energy|き; け|Steam that rises from rice: energy.|The key to a good mood: き.
k 雨|rain|あめ; う; あま|Drops fall from a cloud: *rain*.|"Ah, me!" I said in the rain: あめ.
w 車|くるま|car
w 東|ひがし|east
w 西|にし|west
w 南|みなみ|south
w 北|きた|north
w 東北|とうほく|the northeast; Tohoku
w 左|ひだり|left
w 左手|ひだりて|left hand
w 右|みぎ|right
w 左右|さゆう|left and right
w 天気|てんき|weather
w 人気|にんき|popularity; popular
w 雨|あめ|rain
w 大雨|おおあめ|heavy rain`,
  `r 亻|person at the side|A person who stands on the left to save space.
r 彳|road|Half of a crossroads: someone is on the way.
r 食|food|A bowl with a lid.
r 立|stand|Someone who stands with both feet on the ground.
r 米|rice|Grains of rice that burst in all directions.
k 立|stand; rise|た; りつ; だ|A person with a hat *stands* on the ground.|"Ta-da!" he stands up: た.
k 足|foot; leg; enough|あし; そく; た|A knee on top, a foot below.|Ash on my foot: あし.
k 見|see; look|み; けん|An *eye* on *legs* goes around to see things.|Look at me: み.
k 行|go; line|い; こう; おこな; ぎょう|The left and right side of a crossroads: choose and go.|"Eek, I must go!": い.
k 来|come; next|く; らい; き; こ|*Rice* on one stalk: the harvest is about to come.|Come, cook: く.
k 出|exit; leave; go out|で; しゅつ; だ; しゅっ|A plant comes out of its pot, then out of the next one.|The exit is at the den: で.
k 入|enter; go in|はい; にゅう; い|A *person* bows to enter a low door.|"Hi!" you say as you enter: はい.
k 休|rest; day off|やす; きゅう|A *person at the side* of a *tree* takes a rest.|Yes, let's rest: やす.
k 食|eat; food|た; しょく; く|A bowl with a lid: time to eat *food*.|Eat a taco: た.
k 白|white|しろ; はく; しら|The *sun* with a ray: *white* light.|She rode a white horse: しろ.
w 入り口|いりぐち|entrance
w 気に入る|きにいる|to like; to be pleased with
w 立つ|たつ|to stand
w 足|あし|foot; leg
w 足りる|たりる|to be enough
w 見る|みる|to see; to look; to watch
w 見せる|みせる|to show
w 行く|いく|to go
w 来る|くる|to come
w 来年|らいねん|next year
w 出る|でる|to go out; to leave
w 出す|だす|to take out; to hand in
w 出口|でぐち|exit
w 入る|はいる|to enter
w 入れる|いれる|to put in
w 休む|やすむ|to rest; to take a day off
w 休日|きゅうじつ|holiday; day off
w 食べる|たべる|to eat
w 白い|しろい|white`,
  `r 夕|evening|A thin moon that has only just come up.
r 冖|cover|A cloth that covers the thing below.
r 刂|knife|A knife that stands on the right side.
r 交|crossing|A man with crossed legs under a lid.
r 幺|thread|A twisted bit of thread.
r 夂|slow feet|Feet that drag behind.
k 学|study; learning|がく; まな; がっ|A *child* under a roof with ideas sparkling above: study.|A duck studies: "Gack!" がく.
k 校|school|こう|Pupils meet at the *crossing* by the *tree*, in front of the school.|The school coach: こう.
k 名|name|な; めい; みょう|In the dark *evening* you use your *mouth* to call a name.|Not without a name: な.
k 外|outside; other|そと; がい; はず; ほか|In the *evening* you go outside.|So, to the outside: そと.
k 半|half|はん; なか|A cow cut in two exact halves.|Half a hunk of bread: はん.
k 分|part; minute; understand|ぶん; わ; ふん; ぷん; ぶ|A knife *splits* something into parts.|A bun cut into parts: ぶん.
k 今|now|いま; こん|Under a roof you look at the clock: now!|"It's now, Ma!": いま.
k 前|before; front|まえ; ぜん|Grass, *moon* and *knife*: cut the grass before the moon is up.|My entrance is in front: まえ.
k 後|after; behind; later|うし; ご; あと; のち; こう|On the *road* with a *thread* around your *slow feet* you end up behind.|"Ooh, she is behind us": うし.
k 時|time; hour|とき; じ|The *sun* over a temple shows the time.|A toe-key opens time: とき.
w 今年|ことし|this year
w 学生|がくせい|student
w 大学|だいがく|university
w 学校|がっこう|school
w 小学校|しょうがっこう|primary school; elementary school
w 名前|なまえ|name
w 外|そと|outside
w 半分|はんぶん|half
w 分かる|わかる|to understand
w 分ける|わける|to divide; to share
w 今|いま|now
w 今日|きょう|today
w 今月|こんげつ|this month
w 前|まえ|before; in front
w 後ろ|うしろ|behind; back
w 時々|ときどき|sometimes`,
  `r 門|gate|A gate with two doors.
r 玉|jewel|A king with a drop: his jewel.
r 毋|mother part|Two breasts: a mother.
r 又|right hand|A hand that comes from the right.
k 万|ten thousand|まん; ばん|A man leans forward under a *line*, with ten thousand things on his back.|A man with ten thousand coins: まん.
k 毎|every|まい; ごと|A person on top of a *mother part*: mother calls every day.|My every day: まい.
k 父|father|ちち; とう; ふ|A father with a moustache and crossed arms.|Father likes cheese, cheese: ちち.
k 母|mother|はは; かあ; ぼ|Two breasts with milk: a mother.|"Ha ha!" laughs mother: はは.
k 友|friend|とも; ゆう|A *left hand* and a *right hand* shake: friends.|A friend with a tomahawk: とも.
k 何|what|なに; なん|A *person at the side* carries a box: what is in it?|"Nanny, what is this?": なに.
k 高|tall; high; expensive|たか; こう; だか|A high tower with a roof and two windows.|A tall tacky tower: たか.
k 長|long; leader|なが; ちょう|Long hair that blows in the wind.|A long naga snake: なが.
k 国|country|くに; こく; ごく|A *jewel* inside a *fence*: a country protects its treasure.|A cool niece from another country: くに.
k 間|between; interval|あいだ; かん; ま; けん|The *sun* shines between the doors of the *gate*.|Aida sang between the doors: あいだ.
w 国立|こくりつ|national
w 外国|がいこく|foreign country; abroad
w 時間|じかん|time; hour
w 一万円|いちまんえん|ten thousand yen
w 毎日|まいにち|every day
w 毎年|まいとし|every year
w 父|ちち|my father; father
w お父さん|おとうさん|father; dad
w 母|はは|my mother; mother
w お母さん|おかあさん|mother; mum; mom
w 友だち|ともだち|friend
w 何|なに|what
w 何人|なんにん|how many people
w 高い|たかい|high; tall; expensive
w 高校|こうこう|high school
w 長い|ながい|long
w 国|くに|country
w 中国|ちゅうごく|China
w 間|あいだ|between; interval
w 人間|にんげん|human being`,
  `r 言|say|A mouth with words that rise from it.
r 舌|tongue|A tongue that sticks out of a mouth.
r 耳|ear|An ear with its folds.
r 士|samurai|A samurai: the top line is wider than the ground.
r 聿|brush|A hand that holds a writing brush.
r 礻|altar|A small table for offerings.
r 云|cloud|Two lines of mist over a curl.
k 言|say; word|い; げん; こと; ごん|A *mouth* with lines of words: *say*.|"Eee!" is all I can say: い.
k 話|talk; story; speak|はな; わ; はなし|*Say* it with your *tongue*: talk.|Talk to Hannah: はな.
k 読|read|よ; どく; とう|*Say* what you want to sell from the paper: read it out.|"Yo, read this!": よ.
k 書|write|か; しょ|A *brush* over the *sun*: write by daylight.|A cat can write: か.
k 聞|hear; listen; ask|き; ぶん|An *ear* at the *gate* wants to hear.|Listen for the key in the gate: き.
k 語|language; word|ご; かた|*Say* it five times with your *mouth* to learn a language.|Go and learn a language: ご.
k 午|noon|ご|A cow without its horn rests at noon.|At noon we go home: ご.
k 電|electricity|でん|*Rain* above a *field* with lightning: electricity.|The den has electricity: でん.
k 会|meet; meeting|あ; かい|People under one roof with a *cloud* of talk: they meet.|"Ah, we meet again!": あ.
k 社|company; shrine|しゃ; やしろ; じゃ|An *altar* on the *soil* is a shrine. A company honours its founder too.|A shark runs the company: しゃ.
w 電車|でんしゃ|train
w 午前|ごぜん|morning; a.m.
w 午後|ごご|afternoon; p.m.
w 社長|しゃちょう|company president; head of a company
w 言う|いう|to say
w 言語|げんご|language
w 話す|はなす|to speak; to talk
w 電話|でんわ|telephone; phone
w 読む|よむ|to read
w 書く|かく|to write
w 聞く|きく|to hear; to listen; to ask
w 日本語|にほんご|Japanese language; Japanese
w 電気|でんき|electricity; light
w 会う|あう|to meet
w 会話|かいわ|conversation
w 会社|かいしゃ|company
w 社会|しゃかい|society`,
  `r 自|self|A nose. People point at their nose to say "me".
r 犬|dog|A big animal with a drop of saliva: a dog.
r 灬|flames|Four little flames under a pot.
r 丁|nail|A nail or a street sign.
r 宀|roof|A roof with a chimney.
k 自|self|じ; し; みずか|You point at your nose: *self*.|I made these jeans myself: じ.
k 犬|dog|いぬ; けん|A *big* animal with a drop: a *dog*.|The dog is in the inn: いぬ.
k 牛|cow|うし; ぎゅう|A *cow* with one horn.|"Ooh, she is a cow": うし.
k 魚|fish|さかな; うお; ぎょ|A head, scales like a *field* and *flames* below: a grilled fish.|A sack can hold a fish: さかな.
k 少|few; a little|すこ; しょう; すく|*Small*, and a stroke cuts off some more: only a few.|A few scones: すこ.
k 多|many; much|おお; た|One *evening* after another: many evenings.|"Oh, oh, so many!": おお.
k 早|early|はや; そう|The *sun* over a cross: early in the morning.|Hire yaks early: はや.
k 明|bright; light; clear|あか; めい; あき; あ|*Sun* and *moon* together are bright.|A car with bright lights: "Ah, car!" あか.
k 町|town|まち; ちょう|A *field* with a street sign, a *nail*: a town grows.|The town needs much cheese: まち.
k 字|character; letter|じ|A *child* under a *roof* learns characters.|A letter from Jeeves: じ.
w 自分|じぶん|oneself; self
w 犬|いぬ|dog
w 子犬|こいぬ|puppy
w 牛|うし|cow
w 魚|さかな|fish
w 金魚|きんぎょ|goldfish
w 少し|すこし|a little; a few
w 少ない|すくない|few; little
w 少年|しょうねん|boy
w 多い|おおい|many; much
w 多分|たぶん|probably; maybe
w 早い|はやい|early; fast
w 明るい|あかるい|bright; cheerful
w 明日|あした|tomorrow
w 町|まち|town
w 字|じ|character; letter`,
  `r 艹|grass|Two small plants.
r 化|change|A *person at the side* sits down with a *spoon*: a change.
r 反|against|A hand under a cliff pushes back.
r 欠|yawn|Someone with a wide open mouth.
r 尸|flag|A flag that hangs at a door.
k 赤|red|あか; せき; しゃく|*Soil* over a fire glows red.|A car as red as fire: "Ah, car!" あか.
k 青|blue; green|あお; せい|Plants grow under the *moon*: blue-green light.|"A-ow!" howls the blue wolf: あお.
k 黒|black|くろ; こく|A field burned by *flames* is black.|A black crow: くろ.
k 色|color; colour|いろ; しょく; しき|A bent *person* paints a big patch with color.|An iron with many colors: いろ.
k 花|flower|はな; か; ばな|*Grass* that *changes* becomes a flower.|Hannah holds a flower: はな.
k 茶|tea|ちゃ; さ|*Grass*, a *person* and a *tree*: someone picks leaves for tea.|Cha-cha with a cup of tea: ちゃ.
k 肉|meat|にく|A *frame* with ribs inside: meat.|Meat on my neck: にく.
k 飯|meal; cooked rice|はん; めし|*Food* that you lean *against* a pot: cooked rice, a meal.|A hungry hunk needs a meal: はん.
k 飲|drink|の; いん|*Food* for a wide open mouth, a *yawn*: drink.|No, I will not drink: の.
k 鳥|bird|とり; ちょう|A bird with a crest, wings and four toes.|A bird in a tory's hat: とり.
w 牛肉|ぎゅうにく|beef
w 赤い|あかい|red
w 赤ちゃん|あかちゃん|baby
w 青い|あおい|blue; green
w 黒い|くろい|black
w 白黒|しろくろ|black and white
w 色|いろ|color; colour
w 茶色|ちゃいろ|brown
w 花|はな|flower
w 花火|はなび|fireworks
w お茶|おちゃ|tea; green tea
w 肉|にく|meat
w 魚肉|ぎょにく|fish meat
w ご飯|ごはん|cooked rice; meal
w 飲む|のむ|to drink
w 鳥|とり|bird
w 小鳥|ことり|small bird`,
  `r 𡗗|three people|Three lines crossed by a person: a crowd.
r 禾|grain|A tree with a bent top: ripe grain.
r 𠦝|morning mist|The sun between two crosses.
r 尺|ruler|A long measuring stick with a foot.
k 春|spring|はる; しゅん|*Three people* sit in the *sun*: spring.|Haroo, it's spring! はる.
k 夏|summer|なつ; か|Your *self* with *slow feet*: too hot to walk in summer.|Nuts in summer: なつ.
k 秋|autumn; fall|あき; しゅう|The *grain* has the color of *fire*: autumn.|A key falls in autumn: "Ah, key!" あき.
k 冬|winter|ふゆ; とう|*Slow feet* on *ice*: winter.|A few yurts in winter: ふゆ.
k 朝|morning|あさ; ちょう|The *morning mist* rises and the *moon* still stands.|A sad morning: "Ah, sad!" あさ.
k 昼|noon; daytime|ひる; ちゅう|A *ruler* measures the *sun* above the ground: it is noon.|He rules at noon: ひる.
k 夜|night; evening|よる; や; よ|A *person at the side* under a *lid* in the *evening*: night.|Your rule at night: よる.
k 夕|evening|ゆう|A thin moon: *evening*.|You come in the evening: ゆう.
k 海|sea; ocean|うみ; かい|*Water* that is there *every* day: the sea.|"Ooh, me in the sea!": うみ.
w 春|はる|spring
w 夏|なつ|summer
w 夏休み|なつやすみ|summer holidays; summer vacation
w 秋|あき|autumn; fall
w 冬|ふゆ|winter
w 朝|あさ|morning
w 毎朝|まいあさ|every morning
w 朝ご飯|あさごはん|breakfast
w 昼|ひる|noon; daytime
w 昼ご飯|ひるごはん|lunch
w 夜|よる|night; evening
w 今夜|こんや|tonight
w 海|うみ|sea; ocean
w 海外|かいがい|overseas; abroad`,
];
