// 2D ARCADE FIGHT — Fighter endings (파이터별 엔딩 10종)
// 오프닝에서 게임 세상으로 떨어진 주인공이, 어떤 파이터로 싸웠는지에 따라 돌아가거나 남는다.
// 거리 그림은 opening.js 의 도구(OPENING.paint)를 함께 쓴다. 본 엔딩은 save.endings 에 남는다.
window.ENDINGS = (() => {
  const { FIGHTERS } = window.GAME_DATA;
  const AUDIO = window.AUDIO, I18N = window.I18N, LINES = window.BATTLE_LINES, OPENING = window.OPENING;
  const store = window.SAVE_STORE, save = store.get();
  const lang = () => (I18N ? I18N.getLang() : "ko");
  const pick = o => o[lang()] || o.ko;
  const T = (ko, en, ja, zh) => ({ ko, en, ja, zh });
  const seen = () => (save.endings && typeof save.endings === "object" ? save.endings : (save.endings = {}));

  const NAMES = {
    elder: T("마을 장로", "Village Elder", "村の長老", "村中长老"),
    oni: T("화염 오니", "Flame Oni", "炎鬼", "烈焰鬼王"),
    kid: T("동네 아이", "Neighborhood Kid", "近所の子", "邻家孩子")
  };
  const UI = {
    skip: T("건너뛰기", "SKIP", "スキップ", "跳过"),
    next: T("다음 ▶", "Next ▶", "次へ ▶", "下一步 ▶"),
    close: T("[SPACE / 클릭] 닫기 ▶", "[SPACE / Click] Close ▶", "[SPACE / クリック] 閉じる ▶", "[SPACE / 点击] 关闭 ▶"),
    gallery: T("엔딩 모음", "Endings", "エンディング集", "结局图鉴"),
    hint: T("스토리를 깬 뒤 마을에서 만나 보세요", "Clear the story, then visit the village", "ストーリークリア後、村で会おう", "通关剧情后去村里找他们"),
    home: T("돌아간다", "RETURNED HOME", "帰還", "回到现实"),
    stay: T("남는다", "STAYED", "残留", "留在这里"),
    both: T("두 세상을 오간다", "BETWEEN WORLDS", "二つの世界を行き来", "往返两个世界"),
    count: T("본 엔딩 {0} / {1}", "Endings seen {0} / {1}", "見たエンディング {0} / {1}", "已看结局 {0} / {1}"),
    dojo: T("불꽃 도장", "BLAZE DOJO", "炎の道場", "烈火道场"),
    coin: T("코인을 넣으세요", "INSERT COIN", "コインを入れてね", "请投币")
  };

  // 모든 파이터가 함께 보는 앞부분. who 가 없으면 내레이션, text 가 없으면 dur 초 동안 그림만 나온다
  const PROLOGUE = [
    { scene: "clear", text: T("화염 오니가 쓰러지자, 해를 삼켰던 일식이 천천히 걷혔다.", "The Flame Oni fell, and the eclipse that had swallowed the sun slowly lifted.", "炎鬼が倒れると、太陽を呑んでいた日食がゆっくりと明けていった。", "烈焰鬼王倒下，吞噬太阳的日食缓缓散去。") },
    { scene: "gate", who: "oni", text: T("네 세상에 번진 전쟁의 불도… 내 불씨에서 시작된 것이다. 이제 함께 꺼지겠지….", "The fires of war in your world... they spread from my embers. Now they die with me...", "お前の世界に広がった戦の火も… 我が火種から始まったもの。これで共に消えよう…。", "你那个世界的战火……也是由我的火种蔓延而起。如今，会随我一同熄灭……") },
    { scene: "choose", who: "elder", text: T("약속한 길이 열렸소. 저 빛 너머가 그대가 살던 세상이오. 돌아가겠소, 남겠소?", "The way home is open, as promised. Your world lies beyond that light. Will you go, or stay?", "約束の道が開けたぞ。あの光の向こうがお主の世界じゃ。帰るか、残るか?", "约定的路已经打开。那道光的另一边，就是你的世界。回去，还是留下？") }
  ];

  const LIST = {
    Default: {
      end: "home", title: T("다시, 평범한 하루", "Another Ordinary Day", "もう一度、いつもの一日", "又是平凡的一天"),
      beats: [
        { scene: "choose", who: "me", text: T("돌아갈게요. 평범한 하루가 얼마나 소중한지 이제 알았거든요.", "I'm going home. Now I know how precious an ordinary day is.", "帰ります。いつもの一日がどれだけ大切か、やっと分かったから。", "我要回去。现在我才明白，平凡的一天有多么珍贵。") },
        { scene: "through", dur: 1.9 },
        { scene: "home", text: T("눈을 뜨니 그날의 거리였다. 사이렌은 멎어 있었다.", "I opened my eyes on that same street. The sirens had gone quiet.", "目を開けると、あの日の街だった。サイレンは止んでいた。", "睁开眼，又是那天的街道。警报声已经停了。") },
        { scene: "home", who: "me", text: T("얼른 집에 가서 게임이나… 아니, 오늘은 조금 천천히 걸을까.", "Better hurry home and play a... no. Today I'll take my time.", "早く帰ってゲームでも… いや、今日は少しゆっくり歩こうかな。", "赶快回家打局游戏……不，今天就慢慢走吧。") },
        { scene: "spark", text: T("꼭 쥔 주먹 끝에서, 작은 픽셀 하나가 반짝였다.", "At the tip of a clenched fist, a single pixel sparkled.", "握った拳の先で、小さなドットがひとつ、きらりと光った。", "紧握的拳头上，一颗小小的像素闪了一下。") }
      ]
    },
    InkRonin: {
      end: "stay", title: T("다음 사람을 기다리며", "Waiting for the Next One", "次の誰かを待ちながら", "等待下一个人"),
      beats: [
        { scene: "choose", who: "me", text: T("나는 남겠소. 누군가는 이 문 앞을 지켜야 하지 않겠소.", "I shall stay. Someone must keep watch at this gate.", "拙者は残ろう。誰かがこの門を見守らねばなるまい。", "我留下。总得有人守在这扇门前。") },
        { scene: "close", dur: 1.9 },
        { scene: "years", text: T("벚꽃이 몇 번이나 피고 졌다. 사람들은 어느새 로닌을 장로라 불렀다.", "The cherry trees bloomed and faded, year after year. In time, people came to call the ronin Elder.", "桜が幾度も咲いては散った。いつしか人々は、浪人を長老と呼んでいた。", "樱花开了又谢，不知几度。不知何时起，人们称这位浪人为长老。") },
        { scene: "fallen", text: T("그러던 어느 날, 하늘에서 낯선 젊은이가 떨어졌다.", "Then one day, a young stranger fell from the sky.", "そんなある日、空から見知らぬ若者が落ちてきた。", "直到有一天，一个陌生的年轻人从天而降。") },
        { scene: "fallen", who: "me", text: T("이보시오. 젊은이, 이제 일어났소?", "Hey, you. Are you awake now, young one?", "これ、お主。若いの、目が覚めたか?", "喂。年轻人，你醒了吗？") }
      ]
    },
    CyberNinja: {
      end: "both", title: T("두 세상의 막차", "Last Train Between Worlds", "二つの世界の終電", "两个世界的末班车"),
      beats: [
        { scene: "choose", who: "me", text: T("돌아갈지, 남을지? 선택지가 틀렸어. 나라면 둘 다 고르지.", "Go or stay? Wrong question. I'll take both.", "帰るか、残るか? 選択肢が間違ってる。私なら両方だ。", "回去还是留下？选项错了。我两个都要。") },
        { scene: "dash", dur: 1.5 },
        { scene: "platform", text: T("매일 밤 자정, 네온 지하철에 노선도에 없는 열차가 들어온다.", "Every midnight, a train that's on no map pulls into the Neon Subway.", "毎晩零時、ネオン地下鉄に路線図にない列車がやって来る。", "每晚零点，霓虹地铁都会驶入一班线路图上没有的列车。") },
        { scene: "train", text: T("전하지 못한 편지와 안부를 싣고, 닌자는 두 세상 사이를 달린다.", "Carrying letters and words left unsaid, the ninja races between two worlds.", "届かなかった手紙と言葉を載せて、忍者は二つの世界の間を駆ける。", "载着未能送达的信与问候，忍者奔驰在两个世界之间。") },
        { scene: "train", who: "me", text: T("배송 완료. 예정보다 0.3초 빨랐어.", "Delivery complete. 0.3 seconds ahead of schedule.", "配達完了。予定より0.3秒早かったな。", "送达完毕。比预定快了0.3秒。") }
      ]
    },
    ShadowBrawler: {
      end: "home", title: T("도시의 그림자", "Shadow of the City", "街の影", "城市之影"),
      beats: [
        { scene: "choose", who: "me", text: T("돌아간다. 빛이 돌아온 곳에는 그림자도 필요한 법이지.", "I'm going back. Where light returns, there must be a shadow.", "帰る。光が戻った場所には、影も必要だからな。", "我回去。光明重返之处，也需要影子。") },
        { scene: "through", dur: 1.9 },
        { scene: "roof", text: T("다시 불이 켜진 도시. 그날 이후, 밤길에서 다치는 사람이 사라졌다.", "The city lights came back on. From that night, no one came to harm on its dark streets.", "再び灯りがともった街。その日から、夜道で傷つく人はいなくなった。", "城市重新亮起灯火。从那以后，再没有人在夜路上受伤。") },
        { scene: "roof", text: T("아무도 그 얼굴을 보지 못했다. 보랏빛 발톱 자국만 남아 있을 뿐.", "No one ever saw a face. Only violet claw marks remained.", "その顔を見た者はいない。紫の爪痕が残るだけ。", "没有人见过那张脸，只留下紫色的爪痕。") },
        { scene: "vanish", who: "me", text: T("안심하고 자라. 여긴 내 구역이다.", "Sleep easy. This is my turf.", "安心して眠れ。ここは俺の縄張りだ。", "安心睡吧。这里是我的地盘。") }
      ]
    },
    FrostKnight: {
      end: "stay", title: T("녹지 않는 문", "The Gate That Never Thaws", "溶けない門", "永不消融之门"),
      beats: [
        { scene: "choose", who: "me", text: T("이 문이 열려 있는 한, 불씨는 언제든 다시 넘어간다. 내가 봉하겠다.", "While this gate stands open, the embers may cross again. I shall seal it.", "この門が開いている限り、火種はまた越えていく。私が封じよう。", "只要这扇门还开着，火种随时会再次越界。由我来封印。") },
        { scene: "freeze", dur: 2.4 },
        { scene: "frozen", text: T("기사는 고향으로 가는 하나뿐인 문을 제 손으로 얼렸다.", "With their own hands, the knight froze the only way home.", "騎士は故郷へ続くただ一つの門を、自らの手で凍らせた。", "骑士亲手冰封了通往故乡的唯一一扇门。") },
        { scene: "frozen", text: T("얼음 너머로, 불이 꺼진 고향의 거리가 고요히 비쳤다.", "Through the ice, the streets of home lay quiet, their fires gone out.", "氷の向こうに、火の消えた故郷の街が静かに映っていた。", "透过冰层，战火熄灭的故乡街道静静映现。") },
        { scene: "frozen", who: "me", text: T("그대들의 평범한 하루를, 여기서 지키겠다.", "From here, I will guard your ordinary days.", "そなたらの何気ない一日を、ここから守ろう。", "你们平凡的每一天，就由我在此守护。") }
      ]
    },
    CrimsonStriker: {
      end: "home", title: T("불꽃 도장, 문 열다", "The Blaze Dojo Opens", "炎の道場、開く", "烈火道场，开张"),
      beats: [
        { scene: "choose", who: "me", text: T("당연히 돌아가야지! 무너진 건 다시 세우면 되잖아!", "Of course I'm going back! What's broken can be rebuilt!", "帰るに決まってる! 壊れたものは、また建てりゃいい!", "当然要回去！塌了的，再建起来就是！") },
        { scene: "through", dur: 1.9 },
        { scene: "ruin", text: T("거리는 무너져 있었다. 그래도 주먹 쥘 힘은 남아 있었다.", "The street lay in ruins. But there was still strength enough to make a fist.", "街は崩れていた。それでも、拳を握る力は残っていた。", "街道一片废墟。但握紧拳头的力气还在。") },
        { scene: "gym", text: T("봄이 오자, 새로 지은 거리에 작은 도장이 문을 열었다.", "When spring came, a small dojo opened on the rebuilt street.", "春が来て、建て直された街に小さな道場が開いた。", "春天到来，重建的街道上开了一家小小的道场。") },
        { scene: "gym", who: "me", text: T("목소리가 작다! 하나, 둘! 불타는 승룡!", "I can't hear you! One, two! Blazing uppercut!", "声が小さい! いち、に! 燃える昇り龍!", "声音太小！一、二！燃烧的升龙！") }
      ]
    },
    ThunderMonk: {
      end: "stay", title: T("구름 위의 종소리", "The Bell Above the Clouds", "雲の上の鐘の音", "云上钟声"),
      beats: [
        { scene: "choose", who: "me", text: T("이곳과 저곳을 가르는 것은 마음뿐이오. 나는 여기 앉겠소.", "Only the mind divides here from there. I shall sit right here.", "此処と彼処を隔てるのは心のみ。拙僧はここに座しましょう。", "分隔此处与彼处的，唯有人心。贫僧便坐在此处。") },
        { scene: "close", dur: 1.9 },
        { scene: "temple", text: T("구름 신전에는 아침마다 종이 울린다. 천둥처럼 깊고, 빗소리처럼 고요하게.", "Each morning a bell rings at the Sky Temple, deep as thunder and calm as rain.", "雲の神殿では毎朝鐘が鳴る。雷のように深く、雨音のように静かに。", "云之神殿每天清晨都会响起钟声，深沉如雷，宁静如雨。") },
        { scene: "echo", text: T("먼 도시의 누군가가 문득 걸음을 멈추고, 맑은 하늘을 올려다본다.", "In a distant city, someone stops walking and looks up at the clear sky.", "遠い街の誰かがふと足を止め、澄んだ空を見上げる。", "遥远的城市里，有人忽然停下脚步，仰望晴朗的天空。") },
        { scene: "temple", who: "me", text: T("들리시오? 그대는 이미 집에 있소.", "Do you hear it? You are already home.", "聞こえますかな? そなたはもう、家におられる。", "听见了吗？你早已在家中。") }
      ]
    },
    TideWrestler: {
      end: "stay", title: T("꺼지지 않는 등대", "The Light That Never Sleeps", "眠らない灯台", "不眠的灯塔"),
      beats: [
        { scene: "choose", who: "me", text: T("집은 그립지. 그래도 누군가는 이 바다에 불을 켜 둬야 하잖아?", "I do miss home. But someone has to keep a light on this sea, right?", "家は恋しいさ。でも、誰かがこの海に灯をともしておかないとな?", "家当然想念。可总得有人为这片海点着灯吧？") },
        { scene: "close", dur: 1.9 },
        { scene: "harbor", text: T("밤마다 항구의 등대가 켜진다. 길 잃은 배가 하나둘 불빛을 따라 들어온다.", "Every night the harbor light comes on, and one by one, lost ships follow it in.", "夜ごと港の灯台がともり、迷った船が一つ、また一つと灯を頼りに入ってくる。", "每到夜晚，港口的灯塔便会亮起，迷航的船一艘接一艘循光而来。") },
        { scene: "harbor", text: T("새로 온 사람은 누구나 모래판에서 한판을 하고, 따뜻한 국 한 그릇을 받는다.", "Every newcomer gets one bout in the sand, and one bowl of hot soup.", "新しく来た者は皆、砂の土俵で一番取り、温かい汁を一杯もらう。", "每个新来的人都会在沙场上比试一场，再喝上一碗热汤。") },
        { scene: "harbor", who: "me", text: T("어서 와! 넘어져도 괜찮아. 일어나는 법은 내가 알려 줄게!", "Welcome! It's fine to fall. I'll teach you how to get back up!", "よく来た! 転んでもいい。起き上がり方は俺が教えてやる!", "欢迎！摔倒也没关系，怎么站起来，我来教你！") }
      ]
    },
    MechaBoxer: {
      end: "home", title: T("코인을 넣어 주세요", "Insert Coin", "コインを入れてください", "请投入硬币"),
      beats: [
        { scene: "choose", who: "me", text: T("귀환 성공 확률 0.1%. …실행한다. 기다리는 사람이 있다.", "Chance of a safe return: 0.1%. ...Executing. Someone is waiting.", "帰還成功率0.1%。…実行する。待っている人がいる。", "成功返回概率0.1%。……执行。有人在等我。") },
        { scene: "through", dur: 1.9 },
        { scene: "cabinet", text: T("강철의 몸은 문을 다 넘지 못했다. 동네 게임방의 낡은 오락기가 저절로 켜졌다.", "The steel body could not fully cross. In a neighborhood arcade, an old cabinet switched itself on.", "鋼鉄の体は門を越えきれなかった。町のゲームセンターで、古い筐体がひとりでに点いた。", "钢铁之躯没能完全穿过那扇门。街角游戏厅里，一台旧街机自己亮了起来。") },
        { scene: "cabinet", who: "kid", text: T("어? 이 로봇, 방금 나한테 손 흔들었어!", "Huh? That robot just waved at me!", "あれ? このロボット、今ぼくに手を振ったよ!", "咦？这个机器人刚才朝我挥手了！") },
        { scene: "cabinet", who: "me", text: T("귀환 완료. 코인을 넣어 주십시오. 언제든 상대해 드립니다.", "Return complete. Please insert coin. Ready for you anytime.", "帰還完了。コインを入れてください。いつでもお相手します。", "返回完成。请投币。随时奉陪。") }
      ]
    },
    GoldenChamp: {
      end: "stay", title: T("두 세상 챔피언십", "Champion of Two Worlds", "二つの世界の選手権", "两个世界的冠军赛"),
      beats: [
        { scene: "choose", who: "me", text: T("챔피언이 링을 떠나는 거 봤어? 문은 열어 둬. 도전자가 와야 하니까!", "Ever seen a champ leave the ring? Keep that gate open. I need challengers!", "チャンピオンがリングを降りると思うか? 門は開けとけ。挑戦者が来るからな!", "你见过冠军离开擂台吗？门就开着吧，挑战者还要进来呢！") },
        { scene: "flex", dur: 1.6 },
        { scene: "arena", text: T("불타던 일식 도장은, 두 세상의 파이터가 모이는 경기장이 되었다.", "The burning Eclipse Dojo became an arena where fighters from both worlds gather.", "燃えていた日食道場は、二つの世界のファイターが集う闘技場になった。", "曾经燃烧的日食道场，成了两个世界的斗士齐聚的擂台。") },
        { scene: "arena", text: T("이제 주먹은 누군가를 다치게 하려고가 아니라, 함께 웃으려고 맞부딪친다.", "Now fists meet not to hurt, but to share a laugh.", "今や拳は誰かを傷つけるためではなく、共に笑うためにぶつかり合う。", "如今拳头相碰，不再为了伤害谁，而是为了一起欢笑。") },
        { scene: "arena", who: "me", text: T("자, 다음 도전자! 거기 화면 앞의 너 말이야!", "Now, next challenger! Yes, you, in front of the screen!", "さあ、次の挑戦者! そこの画面の前のお前だ!", "来，下一位挑战者！说的就是屏幕前的你！") }
      ]
    }
  };
  // 스토리 8장까지 끝냈을 때의 진짜 결말. 파이터별 결말 모음에는 세지 않는다
  const DAWN = {
    title: T("처음 맞는 아침", "The First Morning", "初めての朝", "第一个清晨"), tag: T("모두의 결말", "EVERYONE'S ENDING", "みんなの結末", "大家的结局"),
    sub: T("황혼 마을에 아침이 왔다", "Morning has come to Twilight Village", "黄昏の村に朝が来た", "黄昏村迎来了清晨"), no: T("진짜 결말", "TRUE ENDING", "真の結末", "真结局"),
    beats: [
      { scene: "dawnSky", text: T("검은 해에 금이 갔다. 그 틈으로, 아무도 본 적 없는 빛이 쏟아졌다.", "A crack ran across the black sun. Through it poured a light no one there had ever seen.", "黒い太陽にひびが入った。その隙間から、誰も見たことのない光があふれ出した。", "黑日裂开了一道缝。从那缝隙中，倾泻出谁也没见过的光。") },
      { scene: "dawnRise", text: T("노을에 멈춰 있던 마을에, 처음으로 해가 떠올랐다.", "Over a village frozen at dusk, the sun rose for the very first time.", "夕暮れのまま止まっていた村に、初めて日が昇った。", "在时间停在黄昏的村子里，太阳第一次升了起来。") },
      { scene: "dawnRise", who: "elder", text: T("혁, 보게. 자네가 그토록 기다리던 아침일세.", "Look, Hyuk. This is the morning you waited so long for.", "ヒョク、見てくれ。お前があれほど待っていた朝じゃ。", "赫，你看。这就是你苦苦等待的清晨啊。") },
      { scene: "dawnFriends", text: T("누구는 고향으로 돌아갔고, 누구는 남았다. 문은 이제 닫히지 않는다.", "Some went home. Some stayed. The gate will never close again.", "故郷へ帰った者もいれば、残った者もいる。門はもう閉じない。", "有人回了故乡，有人留了下来。那扇门再也不会关上。") },
      { scene: "dawnFriends", who: "me", text: T("또 올게요. 이번에는 떨어지지 않고, 걸어서요!", "I'll come again. And next time I'll walk, not fall!", "また来ます。今度は落ちずに、歩いて!", "我还会再来的。下次不是掉下来，是走着来！") },
      { scene: "dawnHome", text: T("집으로 가는 길, 아침 하늘에 작은 등불 하나가 떠 있었다.", "On the way home, one small lantern floated in the morning sky.", "帰り道、朝の空に小さな灯籠が一つ浮かんでいた。", "回家的路上，清晨的天空中飘着一盏小小的灯笼。") },
      { scene: "dawnHome", who: "me", text: T("…우리 집에서도 보이네.", "...You really can see it from my home.", "…ぼくの家からも、見えるんだ。", "……从我家也能看见呢。") }
    ]
  };
  const ORDER = FIGHTERS.map(f => f.id).filter(id => LIST[id]);

  // ---- DOM -----------------------------------------------------------------
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
  const wrap = document.getElementById("game-wrap");
  const cv = el("canvas"), who = el("div", { id: "ed-who" }), txt = el("div", { id: "ed-text" }), next = el("div", { id: "ed-next" });
  const box = el("div", { id: "ed-box", className: "px-win" }, who, txt, next);
  const cTag = el("div", { id: "ed-tag" }), cNo = el("div", { id: "ed-no" }), cTitle = el("div", { id: "ed-title" }), cCount = el("div", { id: "ed-count" }), cClose = el("div", { id: "ed-close" });
  const card = el("div", { id: "ed-card" }, cNo, cTitle, cTag, cCount, cClose);
  const skipBtn = el("button", { id: "ed-skip", type: "button", className: "px-btn" });
  const root = el("div", { id: "ending" }, cv, box, card, skipBtn);
  const gTitle = el("span"), gCount = el("span", { id: "eg-count" }), gX = el("button", { type: "button", className: "px-close", textContent: "X" }), grid = el("div", { id: "eg-grid" });
  const gallery = el("div", { id: "ending-gallery" }, el("div", { id: "eg-modal", className: "px-win" }, el("div", { className: "px-titlebar" }, gTitle, gCount, gX), grid));
  wrap.append(root, gallery);
  const g = cv.getContext("2d");

  const H = 216, GY = 158, FY = GY + 4;
  let W = 384;
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    W = Math.max(160, Math.min(520, Math.round(H * w / h)));
    cv.width = W; cv.height = H;
    const s = Math.min(w / W, h / H);
    cv.style.width = `${Math.ceil(W * s)}px`; cv.style.height = `${Math.ceil(H * s)}px`;
  }
  window.addEventListener("resize", () => { if (active) resize(); });

  // ---- Images --------------------------------------------------------------
  const IMG = {};
  const image = src => { if (!IMG[src]) { IMG[src] = new Image(); IMG[src].src = src; } return IMG[src]; };
  const ready = i => i && i.complete && i.naturalWidth > 0;
  const sheet = id => image(FIGHTERS.find(f => f.id === id).sheet);
  const ONI = "assets/fighters/sheet_oni.png", ELDER = "assets/story/sheet_elder.png", DAILY = "assets/story/hero_daily.png", KIDS = "assets/story/kids.png";
  const ECLIPSE = "assets/fighters/sheet_hidden_boss.png", SHADOW = "assets/fighters/sheet_shadowself.png", KID = "assets/story/sheet_kid.png";
  const STAGE_OF = { InkRonin: "MidnightStreet", CyberNinja: "NeonSubway", ShadowBrawler: "RooftopRain", ThunderMonk: "SkyTemple", TideWrestler: "MoonlitHarbor" };
  const stageSrc = id => `assets/stages/${id}.png`;
  function load(id) {
    OPENING.load();
    [ONI, ELDER, DAILY, stageSrc("EclipseDojo"), stageSrc("MidnightStreet")].forEach(image);
    if (STAGE_OF[id]) image(stageSrc(STAGE_OF[id]));
    if (id === "CrimsonStriker") image(KIDS);
    if (id === "GoldenChamp") ORDER.forEach(sheet); else sheet(id);
  }

  // ---- Drawing helpers -----------------------------------------------------
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const flash = a => (save.hitFlash === false ? a * 0.3 : a);
  // 발끝이 (x, y)에 오도록 한 칸을 그린다
  function sprite(img, cell, col, row, x, y, { flip, rot, scale = 1, alpha = 1 } = {}) {
    if (!ready(img)) return;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(Math.round(x), Math.round(y - 58 * scale));
    if (rot) g.rotate(rot);
    if (flip) g.scale(-1, 1);
    const s = Math.round(128 * scale);
    g.drawImage(img, col * cell, row * cell, cell, cell, -s / 2, -s / 2, s, s);
    g.restore();
  }
  const hero = (col, row, x, y, o) => sprite(sheet(fighter), 256, col, row, x, y, o);
  const daily = (f, x, y, o) => sprite(image(DAILY), 128, f, 0, x, y, o);
  const shadow = (x, w, y = FY + 1) => { g.fillStyle = "rgba(10,6,20,0.38)"; g.beginPath(); g.ellipse(Math.round(x), y, w, 4, 0, 0, 7); g.fill(); };
  const idle = (t, k = 1.6) => Math.floor(t * k) % 2;
  // 배경 그림의 가운데를 화면에 맞춘다. pan 은 원본 픽셀 단위로 옆으로 민 거리
  function stage(id, pan = 0) {
    const im = image(stageSrc(id));
    if (!ready(im)) { R(0, 0, W, H, "#241A38"); return; }
    const sw = Math.min(1536, 640 * W / H);
    g.drawImage(im, clamp((1536 - sw) / 2 + pan, 0, 1536 - sw), 0, sw, 640, 0, 0, W, H);
  }
  const city = (cam, war) => OPENING.paint(g, W, a => a.street(cam, war));
  const fire = (x, y, s, t) => OPENING.paint(g, W, a => a.fire(x, y, s, t));
  function drift(t, n, cols, up, size = 2) { // 꽃잎, 눈, 불티
    for (let i = 0; i < n; i++) {
      const k = (t * (0.07 + rnd(i) * 0.08) + rnd(i * 3)) % 1, x = (rnd(i * 5) * W + t * 12 + Math.sin(t + i) * 10) % (W + 8);
      R(x, up ? H - k * H : k * H, size, size, cols[i % cols.length]);
    }
  }
  const fadeIn = (t, d = 0.5, c = "5,3,10") => { if (t < d) R(0, 0, W, H, `rgba(${c},${1 - t / d})`); };
  function label(s, x, y, c, size = 11) { g.font = `${size}px Galmuri11, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); }

  // 일식 도장. k: 0 일식 → 1 해가 돌아온 하늘
  function dojo(t, k) {
    stage("EclipseDojo");
    const s = H / 640, sw = Math.min(1536, 640 * W / H), sx = (860 - (1536 - sw) / 2) * s, sy = 84 * s;
    g.save();
    g.globalCompositeOperation = "soft-light"; R(0, 0, W, H, `rgba(255,214,150,${0.75 * k})`);
    g.globalCompositeOperation = "source-over";
    for (const [r, c] of [[66, 0.10], [48, 0.16], [34, 0.28]]) { g.fillStyle = `rgba(255,214,130,${c * k})`; g.beginPath(); g.arc(sx, sy, r + Math.sin(t * 2) * 1.5, 0, 7); g.fill(); }
    // 달이 비켜나며 해가 드러난다
    if (k > 0) { g.beginPath(); g.arc(sx, sy, 26, 0, 7); g.clip(); R(sx - 27, sy - 27, 54, 54, "#FFF3C4"); g.fillStyle = "#1A0A12"; g.beginPath(); g.arc(sx - k * 58, sy + k * 8, 27, 0, 7); g.fill(); }
    g.restore();
  }
  // 빛의 문. 안쪽에 고향 거리가 보인다
  function portal(x, t, open, { war = 0, ice = 0 } = {}) {
    if (open <= 0.01) return;
    const rx = 30 * open, ry = 50 * Math.min(1, open * 1.2), y = GY - 46;
    g.save();
    for (let i = 3; i > 0; i--) { g.fillStyle = ice > 0.5 ? `rgba(150,225,255,${0.09 * i})` : `rgba(120,215,255,${0.09 * i})`; g.beginPath(); g.ellipse(x, y, rx + 15 - i * 3, ry + 15 - i * 3, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip();
    g.translate(Math.round(x - W * 0.5), 0);
    city(120 + t * (ice ? 0 : 6), false);
    if (war > 0) { g.globalAlpha = war; city(120 + t * 6, true); g.globalAlpha = 1; }
    g.translate(-Math.round(x - W * 0.5), 0);
    if (ice > 0) {
      R(x - 40, y - 56 + 112 * (1 - ice), 80, 112 * ice, "rgba(140,215,250,0.45)");
      for (let i = 0; i < 9; i++) if (rnd(i) < ice) { g.fillStyle = i % 2 ? "rgba(235,250,255,0.55)" : "rgba(90,180,230,0.45)"; const a = x - 34 + rnd(i * 7) * 60, b = y - 48 + rnd(i * 3) * 84; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 5, b + 3); g.lineTo(a - 8, b + 30); g.fill(); }
    }
    g.restore();
    const cols = ice > 0.5 ? ["#E8FAFF", "#8FDCFF", "#5FB8E8"] : ["#FFF7D8", "#46CDEB", "#FF56B4", "#FFC23D"];
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * 6.283 + (ice ? 0 : t * 0.7), s = 2 + (i % 3 === 0 ? 1 : 0);
      R(x + Math.cos(a) * rx - 1, y + Math.sin(a) * ry - 1, s, s, cols[i % cols.length]);
    }
    if (ice > 0) for (let i = 0; i < 12; i++) { // 문턱의 얼음 기둥
      const h = (10 + rnd(i * 4) * 26) * ice, a = x - 42 + i * 7.6;
      g.fillStyle = i % 2 ? "#BFEBFF" : "#7CC8EE"; g.beginPath(); g.moveTo(a - 5, GY + 8); g.lineTo(a + (rnd(i) - 0.5) * 6, GY + 8 - h); g.lineTo(a + 5, GY + 8); g.fill();
    }
  }
  const spread = () => Math.min(92, W * 0.29);
  const heroGateX = () => W / 2 - spread();

  // ---- Scenes (t = 장면이 시작된 뒤 흐른 시간) ------------------------------
  const SCENES = {
    clear(t) {
      dojo(t, clamp((t - 0.6) / 2.6, 0, 1));
      const x = heroGateX(), ox = W / 2 + spread() * 0.8;
      shadow(x, 26); shadow(ox, 40);
      sprite(image(ONI), 256, 3, 1, ox, FY + 30, { flip: true, rot: 1.45 });
      hero(idle(t), 0, x, FY);
      drift(t, 26, ["#FFB03A", "#F0572B"], true);
      fadeIn(t, 0.7);
    },
    gate(t) {
      dojo(t, 1);
      const x = heroGateX(), ox = W / 2 + spread() * 0.8, a = 1 - clamp((t - 2.2) / 2.4, 0, 1);
      portal(W / 2, t, clamp(t / 0.8, 0, 1), { war: 1 - clamp((t - 1.6) / 2.6, 0, 1) });
      if (a > 0) { shadow(ox, 40 * a); sprite(image(ONI), 256, 3, 1, ox, FY + 30, { flip: true, rot: 1.45, alpha: a }); }
      for (let i = 0; i < 22 * (1 - a); i++) { const k = (t * 0.5 + rnd(i)) % 1; R(ox - 40 + rnd(i * 3) * 80, FY - k * 90, 2, 2, i % 2 ? "#FFB03A" : "#F0572B"); }
      shadow(x, 26); hero(idle(t), 0, x, FY);
    },
    choose(t) {
      dojo(t, 1); portal(W / 2, t, 1);
      const x = heroGateX(), ex = W / 2 + spread();
      shadow(x, 26); shadow(ex, 24);
      sprite(image(ELDER), 256, idle(t, 1.3), 0, ex, FY, { flip: true });
      hero(idle(t), 0, x, FY);
    },
    through(t) {
      dojo(t, 1); portal(W / 2, t, 1 + clamp((t - 1) / 0.8, 0, 1) * 0.5);
      const k = clamp(t / 1.15, 0, 1), x = heroGateX() + (W / 2 - heroGateX()) * k;
      if (k < 1) shadow(x, 26);
      hero(2 + Math.floor(t * 7) % 2, 0, x, FY - k * 6, { scale: 1 - k * 0.25, alpha: 1 - clamp((t - 1) / 0.3, 0, 1) });
      R(0, 0, W, H, `rgba(255,250,235,${flash(clamp((t - 1.05) / 0.75, 0, 1))})`);
    },
    close(t) {
      dojo(t, 1); portal(W / 2, t, 1 - clamp((t - 0.35) / 1.1, 0, 1));
      const x = heroGateX(); shadow(x, 26); hero(idle(t), 0, x, FY);
      if (t > 1.3) for (let i = 0; i < 14; i++) { const k = (t - 1.3) / 0.6, a = i * 0.45; R(W / 2 + Math.cos(a) * 46 * k, GY - 46 + Math.sin(a) * 46 * k, 2, 2, i % 2 ? "#46CDEB" : "#FFF7D8"); }
    },
    dash(t) {
      dojo(t, 1); portal(W / 2, t, 1);
      const k = clamp((t - 0.35) / 0.3, 0, 1), x0 = heroGateX();
      if (t < 0.35) { shadow(x0, 26); hero(1, 1, x0, FY); }
      else for (let i = 0; i < 5; i++) { const u = k - i * 0.14; if (u >= 0 && k < 1) hero(0, 1, x0 + (W / 2 - x0) * u, FY - Math.sin(u * 3.1) * 16, { alpha: 0.9 - i * 0.18 }); }
      if (t > 0.65 && t < 0.95) R(W / 2 - 80, GY - 47, 160 * (1 - (t - 0.65) / 0.3), 3, "#FFFFFF");
      R(0, 0, W, H, `rgba(6,4,16,${clamp((t - 1) / 0.45, 0, 1)})`);
    },
    flex(t) {
      dojo(t, 1); portal(W / 2, t, 1);
      const x = heroGateX(); shadow(x, 26); hero(t < 0.4 ? 1 : 2, 1, x, FY);
      if (t > 0.4) for (let i = 0; i < 18; i++) { const k = clamp((t - 0.4) / 0.9, 0, 1), a = i * 0.35; R(x + 40 + Math.cos(a) * 60 * k, GY - 60 + Math.sin(a) * 50 * k + 30 * k * k, 2, 2, ["#FFC23D", "#FFF7D8"][i % 2]); }
    },

    // 기본 파이터
    home(t) {
      city(40 + t * 34, false);
      const x = Math.round(W * 0.42);
      shadow(x, 11); PUPPET.draw(g, "me", "walk", t * 34, x, FY);
      fadeIn(t, 0.9, "255,250,235");
    },
    spark(t) {
      city(streetCam, false);
      const x = Math.round(W * 0.42); shadow(x, 11); PUPPET.draw(g, "me", "hands", t, x, FY);
      const s = Math.max(0, Math.sin(t * 2.4)), px = x + 15, py = FY - 36;
      R(px - 1, py - 1, 4, 4, "#FFF7D8");
      if (s > 0) { const l = Math.round(s * 11); R(px, py - l, 2, l * 2 + 2, "#46CDEB"); R(px - l, py, l * 2 + 2, 2, "#46CDEB"); R(px - 1, py - 1, 4, 4, "#FFFFFF"); }
      for (let i = 0; i < 7; i++) { const k = (t * 0.5 + i / 7) % 1; R(px + Math.sin(i * 9) * 16 * k, py - k * 46, 2, 2, ["#46CDEB", "#FF56B4", "#FFC23D"][i % 3]); }
    },
    // 먹물 로닌
    years(t) {
      stage("MidnightStreet");
      const season = ["rgba(255,170,190,0.12)", "rgba(60,150,110,0.20)", "rgba(230,110,30,0.22)", "rgba(170,205,255,0.32)"], u = t / 1.5, i = Math.floor(u), k = clamp((u - i) * 3 - 2, 0, 1);
      g.globalAlpha = 1 - k; R(0, 0, W, H, season[i % 4]); g.globalAlpha = k; R(0, 0, W, H, season[(i + 1) % 4]); g.globalAlpha = 1;
      drift(t, 30, [["#FFB7D0", "#FF8FB4"], ["#9BE08A", "#5FBF7A"], ["#FFB03A", "#E8682B"], ["#FFFFFF", "#DCEBFF"]][i % 4], false);
      shadow(W / 2, 26); hero(0, 0, W / 2, FY);
      fadeIn(t);
    },
    fallen(t) {
      stage("MidnightStreet");
      drift(t, 18, ["#FFB7D0", "#FF8FB4"], false);
      const x = W / 2 - spread() * 0.55, rx = W / 2 + spread() * 0.75, k = clamp(t / 0.55, 0, 1);
      shadow(rx, 24); hero(idle(t, 1.3), 0, rx, FY, { flip: true });
      shadow(x, 38 * k);
      const hop = t > 0.55 && t < 0.85 ? Math.sin((t - 0.55) / 0.3 * 3.14) * 9 : 0;
      daily(2, x, FY + 24 - (1 - k * k) * 190 - hop, { rot: -1.5 - (1 - k) * 3 });
      if (t > 0.55 && t < 1.1) for (let i = 0; i < 10; i++) { const p = (t - 0.55) / 0.55; R(x + (i - 5) * 9 * (0.5 + p), FY - 2 - rnd(i) * 14 * p, 3, 3, `rgba(255,240,215,${1 - p})`); }
    },
    // 사이버 닌자
    platform(t) {
      stage("NeonSubway", -120);
      const p = 0.10 + 0.07 * Math.sin(t * 3); R(0, 0, W, H, `rgba(70,205,235,${p})`);
      const x = W * 0.5; shadow(x, 26); hero(0, 0, x, FY + 6);
      label("00:00", W * 0.5, 22, idle(t, 2) ? "#FF56B4" : "#46CDEB", 22);
      fadeIn(t);
    },
    train(t) {
      const seam = W * (0.5 + Math.sin(t * 0.7) * 0.32);
      g.save(); g.beginPath(); g.rect(0, 0, seam, H); g.clip(); city(t * 330, false); R(0, 0, W, H, "rgba(20,16,70,0.35)"); g.restore();
      g.save(); g.beginPath(); g.rect(seam, 0, W - seam, H); g.clip();
      const im = image(stageSrc("MidnightStreet"));
      if (ready(im)) { const w = 518, o = (t * 230) % (w * 2); for (let i = 0; i < 4; i++) { g.save(); g.translate(Math.round(i * w - o), 0); if (i % 2) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(im, 0, 0, w + 1, H); g.restore(); } }
      g.restore();
      for (let y = 0; y < H; y += 6) R(seam + (rnd(y + Math.floor(t * 14)) - 0.5) * 10, y, 3, 6, ["#46CDEB", "#FF56B4", "#FFF7D8"][(y / 6) % 3]);
      for (let i = 0; i < 16; i++) { const x = W - ((t * 520 + i * 97) % (W + 80)); R(x, rnd(i) * 120, 34, 1, "rgba(255,255,255,0.35)"); }
      // 열차 지붕
      const b = Math.sin(t * 22) > 0.4 ? 1 : 0, y = FY + b;
      R(0, y, W, H - y, "#2A2450"); R(0, y, W, 3, "#7A6CC0"); R(0, y + 3, W, 3, "#46CDEB"); R(0, y + 8, W, 2, "#15112E");
      for (let i = -1; i < W / 46 + 1; i++) { R(i * 46 + 8, y + 16, 30, 20, "#15112E"); R(i * 46 + 10, y + 18, 26, 16, "#FFD98A"); R(i * 46 + 10, y + 18, 26, 3, "#FFF0C0"); }
      const f = 2 + Math.floor(t * 9) % 2;
      hero(f, 0, W * 0.44 - 14, y + 1, { alpha: 0.25 }); hero(f, 0, W * 0.44 - 7, y + 1, { alpha: 0.45 }); hero(f, 0, W * 0.44, y + 1);
      fadeIn(t);
    },
    // 그림자 격투가
    roof(t) { rooftop(t, 1); fadeIn(t, 0.9, "255,250,235"); },
    vanish(t) { rooftop(t, 1 - clamp((t - 2.0) / 1.2, 0, 1)); },
    // 서리 기사
    freeze(t) {
      dojo(t, 1); const k = clamp((t - 0.55) / 1.3, 0, 1);
      portal(W / 2, t, 1, { ice: k });
      const x = heroGateX(); shadow(x, 28); hero(t < 0.4 ? 1 : (t < 1.1 ? 2 : 0), t < 1.1 ? 1 : 0, x, FY);
      if (t > 0.4 && t < 0.62) R(0, 0, W, H, `rgba(220,245,255,${flash(0.8 - (t - 0.4) * 3.6)})`);
      R(0, 0, W, H, `rgba(90,150,230,${0.22 * k})`); drift(t, 30 * k, ["#FFFFFF", "#CFEFFF"], false);
    },
    frozen(t) {
      dojo(t, 1); R(0, 0, W, H, "rgba(40,80,170,0.34)");
      portal(W / 2, 3, 1, { ice: 1 });
      const x = heroGateX(); shadow(x, 28); hero(idle(t, 0.9), 0, x, FY, { flip: true });
      R(0, FY + 6, W, 4, "rgba(230,245,255,0.55)");
      drift(t, 46, ["#FFFFFF", "#CFEFFF", "#A9DCFF"], false);
    },
    // 크림슨 스트라이커
    ruin(t) {
      city(140, true); R(0, 0, W, H, "rgba(70,90,150,0.34)");
      for (let i = 0; i < 9; i++) { const x = rnd(i * 5) * W, s = 8 + rnd(i) * 14; R(x, FY + 2 - s * 0.6, s, s * 0.6, i % 2 ? "#40303E" : "#54402F"); R(x, FY + 2 - s * 0.6, s, 2, "#8A7078"); }
      const x = W * 0.45; shadow(x, 26); hero(t < 1.8 ? idle(t) : 1, t < 1.8 ? 0 : 1, x, FY);
      if (t > 1.8) fire(x + 26, FY - 56, 5, t);
      fadeIn(t, 0.9, "255,250,235");
    },
    gym(t) {
      city(236, false);
      const bw = Math.min(120, W * 0.5), bx = W / 2 - bw / 2;
      R(bx - 3, 26, bw + 6, 26, "#3A1A14"); R(bx, 29, bw, 20, "#C2331F"); R(bx, 29, bw, 2, "#FF8A5A"); label(pick(UI.dojo), W / 2, 40, "#FFF4DC");
      const beat = (t * 0.9) % 1, up = beat < 0.35, x = W / 2 - spread() * 1.05, n = W < 240 ? 2 : 3;
      shadow(x, 26); hero(up ? 2 : 1, 1, x, FY - (up ? 8 : 0));
      for (let i = 0; i < n; i++) { const kx = W / 2 + (i - (n - 2) * 0.35) * Math.min(56, W * 0.17), hop = up ? Math.sin(beat / 0.35 * 3.14) * 9 : 0; shadow(kx, 16); sprite(image(KIDS), 128, up ? 1 : 0, i, kx, FY - hop, { flip: true, scale: 0.62 }); }
      drift(t, 14, ["#FFB7D0", "#FFE0EC"], false);
      fadeIn(t);
    },
    // 해일 장사
    harbor(t) {
      stage("MoonlitHarbor");
      const p = 0.5 + 0.5 * Math.sin(t * 1.4), x = W / 2 - spread() * 0.5;
      R(0, 0, W, H, `rgba(255,236,170,${0.05 + 0.07 * p})`); // 등대 불빛이 훑고 지나간다
      for (let i = 0; i < 16; i++) { const k = (t * 0.12 + rnd(i)) % 1; R(rnd(i * 5) * W + Math.sin(t + i) * 8, GY - 4 - rnd(i * 3) * 26, 8 * (1 - k) + 2, 1, `rgba(190,246,238,${0.7 * (1 - k)})`); }
      const d = W / 2 + spread() * 0.7;
      shadow(d, 24); daily(0, d, FY, { flip: true });
      shadow(x, 28); hero(idle(t, 1.1), 0, x, FY);
      fadeIn(t);
    },
    // 번개 승려
    temple(t) {
      stage("SkyTemple");
      const bx = W / 2 + spread() * 0.72, k = (t * 0.42) % 1, sw = Math.sin(t * 2.6) * 2 * (1 - k), x = W / 2 - spread() * 0.6;
      R(bx - 34, 44, 68, 5, "#5A2A22"); R(bx - 38, 40, 76, 5, "#8E3B2B"); R(bx - 32, 48, 5, FY - 46, "#6E3226"); R(bx + 27, 48, 5, FY - 46, "#6E3226");
      R(bx - 1, 49, 3, 12, "#2B2020");
      for (const [y, w, c] of [[60, 16, "#C99A3A"], [66, 26, "#B8862E"], [76, 30, "#A87626"], [92, 34, "#8E601E"], [98, 40, "#D9AE4E"]]) R(bx - w / 2 + sw, y, w, y === 98 ? 5 : 16, c);
      R(bx - 11 + sw, 68, 3, 26, "#F2D480");
      g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const u = k - i * 0.13; if (u > 0) { g.strokeStyle = `rgba(255,236,160,${0.75 * (1 - u)})`; g.beginPath(); g.arc(bx, 84, 20 + u * 170, 0, 7); g.stroke(); } }
      shadow(x, 24); hero(idle(t, 0.8), 0, x, FY - 6 + Math.sin(t * 1.5) * 3);
      fadeIn(t);
    },
    echo(t) {
      city(420, false);
      const x = Math.round(W * 0.42); shadow(x, 11); PUPPET.draw(g, "me", "up", t, x, FY);
      g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const u = (t * 0.3 + i / 4) % 1; g.strokeStyle = `rgba(255,244,200,${0.6 * (1 - u)})`; g.beginPath(); g.arc(W * 0.68, 20, 10 + u * 190, 0, 7); g.stroke(); }
      fadeIn(t);
    },
    // 메카 복서
    cabinet(t) {
      R(0, 0, W, H, "#14102A");
      for (let i = 0; i < W / 16 + 1; i++) for (let j = 0; j < 4; j++) R(i * 16, FY - 6 + j * 16, 15, 15, (i + j) % 2 ? "#221B42" : "#2B2350");
      for (const [dx, c] of [[-150, "#FF56B4"], [-96, "#3DBE7A"], [128, "#FFC23D"], [182, "#B67CFF"]]) { const x = W / 2 + dx; R(x - 22, 58, 44, 102, "#0E0B1E"); R(x - 18, 66, 36, 9, c); R(x - 15, 82, 30, 24, "#070510"); }
      const x = W / 2 + 22, on = t > 0.9 || (t > 0.4 && idle(t, 18));
      R(x - 48, 8, 96, 154, "#1B5F8E"); R(x - 48, 8, 4, 154, "#46CDEB"); R(x + 40, 8, 8, 154, "#123F60");
      R(x - 42, 13, 84, 17, on ? "#FFC23D" : "#5A4218"); label("ARCADE FIGHT", x, 22, on ? "#5A1A0A" : "#2A1A08");
      R(x - 42, 34, 84, 78, "#070510");
      R(x - 46, 112, 92, 13, "#E8364F"); R(x - 46, 112, 92, 2, "#FF8A9A"); R(x - 30, 106, 3, 9, "#FFF4DC"); R(x - 32, 102, 7, 6, "#1A0A12");
      ["#FFC23D", "#3DBE7A", "#46CDEB"].forEach((c, i) => R(x - 6 + i * 12, 115, 7, 5, c));
      R(x - 14, 134, 28, 18, "#0E2E48"); R(x - 1, 138, 2, 8, "#FFC23D");
      if (on) {
        g.save(); g.beginPath(); g.rect(x - 38, 38, 76, 70); g.clip();
        R(x - 38, 38, 76, 70, "#2A2A78"); for (let i = 0; i < 4; i++) R(x - 38, 78 + i * 8, 76, 4, ["#4A3FB0", "#7A4FC0", "#C04F9A", "#F0805A"][i]);
        const wave = Math.floor(t * 3) % 2; hero(wave ? 0 : 1, wave ? 0 : 0, x, 103, { scale: 0.5 });
        if (idle(t, 1.6)) label(pick(UI.coin), x, 46, "#FFF4DC", 11);
        for (let y = 38; y < 108; y += 2) R(x - 38, y, 76, 1, "rgba(0,0,0,0.22)");
        g.restore();
        g.fillStyle = "rgba(90,130,255,0.10)"; g.beginPath(); g.moveTo(x - 38, 108); g.lineTo(x + 38, 108); g.lineTo(x + 80, H); g.lineTo(x - 110, H); g.fill();
      }
      const kx = x - 78; shadow(kx, 16, FY + 7); daily(t > 1.4 && t < 3 ? 2 : 0, kx, FY + 6, { scale: 0.68 });
      fadeIn(t, 0.9, "255,250,235");
    },
    // 골든 챔피언
    arena(t) {
      dojo(t, 1);
      for (const s of [-1, 1]) { g.fillStyle = "rgba(255,240,180,0.13)"; const a = W / 2 + s * W * 0.42, b = W / 2 + Math.sin(t * 0.9 + s) * 24; g.beginPath(); g.moveTo(a - 4, 0); g.lineTo(a + 4, 0); g.lineTo(b + 34, FY); g.lineTo(b - 34, FY); g.fill(); }
      const others = ORDER.filter(id => id !== "GoldenChamp"), n = W < 240 ? 2 : W < 330 ? 4 : 8;
      others.slice(0, n).forEach((id, i) => { const s = i % 2 ? 1 : -1, x = W / 2 + s * (62 + Math.floor(i / 2) * (W / 2 - 70) / Math.max(1, n / 2 - 0.4)), hop = Math.max(0, Math.sin(t * 5 + i * 1.7)) * 4; shadow(x, 17); sprite(sheet(id), 256, idle(t + i * 0.3), 0, x, FY - hop, { flip: s > 0, scale: 0.66 }); });
      R(W / 2 - 40, FY - 8, 80, 18, "#B8691A"); R(W / 2 - 40, FY - 8, 80, 3, "#FFE9A8"); label("1", W / 2, FY + 2, "#FFF4DC");
      const pose = Math.floor(t * 1.2) % 3; hero(pose === 2 ? 2 : pose, pose === 2 ? 1 : 0, W / 2, FY - 8);
      drift(t * 1.8, 40, ["#FFC23D", "#E8364F", "#46CDEB", "#3DBE7A", "#FFF4DC"], false);
      fadeIn(t);
    },

    // 진짜 결말
    dawnSky(t) {
      dojo(t, clamp((t - 1.2) / 2.6, 0, 1));
      const x = heroGateX(), bx = W / 2 + spread() * 0.7, k = clamp((t - 0.8) / 2.8, 0, 1);
      if (k < 1) { shadow(bx, 36 * (1 - k)); sprite(image(ECLIPSE), 256, 3, 1, bx, FY - k * 10, { flip: true, scale: 1.25, alpha: 1 - k }); }
      for (let i = 0; i < 46; i++) { const u = clamp(k * 1.5 - rnd(i) * 0.5, 0, 1); if (u > 0 && u < 1) R(bx - 40 + rnd(i * 3) * 80 + u * 20, FY - 10 - rnd(i * 7) * 110 - u * 70, 3, 3, i % 3 ? "#B67CFF" : "#FFE9B0"); }
      for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.34 + Math.sin(t * 0.4) * 0.05, sx = W * 0.6; g.fillStyle = `rgba(255,236,176,${0.11 * k})`; g.beginPath(); g.moveTo(sx, 26); g.lineTo(sx + Math.cos(a) * 420, 26 + Math.sin(a) * 420); g.lineTo(sx + Math.cos(a + 0.13) * 420, 26 + Math.sin(a + 0.13) * 420); g.fill(); }
      shadow(x, 26); hero(idle(t), 0, x, FY);
      shadow(x - 34, 24); sprite(image(SHADOW), 256, idle(t + 0.3), 0, x - 34, FY, { alpha: 1 - 0.55 * k });
      fadeIn(t, 0.7);
    },
    dawnRise(t) {
      stage("MidnightStreetDark");
      const k = clamp((t - 0.5) / 3.6, 0, 1);
      g.globalAlpha = k; stage("MidnightStreetDawn"); g.globalAlpha = 1;
      const s = H / 640, r = g.createRadialGradient(W / 2, 168 * s, 4, W / 2, 168 * s, 150);
      r.addColorStop(0, `rgba(255,240,190,${0.55 * k})`); r.addColorStop(1, "rgba(255,220,150,0)"); g.fillStyle = r; g.fillRect(0, 0, W, H);
      crowd(t, false);
      fadeIn(t, 0.6);
    },
    dawnFriends(t) { stage("MidnightStreetDawn"); crowd(t, true); drift(t, 26, ["#FFD3E0", "#FFB7D0", "#FFFFFF"], false); fadeIn(t, 0.5, "255,250,235"); },
    dawnHome(t) {
      const cam = 200 + Math.min(t, 5) * 20; city(cam, false); R(0, 0, W, H, "rgba(255,226,170,0.16)");
      const x = W * 0.38; shadow(x, 11); PUPPET.draw(g, "me", t < 5 ? "walk" : "up", t, x, FY);
      const lx = W * 0.68 + Math.sin(t * 0.8) * 6, ly = 54 - Math.min(18, t * 2) + Math.sin(t * 1.7) * 3, r = g.createRadialGradient(lx, ly, 1, lx, ly, 34);
      r.addColorStop(0, "rgba(255,210,110,0.75)"); r.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = r; g.fillRect(lx - 34, ly - 34, 68, 68);
      R(lx - 5, ly - 8, 10, 2, "#3A1A12"); R(lx - 6, ly - 6, 12, 11, "#E8503A"); R(lx - 3, ly - 4, 6, 7, "#FFE49A"); R(lx - 5, ly + 5, 10, 2, "#3A1A12");
      fadeIn(t, 0.8, "255,250,235");
    },

    // 마지막 화면
    card(t) {
      const c = FIGHTERS.find(f => f.id === fighter).vfx;
      R(0, 0, W, H, "#0A0716");
      for (let i = 0; i < 40; i++) { const k = (t * 0.05 * (1 + rnd(i)) + rnd(i * 3)) % 1; R(rnd(i * 7) * W, H - k * H, 1 + i % 2, 1 + i % 2, i % 3 ? "rgba(255,244,220,0.35)" : c); }
      const x = W < 260 ? W / 2 : W * 0.25, y = W < 260 ? 196 : 184, a = clamp(t / 0.6, 0, 1);
      g.globalAlpha = 0.16; for (const r of [62, 48, 34]) { g.fillStyle = c; g.beginPath(); g.arc(x, y - 52, r + Math.sin(t * 1.5) * 2, 0, 7); g.fill(); } g.globalAlpha = 1;
      hero(idle(t), 0, x, y, { alpha: a });
    }
  };
  // 마을 사람들이 한 줄로 서서 아침을 맞는다. cheer: 기뻐하며 뛰는지
  function crowd(t, cheer) {
    const ids = ORDER.filter(id => id !== "Default" && id !== "InkRonin"), n = W < 240 ? 4 : W < 330 ? 6 : 8, gap = (W / 2 - 62) / (n / 2);
    ids.slice(0, n).forEach((id, i) => { const x = i < n / 2 ? 12 + gap * (i + 0.5) : W - 12 - gap * (n - i - 0.5), hop = cheer ? Math.max(0, Math.sin(t * 5 + i * 1.3)) * 5 : 0; shadow(x, 17, FY - 7); sprite(sheet(id), 256, idle(t + i * 0.3, 1.2), 0, x, FY - 8 - hop, { flip: x > W / 2, scale: 0.72 }); });
    const ex = W / 2 + 36, kx = W / 2 - 46, hop = cheer ? Math.max(0, Math.sin(t * 7)) * 8 : 0;
    shadow(ex, 24, FY + 15); sprite(image(ELDER), 256, 0, 0, ex, FY + 14, { flip: true });
    shadow(kx, 15, FY + 15); sprite(image(KID), 256, 0, 0, kx, FY + 14 - hop, { scale: 0.66 });
    shadow(W / 2 - 4, 26, FY + 19); hero(cheer && t > 1 ? 1 : idle(t), 0, W / 2 - 4, FY + 18);
  }
  let streetCam = 200;
  function rooftop(t, a) {
    stage("RooftopRain", 60);
    for (let i = 0; i < 40; i++) { const k = (t * (1.6 + rnd(i)) + rnd(i * 3)) % 1; R(rnd(i * 5) * W - k * 14, k * H, 1, 7, "rgba(190,220,255,0.35)"); }
    const x = W * 0.46;
    if (a > 0) shadow(x, 26 * a);
    if (a < 1 && a > 0) for (let i = 1; i < 5; i++) hero(0, 1, x + i * 16 * (1 - a) * 2, FY - i * 9 * (1 - a), { alpha: a * 0.3 });
    hero(idle(t, 1), 0, x, FY + 2, { alpha: a });
    if (a < 1) { const k = 1 - a; for (let i = 0; i < 26; i++) R(x + (rnd(i) - 0.5) * 60 + k * 40 * rnd(i * 3), FY - rnd(i * 5) * 100 - k * 30, 3, 3, `rgba(182,124,255,${a})`); }
    if (a <= 0) for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) R(x - 14 + i * 9 - j * 1.5, FY - 66 + j * 5, 3, 5, j % 2 ? "#B67CFF" : "#8A4FE0"); // 발톱 자국
  }

  // ---- Playback ------------------------------------------------------------
  // 장면마다 나는 소리 [초, 소리, 흔들림]
  const CUES = {
    clear: [[0.6, "Parry", 0]], gate: [[0, "SuperFlash", 4]], through: [[0, "Whoosh", 0], [1.05, "SuperFlash", 0]], close: [[0.35, "WhooshHeavy", 0], [1.3, "Parry", 2]],
    dash: [[0.35, "Dash", 0], [0.65, "Crit", 3]], flex: [[0.4, "Ultimate", 4]], spark: [[0.3, "Coin", 0]], fallen: [[0, "WhooshHeavy", 0], [0.55, "Land", 7]],
    platform: [[0, "WhooshHeavy", 0]], train: [[0, "Dash", 2]], vanish: [[2.0, "Whoosh", 0]], freeze: [[0.4, "GuardBreak", 6], [1.1, "Guard", 0]],
    ruin: [[1.8, "PunchHeavy", 3]], gym: [[0, "Fight", 0]], temple: [[0, "Parry", 0]], dawnSky: [[0.8, "GuardBreak", 6], [1.4, "SuperFlash", 3]], dawnRise: [[0.5, "Parry", 0]], dawnFriends: [[0, "Victory", 0]], cabinet: [[0.4, "Click", 0], [0.9, "Coin", 0]], arena: [[0, "Victory", 0]], card: [[0, "Victory", 0]]
  };
  let dawn = false;
  let active = false, fighter = "Default", beats = [], pos = 0, sceneT = 0, beatT = 0, chars = 0, typedT = 0, shake = 0, lastT = 0, cueAt = 0, done = null, padPrev = [];

  function startBeat(i) {
    const prev = beats[pos], b = beats[i];
    if (i === 0 || prev.scene !== b.scene) { if (b.scene === "spark") streetCam = 40 + sceneT * 34; sceneT = 0; cueAt = 0; }
    pos = i; beatT = 0; chars = 0; typedT = 0;
    const isCard = b.scene === "card";
    box.style.display = b.text ? "" : "none";
    card.style.display = isCard ? "" : "none";
    skipBtn.style.display = isCard ? "none" : "";
    if (isCard) fillCard();
    if (!b.text) return;
    who.textContent = b.who === "me" ? LINES.name(fighter) : (b.who ? pick(NAMES[b.who]) : "");
    who.className = b.who || "";
    txt.textContent = "";
  }
  const countText = () => pick(UI.count).replace("{0}", ORDER.filter(id => seen()[id]).length).replace("{1}", ORDER.length);
  function fillCard() {
    if (dawn) {
      cNo.textContent = pick(DAWN.no); cTitle.textContent = pick(DAWN.title); cTag.textContent = pick(DAWN.tag); cTag.className = "both";
      cCount.textContent = pick(DAWN.sub); cClose.textContent = pick(UI.close);
      return;
    }
    const e = LIST[fighter];
    cNo.textContent = `ENDING ${ORDER.indexOf(fighter) + 1} · ${LINES.name(fighter)}`;
    cTitle.textContent = pick(e.title);
    cTag.textContent = pick(UI[e.end]); cTag.className = e.end;
    cCount.textContent = countText(); cClose.textContent = pick(UI.close);
  }
  function advance() {
    const b = beats[pos];
    if (b.scene === "card") { if (beatT > 0.5) finish(); return; }
    if (b.text && chars < pick(b.text).length) { chars = pick(b.text).length; txt.textContent = pick(b.text); return; }
    if (!b.text && beatT < 0.4) return; // 연타로 그림 장면이 통째로 넘어가지 않게 한다
    startBeat(pos + 1);
  }
  // 건너뛰어도 마지막 화면은 보여 준다
  function skip() { if (pos < beats.length - 1) startBeat(beats.length - 1); else finish(); }
  function finish() {
    if (!active) return;
    active = false;
    root.classList.remove("open");
    window.removeEventListener("keydown", onKey, true);
    const cb = done; done = null;
    if (cb) cb();
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    AUDIO.unlockAndPlayBGM();
    if (e.repeat) return;
    if (e.code === "Escape") { skip(); return; }
    if (["Space", "Enter"].includes(e.code) || CONTROLS.is(e.code, "light")) { e.preventDefault(); AUDIO.sfx("Click"); advance(); }
  }
  function pollPad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const now = pads.map(p => [!!p.buttons[0]?.pressed, !!p.buttons[9]?.pressed]);
    const tap = b => now.some((v, i) => v[b] && padPrev[i] && !padPrev[i][b]);
    const a = tap(0), start = tap(1);
    padPrev = now;
    if (start) skip(); else if (a) advance();
  }
  function frame(now) {
    if (!active) return;
    try {
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
      sceneT += dt; beatT += dt; shake = Math.max(0, shake - dt * 14);
      const b = beats[pos], cues = CUES[b.scene] || [];
      while (cueAt < cues.length && sceneT >= cues[cueAt][0]) { AUDIO.sfx(cues[cueAt][1]); if (save.screenShake !== false) shake = Math.max(shake, cues[cueAt][2]); cueAt += 1; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      R(0, 0, W, H, "#05030A");
      g.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
      SCENES[b.scene](sceneT);
      if (b.text) {
        const full = pick(b.text);
        if (chars < full.length) { chars = Math.min(full.length, chars + dt * 30); txt.textContent = full.slice(0, Math.floor(chars)); }
        else { typedT += dt; if (typedT > 2.4 + full.length * 0.05) advance(); }
      } else if (b.dur && beatT >= b.dur) advance();
      pollPad();
    } catch (err) {
      console.error("[Ending]", err); // 엔딩 오류로 게임이 막히지 않게 한다
      finish();
      return;
    }
    requestAnimationFrame(frame);
  }
  function play(id, onDone) {
    if (active) return;
    dawn = false; fighter = LIST[id] ? id : "Default";
    load(fighter);
    if (!seen()[fighter]) { seen()[fighter] = true; store.save(); }
    open([...PROLOGUE, ...LIST[fighter].beats, { scene: "card" }], onDone);
  }
  function playDawn(onDone) {
    if (active) return;
    dawn = true; fighter = "Default";
    load(fighter); ORDER.forEach(sheet);
    [ECLIPSE, SHADOW, KID, stageSrc("MidnightStreetDark"), stageSrc("MidnightStreetDawn")].forEach(image);
    open([...DAWN.beats, { scene: "card" }], onDone);
  }
  function open(list, onDone) {
    beats = list;
    active = true; done = onDone; shake = 0; padPrev = []; pos = 0;
    skipBtn.textContent = pick(UI.skip); next.textContent = pick(UI.next);
    root.classList.add("open");
    resize(); startBeat(0);
    window.addEventListener("keydown", onKey, true);
    lastT = performance.now();
    requestAnimationFrame(frame);
  }
  root.addEventListener("click", () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); advance(); });
  skipBtn.addEventListener("click", e => { e.stopPropagation(); AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); skip(); });

  // ---- 엔딩 모음 (설정 창에서 연다) ------------------------------------------
  function face(id, on) {
    const c = el("canvas", { width: 104, height: 104 }), k = c.getContext("2d"), im = sheet(id);
    const draw = () => { k.imageSmoothingEnabled = false; k.drawImage(im, 76, 14, 104, 104, 0, 0, 104, 104); if (!on) { k.globalCompositeOperation = "source-in"; k.fillStyle = "#0E0B1A"; k.fillRect(0, 0, 104, 104); } };
    if (ready(im)) draw(); else im.addEventListener("load", draw, { once: true });
    return c;
  }
  function openGallery() {
    gTitle.textContent = pick(UI.gallery); gCount.textContent = countText();
    grid.replaceChildren(...ORDER.map(id => {
      const on = !!seen()[id], e = LIST[id];
      const b = el("button", { type: "button", className: `px-btn eg-item${on ? "" : " locked"}`, disabled: !on }, face(id, on),
        el("span", { className: "eg-name", textContent: LINES.name(id) }), el("span", { className: "eg-title", textContent: on ? pick(e.title) : pick(UI.hint) }));
      b.onclick = () => { AUDIO.sfx("Click"); closeGallery(); play(id, openGallery); };
      return b;
    }));
    gallery.classList.add("open");
    window.addEventListener("keydown", galleryKey, true);
  }
  function closeGallery() { gallery.classList.remove("open"); window.removeEventListener("keydown", galleryKey, true); }
  function galleryKey(e) { e.stopImmediatePropagation(); if (e.code === "Escape") closeGallery(); }
  gX.onclick = () => { AUDIO.sfx("Click"); closeGallery(); };

  const setBtn = el("button", { type: "button", id: "set-endings", className: "px-btn" });
  setBtn.onclick = () => { document.getElementById("close-settings").click(); openGallery(); };
  document.getElementById("set-opening").after(setBtn);
  function syncButton(show) { setBtn.style.display = show ? "" : "none"; setBtn.textContent = pick(UI.gallery); }

  const track = () => (["clear", "gate"].includes(beats[pos].scene) ? "boss" : beats[pos].scene === "arena" ? "fight" : "lobby");
  return { play, playDawn, DAWN, openGallery, syncButton, track, isActive: () => active, scene: () => beats[pos] && beats[pos].scene, LIST, PROLOGUE, UI, NAMES, ORDER };
})();
