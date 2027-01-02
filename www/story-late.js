// 2D ARCADE FIGHT — 스토리 후반부 (제5장~제8장, KO / EN / JA / ZH). story.js 가 읽는다
// 줄거리: 오니는 젊은 날의 장로와 함께 떨어진 벗 '혁'이었다. 집에 가고 싶은 마음을 일식이 꾀어 불로 바꾸었다.
// 오니와 선장을 구한 뒤 검은 해가 마을로 내려오고, 모두의 등불로 황혼 마을에 처음 아침이 온다.
//
// barks: 싸움을 멈추지 않고 나오는 한마디. [조건, 값, 대사, 효과]
//   조건: foe 적의 남은 체력 비율, got 밝힌 개수, left 남은 초, wave 몇 번째 무리, cheer 환호, ward 지키는 사람의 체력 비율
//   효과: { heal 체력, ult 필살 게이지, join [합류할 동료] }
// between: { 무리 번호: 그 무리가 나오기 전에 멈추고 나누는 대화 }, last: 이긴 자리에서 나누는 대화
// paths: 떠나기 전에 고르는 길이나 동료. allies, waves, barks 를 바꾼다
window.STORY_LATE = (T, mon, foe) => {
  const QUESTS = [
    // ---- 제5장 ----
    {
      giver: "FrostKnight", title: T("대장간의 포로", "Prisoner of the Forge", "鍛冶場の囚われ人", "锻造厂的囚徒"), coins: 60, goal: "light", look: "valve", text: "valve", need: 3, joins: "CrimsonStriker", allies: ["CrimsonStriker"],
      intro: [
        ["FrostKnight", T("용암 대장간에 크림슨 스트라이커가 갇혀 있다. 나는 열기에 약하다. 그대가 가 주겠나.", "The Crimson Striker is held at the Volcano Forge. Heat is my weakness. Will you go?", "溶岩の鍛冶場にクリムゾンストライカーが囚われている。私は熱に弱い。行ってくれるか。", "绯红斗士被困在熔岩锻造厂。我怕热，你愿意去吗？")],
        ["FrostKnight", T("오니의 불씨가 만들어지는 곳이기도 하다. 밸브 셋을 잠그면 화로가 멎을 것이다.", "It is also where the Oni's embers are made. Shut three valves, and the furnace will die.", "鬼の火種が作られる場所でもある。三つのバルブを閉めれば、炉は止まるはずだ。", "那里也是制造鬼王火种的地方。关上三个阀门，熔炉就会停下。")],
        ["me", T("네, 데리고 올게요. 불도 끄고요!", "Yes. I'll bring them back, and put that fire out!", "はい、連れて帰ります。火も止めてきます!", "好，我去把人带回来，把火也关掉！")]
      ],
      field: [
        ["CrimsonStriker", T("구하러 온 거야? 늦었어! 벌써 셋은 눕혔다고!", "Here to rescue me? You're late! I've already dropped three of them!", "助けに来たのか? 遅いぞ! もう三人は寝かせたぜ!", "来救我的？太晚啦！我已经放倒三个了！")],
        ["CrimsonStriker", T("밸브 앞에 잠깐 서 있으면 잠글 수 있어. 등 뒤는 내가 맡을게!", "Stand at a valve for a moment to shut it. I've got your back!", "バルブの前に少し立てば閉められる。背中は俺に任せろ!", "在阀门前站一会儿就能关上。背后交给我！")]
      ],
      waves: [[mon("EnemyMelee", 70), mon("EnemyRusher", 55)]],
      barks: [
        ["got", 1, [["CrimsonStriker", T("하나! 용암이 얌전해졌어!", "That's one! The lava's calming down!", "一つ! 溶岩がおとなしくなった!", "一个！岩浆老实多了！")]]],
        ["got", 2, [["CrimsonStriker", T("이 상자들 좀 봐. 불씨마다 보낼 곳이 적혀 있어!", "Look at these crates. Every ember has an address on it!", "この箱を見ろ。火種ごとに送り先が書いてある!", "看这些箱子，每颗火种都写着要送去的地方！")], ["me", T("저기… 우리 동네 이름이에요.", "That one... that's my hometown.", "あれ… ぼくの街の名前だ。", "那个……是我家乡的名字。")]]]
      ],
      outro: [
        ["CrimsonStriker", T("좋아, 나도 간다! 오니 녀석한테 갚을 빚이 있거든!", "All right, I'm in! I owe that Oni one!", "よし、俺も行く! 鬼の野郎には借りがあるんだ!", "好，我也去！我跟那鬼王还有笔账要算！")],
        ["CrimsonStriker", T("참, 화로 밑에서 이걸 주웠어. 낡은 칼집인데 먹으로 글씨가 쓰여 있더라.", "Oh, I found this under the furnace. An old scabbard, with words in black ink.", "そうだ、炉の下でこれを拾った。古い鞘で、墨の文字が書いてある。", "对了，我在熔炉下面捡到这个。一个旧刀鞘，上面有墨写的字。")],
        ["me", T("‘함께 돌아가자.’ …이 글씨, 장로님 글씨랑 똑같아요.", "'Let us go home together.' ...This is the Elder's handwriting.", "「共に帰ろう」…この字、長老の字と同じだ。", "“一起回家吧。”……这字迹，和长老的一模一样。")],
        ["CrimsonStriker", T("장로가? 흠… 일단 도장 열쇠부터야. 그건 챔피언이 갖고 있어. 붙어 볼 마음이 생기면 말해!", "The Elder's? Hmm... The dojo key comes first. The champ has it. Tell me when you're up for that fight!", "長老の? ふむ… まずは道場の鍵だ。チャンピオンが持ってる。やる気になったら言え!", "长老的？嗯……先拿道场的钥匙吧，在冠军手里。想挑战就跟我说！")]
      ]
    },
    {
      giver: "CrimsonStriker", title: T("챔피언의 열쇠", "The Champion's Key", "チャンピオンの鍵", "冠军的钥匙"), coins: 70, goal: "cheer", need: 100, joins: "GoldenChamp",
      intro: [
        ["CrimsonStriker", T("골든 챔피언은 멋진 시합을 보여 준 사람한테만 열쇠를 준대. 아직 아무도 못 받았지!", "The Golden Champ only gives the key to someone who puts on a great match. Nobody has it yet!", "ゴールデンチャンプは、最高の試合を見せた奴にしか鍵を渡さない。まだ誰ももらってないぜ!", "黄金冠军只把钥匙交给打出精彩比赛的人。至今没人拿到过！")],
        ["CrimsonStriker", T("콤보랑 패링으로 관중을 들썩이게 해! 우리가 목 터지게 응원할게!", "Get the crowd going with combos and parries! We'll cheer till we lose our voices!", "コンボとパリィで観客を沸かせろ! 俺たちが声を枯らして応援するぜ!", "用连击和弹反点燃观众！我们会喊破嗓子给你加油！")],
        ["me", T("그럼 제가 처음이 될게요.", "Then I'll be the first.", "じゃあ、ぼくが最初になります。", "那我就来当第一个。")]
      ],
      field: [["GoldenChamp", T("드디어 도전자가 왔군! 응원단까지 데리고 왔어? 마음에 드는데!", "At last, a challenger! And you brought your own crowd? I like you already!", "ついに挑戦者が来たか! 応援団まで連れてきたのか? 気に入った!", "终于有挑战者了！还带了啦啦队？我喜欢！")]],
      waves: [[foe("GoldenChamp", 145)]],
      barks: [
        ["cheer", 30, [["CrimsonStriker", T("그거야! 한 방 더!", "That's it! Hit 'em again!", "それだ! もう一発!", "就是这样！再来一下！")]]],
        ["cheer", 65, [["kid", T("이겨라! 이겨라!", "Win! Win! Win!", "勝って! 勝って!", "必胜！必胜！")], ["GoldenChamp", T("하하! 이 함성, 얼마 만이냐!", "Haha! How long since I heard a roar like this!", "ははは! この歓声、いつ以来だ!", "哈哈！多久没听过这样的欢呼了！")]], { ult: 30 }]
      ],
      outro: [
        ["GoldenChamp", T("멋진 시합이었어! 열쇠는 네 거야. 그리고 난 오늘부터 네 코너맨이고!", "What a match! The key is yours. And from today, I'm in your corner!", "最高の試合だった! 鍵はお前のものだ。そして俺は今日からお前のセコンドだ!", "精彩的比赛！钥匙归你了。从今天起，我就是你的助手！")],
        ["GoldenChamp", T("참, 이 열쇠는 원래 두 개였대. 하나는 오니가 갖고 있어. 그 녀석이 사람이었을 때부터.", "You know, there used to be two of these. The Oni has the other one. Has had it since back when he was human.", "そういえば、この鍵は元々二本あったらしい。もう一本は鬼が持ってる。奴が人間だった頃からな。", "对了，这钥匙原本有两把。另一把在鬼王手里，从他还是人的时候起。")],
        ["me", T("오니가… 사람이었다고요?", "The Oni... was human?", "鬼が… 人間だった?", "鬼王……曾经是人？")],
        ["elder", T("…그 칼집을 찾았구려. 이제는 말할 때가 되었나 보오. 내게 오시오.", "...So you found the scabbard. Then it is time I told you. Come to me.", "…その鞘を見つけたか。もう話すべき時のようじゃ。わしのところへ来なされ。", "……你找到那个刀鞘了。看来是时候说出来了。来我这里吧。")]
      ]
    },
    // ---- 제6장 ----
    {
      giver: "elder", title: T("성문 앞의 군단", "The Army at the Gate", "門前の軍勢", "门前的军团"), coins: 80,
      intro: [
        ["elder", T("오니의 이름은 ‘혁’이오. 나와 한날한시에 이곳에 떨어진 벗이었소.", "The Oni's name is Hyuk. He was my friend. We fell here on the very same day.", "鬼の名は「ヒョク」。わしと同じ日、同じ時にここへ落ちてきた友じゃった。", "鬼王名叫“赫”，是与我同一天坠落到这里的朋友。")],
        ["elder", T("혁은 날마다 문 앞에서 기다렸소. 그러다 일식이 속삭였지. ‘그 마음을 불로 바꾸면 문을 태워 주마.’", "Every day he waited at the gate. Then the eclipse whispered: 'Turn that longing into fire, and I will burn the gate open.'", "ヒョクは毎日、門の前で待っておった。そこへ日食が囁いたのじゃ。「その想いを火に変えれば、門を焼いてやろう」と。", "赫每天都在门前等待。后来日食低语道：“把那份思念化作火焰，我便替你烧开那扇门。”")],
        ["me", T("그 불씨가 우리 세상으로 넘어간 거군요. 집에 가고 싶었던 것뿐인데….", "And those embers crossed into my world. He only wanted to go home...", "その火種がぼくの世界に越えたんですね。帰りたかっただけなのに…。", "所以那火种越到了我的世界。他只是想回家而已……")],
        ["CyberNinja", T("내일이면 일식이 끝까지 차. 오늘 밤뿐이야. 도장으로 가는 길은 둘. 네가 골라.", "The eclipse will be full tomorrow. It has to be tonight. There are two ways in. You choose.", "明日には日食が満ちる。今夜しかない。道場への道は二つ。お前が選べ。", "明天日食就会完全，只剩今晚。去道场的路有两条，你来选。")]
      ],
      paths: { ask: T("어느 길로 갈까?", "Which way in?", "どちらの道で行く?", "走哪条路？"), list: [
        { label: T("정문 돌파 · 골든 챔피언, 메카 복서와 함께 (골렘이 많음)", "Break the front gate · with Golden Champ and Mecha Boxer (many golems)", "正門突破 · ゴールデンチャンプ、メカボクサーと (ゴーレムが多い)", "突破正门 · 与黄金冠军、机甲拳手同行（魔像较多）"), allies: ["GoldenChamp", "MechaBoxer"],
          waves: [[mon("EnemyMelee", 75), mon("EnemyRusher", 60)], [mon("EnemyMelee", 90), mon("EnemyMelee", 90)], [mon("EnemyMelee", 130), mon("EnemyRusher", 65), mon("EnemyRusher", 65)]],
          barks: [["wave", 0, [["GoldenChamp", T("챔피언은 정문으로 입장하는 법이지!", "A champ always uses the front door!", "チャンピオンは正門から入場するもんだ!", "冠军当然要从正门入场！")]]], ["wave", 1, [["MechaBoxer", T("돌파 확률 61%. 상승 중입니다.", "Breakthrough odds: 61%. And rising.", "突破確率61%。上昇中です。", "突破概率61%，还在上升。")]]]] },
        { label: T("지붕 위 잠입 · 사이버 닌자, 그림자 격투가와 함께 (고블린이 많음)", "Over the rooftops · with Cyber Ninja and Shadow Brawler (many goblins)", "屋根から潜入 · サイバーニンジャ、影の闘士と (ゴブリンが多い)", "从屋顶潜入 · 与赛博忍者、暗影斗士同行（哥布林较多）"), allies: ["CyberNinja", "ShadowBrawler"],
          waves: [[mon("EnemyRusher", 60), mon("EnemyRusher", 60)], [mon("EnemyRusher", 65), mon("EnemyRusher", 65), mon("EnemyRusher", 65)], [mon("EnemyMelee", 110), mon("EnemyRusher", 70), mon("EnemyRusher", 70)]],
          barks: [["wave", 0, [["ShadowBrawler", T("소리 내지 마라. …이미 늦었군.", "Not a sound. ...Too late.", "音を立てるな。…もう遅いか。", "别出声。……已经晚了。")]]], ["wave", 1, [["CyberNinja", T("0.3초 안에 끝내자.", "Let's finish this in 0.3 seconds.", "0.3秒で片づけるぞ。", "0.3秒内解决。")]]]] }
      ] },
      waves: [[mon("EnemyRusher", 60), mon("EnemyRusher", 60)]],
      between: { 2: [
        ["EnemyMelee", T("쿠구궁… 못 지나간다…. 대장님은… 아직… 기다린다….", "GRRND... none shall pass... the master... still... waits...", "ゴゴゴ… 通さぬ…。大将は… まだ… 待っている…。", "轰隆……不准通过……大将……还在……等……")],
        ["me", T("기다린다고? …아직도 집에 가는 날을?", "Waits? ...Still, for the day he can go home?", "待っている? …今でも、帰れる日を?", "等？……至今还在等回家的那一天？")]
      ] },
      outro: [
        ["elder", T("길이 열렸구려. 나는 끝내 벗을 깨우지 못하고, 다음에 떨어질 사람이나 깨우며 살았소.", "The path is open. I never could wake my friend. So I spent my life waking the next ones who fell.", "道が開けたか。わしはとうとう友を目覚めさせられず、次に落ちてくる者を起こして生きてきた。", "路打开了。我终究没能唤醒朋友，只好一辈子叫醒后来坠落的人。")],
        ["me", T("그럼 이번에는 둘 다 깨우면 되죠. 오니도, 이 긴 밤도요.", "Then this time let's wake them both. The Oni, and this long night.", "じゃあ今度は両方起こしましょう。鬼も、この長い夜も。", "那这次就一起叫醒吧。鬼王，还有这漫长的夜。")],
        ["elder", T("허허…. 준비되면 말하시오. 이 칼집을 그대에게 맡기겠소.", "Ho ho... Tell me when you are ready. I leave this scabbard with you.", "ほっほ…。支度ができたら申せ。この鞘はお主に預けよう。", "呵呵……准备好了就告诉我。这个刀鞘就托付给你了。")]
      ]
    },
    {
      giver: "elder", title: T("화염 오니", "The Flame Oni", "炎鬼", "烈焰鬼王"), coins: 300, goal: "boss",
      intro: [
        ["elder", T("오니 앞에는 그대 혼자 서야 하오. 하지만 혼자가 아니오. 우리의 목소리가 그대 곁에 있을 것이오.", "You must stand before the Oni by yourself. But you are not alone. Our voices will be with you.", "鬼の前にはお主一人で立たねばならぬ。だが独りではない。わしらの声がそばにおるぞ。", "你必须独自面对鬼王，但你并不孤单。我们的声音会陪在你身边。")],
        ["me", T("다녀올게요. 혁 아저씨도 데리고 올게요.", "I'll be back. And I'll bring Hyuk back too.", "行ってきます。ヒョクさんも連れて帰ります。", "我去了。我会把赫也带回来。")]
      ],
      field: [
        ["EnemyBoss", T("크하하하! 하늘에서 떨어진 벌레가 여기까지 기어왔구나!", "Gwahaha! The bug that fell from the sky has crawled all the way here!", "グハハハ! 空から落ちた虫けらが、ここまで這ってきたか!", "哈哈哈哈！从天上掉下来的虫子居然爬到这里来了！")],
        ["me", T("네 불 때문에 내가 살던 거리가 무너졌어. 여기서 끄겠어, 혁!", "Your fire brought down the street I lived on. I'm putting it out right here, Hyuk!", "お前の火のせいで、ぼくの街は崩れた。ここで消してやる、ヒョク!", "因为你的火，我生活的街道塌了。我要在这里熄灭它，赫！")],
        ["EnemyBoss", T("…그 이름을 어디서 들었느냐. 바닥에 붉은 경고선(!)이 뜨면 각오해라. 남김없이 태워 주마!", "...Where did you hear that name? When the red warning (!) lights the floor, brace yourself. I'll burn it all!", "…その名をどこで聞いた。床に赤い警告(!)が出たら覚悟しろ。跡形もなく燃やしてやる!", "……你从哪里听来这个名字？地面出现红色警告(!)时就做好觉悟吧。我要烧得一干二净！")]
      ],
      waves: [[{ monsterKey: "EnemyBoss", maxHp: 340, isBoss: true }]],
      barks: [
        ["foe", 0.78, [["EnemyBoss", T("뜨거우냐? 나는 그 긴 세월을 이 불 속에서 기다렸다!", "Does it burn? I waited all those years inside this fire!", "熱いか? 俺は長い年月、この火の中で待ち続けた!", "烫吗？我在这火里等了那么多年！")]]],
        ["foe", 0.5, [["FrostKnight", T("불길이 흔들린다. 지금이다!", "The flames are wavering. Now!", "炎が揺らいだ。今だ!", "火焰动摇了。就是现在！")], ["GoldenChamp", T("일어나, 챔피언! 관중이 기다려!", "On your feet, champ! The crowd's waiting!", "立て、チャンピオン! 観客が待ってるぞ!", "站起来，冠军！观众都等着呢！")]], { heal: 35, ult: 50 }],
        ["foe", 0.22, [["elder", T("혁! 이제 그만 쉬게!", "Hyuk! Rest now, old friend!", "ヒョク! もう休め!", "赫！歇一歇吧！")], ["EnemyBoss", T("그 목소리… 로닌…?", "That voice... Ronin...?", "その声… 浪人か…?", "这声音……浪人……？")]]]
      ],
      last: [
        ["EnemyBoss", T("크윽… 이 주먹은… 하나의 무게가 아니구나….", "Ugh... that fist... it carries the weight of more than one...", "ぐっ… この拳… 一人の重さではないな…。", "呃……这拳头……不是一个人的重量……")],
        ["me", T("응. 다 같이 온 거니까. 이거, 장로님이 돌려주래.", "Right. We all came here together. Here. The Elder wanted you to have this.", "うん。みんなで来たんだ。これ、長老が返してって。", "嗯，因为我们是一起来的。这个，长老让我还给你。")],
        ["EnemyBoss", T("‘함께 돌아가자’…. 그 바보가, 아직도 이걸 기억하느냐.", "'Let us go home together'... That fool. He still remembers.", "「共に帰ろう」…。あの馬鹿、まだ覚えていたのか。", "“一起回家吧”……那个傻瓜，居然还记得。")],
        ["me", T("한 번도 잊은 적 없대. 마을 등불도, 너 보라고 켜 둔 거래.", "He never forgot. The village lanterns were lit for you to see.", "一度も忘れたことないって。村の灯籠も、あなたに見えるように灯してたんだよ。", "他从没忘过。村里的灯笼，也是为了让你看见才一直点着的。")]
      ]
    },
    // ---- 제7장 (임무 3개) ----
    {
      giver: "elder", title: T("바다에서 온 장사", "The Wrestler from the Sea", "海から来た力士", "来自大海的力士"), coins: 80, joins: "TideWrestler", dark: true,
      intro: [
        ["elder", T("큰일이오. 항구의 등대가 꺼졌소. 떨어진 이들을 이 마을로 이끌던 불빛이오.", "Trouble. The harbor lighthouse has gone dark. Its light guides the fallen to our village.", "一大事じゃ。港の灯台が消えた。落ちてきた者をこの村へ導く灯じゃ。", "出大事了。港口的灯塔熄灭了，那是指引坠落之人来到村子的光。")],
        ["me", T("불이 없으면 그 사람들은 어떻게 되나요?", "What happens to them without the light?", "灯がないと、その人たちはどうなるんですか?", "没有那道光，那些人会怎样？")],
        ["elder", T("어두운 바다에서 길을 잃소. 항구에 힘센 장사가 하나 있다 하니, 먼저 만나 보시오.", "They are lost on the dark sea. They say a mighty wrestler is at the harbor. Start there.", "暗い海で迷ってしまう。港に怪力の力士がおるという。まず会ってみよ。", "会在漆黑的海上迷路。听说港口有位大力士，先去见见吧。")]
      ],
      field: [
        ["TideWrestler", T("멈춰! 너도 그 배에서 내린 놈이냐?", "Hold it! Did you come off that ship too?", "止まれ! お前もあの船から降りてきたのか?", "站住！你也是从那艘船上下来的？")],
        ["me", T("배라니요? 저는 등대를 보러 왔어요!", "What ship? I came about the lighthouse!", "船って? ぼくは灯台を見に来たんです!", "什么船？我是来看灯塔的！")],
        ["TideWrestler", T("말로는 모르지. 샅바 한번 잡아 보면 알아! 막기만 하면 그대로 넘어간다!", "Words prove nothing. One grip will tell me! Just block, and over you go!", "口では分からん。組めば分かる! 守ってばかりだと投げ飛ばすぞ!", "光说没用，交手一次就知道！只会防守的话，我照样把你摔出去！")]
      ],
      waves: [[foe("TideWrestler", 130)]],
      barks: [["foe", 0.5, [["TideWrestler", T("오, 안 넘어가네? 좋아, 진심으로 간다!", "Oh, still standing? All right, for real now!", "おっ、倒れないな? よし、本気で行くぞ!", "哦，还没倒？好，我要认真了！")]]]],
      outro: [
        ["TideWrestler", T("하하! 좋은 중심이다. 거짓말하는 사람은 그렇게 못 버텨!", "Haha! Good balance. Liars can't stand like that!", "ははは! いい腰だ。嘘つきにはその踏ん張りはできん!", "哈哈！下盘真稳。说谎的人可站不了这么稳！")],
        ["TideWrestler", T("등대를 끈 건 유령선의 선장이야. 길 잃은 사람을 태워 가서는 돌려보내지 않아.", "A ghost ship's captain put out the light. The lost board that ship, and none come back.", "灯台を消したのは幽霊船の船長だ。迷った人を乗せて、二度と帰さない。", "熄灭灯塔的是幽灵船的船长。迷路的人被载走后，再也没有回来。")],
        ["TideWrestler", T("내 동생도… 그 배에 탔어. 그래서 이 부두를 못 떠나.", "My little sibling... is on that ship too. That's why I can't leave this pier.", "俺のきょうだいも… あの船に乗ってるんだ。だからこの桟橋を離れられない。", "我的手足……也在那艘船上。所以我离不开这码头。")],
        ["me", T("그럼 불부터 다시 켜요. 같이요!", "Then let's light it again. Together!", "じゃあ、まず灯をともしましょう。一緒に!", "那就先把灯重新点亮吧。一起！")]
      ]
    },
    {
      giver: "TideWrestler", title: T("등대를 지켜라", "Hold the Lighthouse", "灯台を守れ", "守住灯塔"), coins: 90, goal: "survive", need: 45, text: "harbor", dark: true, allies: ["TideWrestler"],
      intro: [
        ["TideWrestler", T("꼬마가 등대 꼭대기에서 불씨를 살리고 있어. 시간이 좀 걸린대.", "The kid is up in the lighthouse, coaxing the flame. It will take a while.", "あの子が灯台の上で火種をおこしてる。少し時間がかかるそうだ。", "那孩子正在灯塔顶上生火，还需要一点时间。")],
        ["TideWrestler", T("우리는 부두를 막는다. 파도가 오면 뛰어! 바다는 막는 게 아니라 넘는 거야.", "We hold the pier. When a wave comes, jump! You don't block the sea, you go over it.", "俺たちは桟橋を守る。波が来たら跳べ! 海は防ぐもんじゃない、越えるもんだ。", "我们守住码头。浪来了就跳！大海不是用来挡的，是用来跃过的。")]
      ],
      waves: [[mon("EnemyRusher", 55), mon("EnemyMelee", 70)]],
      barks: [
        ["left", 33, [["kid", T("바람이 세서 불씨가 자꾸 꺼져요!", "The wind keeps blowing it out!", "風が強くて、火種がすぐ消えちゃう!", "风太大了，火种老是灭！")]]],
        ["left", 22, [["FrostKnight", T("바람은 내가 얼음으로 막겠다. 계속해라.", "I shall wall off the wind with ice. Keep going.", "風は私が氷で防ごう。続けろ。", "我用冰墙挡住风。继续。")]], { join: ["FrostKnight"], heal: 20 }],
        ["left", 9, [["kid", T("붙었다! 조금만, 조금만 더요!", "It caught! Just a little more!", "ついた! もうちょっと、もうちょっとだけ!", "点着了！再坚持一下下！")]]]
      ],
      outro: [
        ["kid", T("켜졌어요! 등대가 다시 켜졌어요! 저 멀리 배가 보여요… 아주 까만 배예요.", "It's lit! The lighthouse is lit! I can see a ship out there... a pitch-black one.", "ついた! 灯台がついたよ! 遠くに船が見える… 真っ黒な船だよ。", "亮了！灯塔又亮了！我看见远处有艘船……一艘漆黑的船。")],
        ["TideWrestler", T("왔구나. 불빛을 보고 선장이 직접 나온 거야. 준비되면 나한테 말해!", "Here it comes. The light has drawn the captain out. Tell me when you're ready!", "来たな。灯を見て船長が自ら出てきた。支度ができたら言え!", "来了。船长看见光，亲自出来了。准备好就告诉我！")]
      ]
    },
    {
      giver: "TideWrestler", title: T("심연의 선장", "The Abyss Captain", "深淵の船長", "深渊船长"), coins: 350, goal: "captain",
      intro: [
        ["TideWrestler", T("선장의 닻 사슬은 멀리서도 사람을 끌어당겨. 바닥에 경고가 뜨면 뛰어넘어!", "The captain's anchor chain drags people in from afar. When the floor warns you, jump!", "船長の錨の鎖は遠くからでも人を引き寄せる。床に警告が出たら跳び越えろ!", "船长的锚链能从远处把人拖过去。地面出现警告就跳！")],
        ["me", T("배에 탄 사람들을 모두 데려올게요. 동생도요!", "I'll bring everyone on that ship home. Your sibling too!", "船の人たちを、みんな連れて帰ります。きょうだいも!", "我会把船上的人全都带回来，包括你的手足！")]
      ],
      field: [
        ["AbyssCaptain", T("누가 감히 불을 켰느냐…. 길 잃은 자는 모두 내 선원이 된다.", "Who dared light that flame...? All who are lost become my crew.", "誰が灯をともした…。迷いし者は皆、我が船員となる。", "是谁胆敢点灯……迷途之人，皆为我的船员。")],
        ["me", T("길을 잃은 게 아니야. 불빛을 기다리고 있었을 뿐이야!", "They weren't lost. They were only waiting for a light!", "迷ったんじゃない。灯を待っていただけだ!", "他们不是迷路，只是在等一道光！")],
        ["AbyssCaptain", T("그렇다면 너부터… 깊은 곳으로 데려가 주마.", "Then you shall be first... to sink into the deep.", "ならばお前から… 深みへ連れて行こう。", "那么就从你开始……随我沉入深渊吧。")]
      ],
      waves: [[{ monsterKey: "AbyssCaptain", maxHp: 470, isBoss: true }]],
      barks: [
        ["foe", 0.75, [["AbyssCaptain", T("기다려도 아무도 오지 않는다. 나도 그랬다….", "Wait all you like, no one comes. No one came for me...", "待っても誰も来ぬ。我もそうだった…。", "等下去也不会有人来。我也是如此……")]]],
        ["foe", 0.48, [["kid", T("배 안에서 사람들이 노래해요! 등대를 보고 있어요!", "The people on the ship are singing! They can see the lighthouse!", "船の中の人たちが歌ってる! 灯台を見てるよ!", "船里的人在唱歌！他们看见灯塔了！")], ["TideWrestler", T("선원들이 사슬을 놓고 있어! 밀어붙여!", "The crew's letting go of the chain! Push!", "船員たちが鎖を放してる! 押し込め!", "船员们松开锁链了！压上去！")]], { heal: 35, ult: 50 }],
        ["foe", 0.2, [["AbyssCaptain", T("이 빛은… 어째서 따뜻한가….", "This light... why is it so warm...", "この光は… なぜ温かい…。", "这光……为何如此温暖……")]]]
      ],
      outro: [
        ["TideWrestler", T("내렸어! 모두 내렸어! 동생 녀석, 울보가 다 됐더라고. …나도 그렇고.", "They're off! Everyone's off the ship! My sibling cried like a baby. ...So did I.", "降りてきた! みんな降りてきた! あいつ、すっかり泣き虫になってた。…俺もだけどな。", "下来了！大家都下船了！那小家伙哭得稀里哗啦。……我也是。")],
        ["AbyssCaptain", T("…나 역시 떨어진 자였다. 불빛 하나 보지 못하고, 검은 해의 목소리만 들었지.", "...I too was one of the fallen. I saw no light. I heard only the voice of the black sun.", "…我もまた落ちてきた者。灯は一つも見えず、黒い太陽の声だけを聞いた。", "……我也曾是坠落之人。没看见一丝光，只听见黑日的声音。")],
        ["AbyssCaptain", T("조심해라. 일식은 걷힌 것이 아니라 눈을 감았을 뿐. 불빛이 이리 밝으니… 곧 다시 눈을 뜬다.", "Beware. The eclipse never left. It only closed its eye. With lights this bright... it will soon open again.", "気をつけろ。日食は明けたのではない、目を閉じただけだ。灯がこれほど明るければ… じきにまた目を開く。", "当心。日食并未散去，只是闭上了眼。灯光如此明亮……它很快又会睁开。")],
        ["elder", T("그래서였구려. 오니를 이기고도 이 마을에 아침이 오지 않은 까닭이….", "So that is why. Even with the Oni gone, morning never came to this village...", "そうであったか。鬼に勝っても、この村に朝が来なかったわけは…。", "原来如此。难怪战胜了鬼王，这村子仍迎不来清晨……")]
      ]
    },
    // ---- 제8장: 처음 맞는 아침 (임무 4개) ----
    {
      giver: "kid", title: T("마지막 등불", "The Last Lantern", "最後の灯籠", "最后的灯笼"), coins: 100, goal: "protect", stage: "MidnightStreet",
      intro: [
        ["kid", T("해가… 까매졌어요! 마을 등불이 하나씩 꺼지고 있어요. 남은 건 제 거 하나뿐이에요!", "The sun... it turned black! The lanterns are going out one by one. Mine is the only one left!", "お日さまが… 真っ黒になっちゃった! 村の灯籠が一つずつ消えてるの。残りはぼくの一つだけ!", "太阳……变黑了！村里的灯笼一盏接一盏地灭了，只剩我这一盏了！")],
        ["elder", T("혁도, 선장도 저 목소리에 꾀였소. ‘기다려도 아무도 오지 않는다’고. 저것이 일식 마왕이오.", "Hyuk and the captain were both lured by that voice. 'Wait, and no one will come.' That is the Eclipse Overlord.", "ヒョクも船長も、あの声に誘われたのじゃ。「待っても誰も来ぬ」とな。あれが日蝕の魔王じゃ。", "赫和船长都是被那声音蛊惑的。“等下去也不会有人来。”那就是蚀日魔王。")],
        ["me", T("이 등불은 꺼지지 않아. 내가 지킬게!", "This lantern isn't going out. I'll protect it!", "この灯籠は消させない。ぼくが守る!", "这盏灯不会灭。我来守护它！")]
      ],
      paths: { ask: T("누구와 함께 막을까?", "Who will stand with you?", "誰と一緒に守る?", "和谁一起守？"), list: [
        { label: T("서리 기사 · “등불은 내 뒤에 두어라.”", "Frost Knight · \"Keep the lantern behind me.\"", "霜の騎士 · 「灯籠は私の後ろに。」", "霜寒骑士 · “把灯笼放在我身后。”"), allies: ["FrostKnight"] },
        { label: T("크림슨 스트라이커 · “먼저 때려눕히면 돼!”", "Crimson Striker · \"Just flatten them first!\"", "クリムゾンストライカー · 「先に倒せばいい!」", "绯红斗士 · “先把它们打趴就行！”"), allies: ["CrimsonStriker"] },
        { label: T("해일 장사 · “한 놈도 못 지나간다!”", "Tide Wrestler · \"Nobody gets past me!\"", "津波の力士 · 「一匹も通さん!」", "海啸力士 · “一个也别想过去！”"), allies: ["TideWrestler"] }
      ] },
      waves: [[mon("EnemyRusher", 50), mon("EnemyRusher", 50)], [mon("EnemyMelee", 75), mon("EnemyRusher", 55)], [mon("EnemyMelee", 85), mon("EnemyRusher", 60), mon("EnemyRusher", 60)]],
      barks: [
        ["wave", 0, [["kid", T("저는 안 도망가요! 등불 꼭 안고 있을게요!", "I'm not running! I'll hold the lantern tight!", "ぼく、逃げないよ! 灯籠をぎゅっと抱いてるから!", "我不跑！我会紧紧抱住灯笼！")]]],
        ["ward", 0.5, [["kid", T("으아, 등불이 흔들려요! 도와주세요!", "Aah, the flame is shaking! Help!", "わあ、灯が揺れてる! 助けて!", "哇，火苗在晃！快帮帮我！")]]]
      ],
      between: { 2: [
        ["EnemyRusher", T("키히… 등불만 끄면, 저 까만 해가 우리도 집에 보내 준댔어!", "Kee-hee... put out the lanterns, and the black sun sends us home too! It said so!", "キヒ… 灯さえ消せば、あの黒い太陽が俺たちも家に帰してくれるって!", "嘻……只要灭掉灯笼，那黑太阳就会送我们回家！它说的！")],
        ["me", T("너희도… 집에 가고 싶었던 거구나.", "So you... wanted to go home too.", "君たちも… 帰りたかったんだね。", "原来你们……也想回家啊。")]
      ] },
      outro: [
        ["kid", T("지켰어요! …저기, 고블린들도 배고파 보여서 주먹밥 나눠 줬어요. 괜찮죠?", "We did it! ...Um, the goblins looked hungry, so I shared my rice balls. That's okay, right?", "守れたよ! …あのね、ゴブリンたちもお腹すいてそうだったから、おにぎり分けてあげたの。いいよね?", "守住了！……那个，哥布林看起来也饿了，我就把饭团分给它们了。没关系吧？")],
        ["me", T("응. 아주 잘했어.", "Yeah. You did great.", "うん。すごくいいと思う。", "嗯，做得非常好。")],
        ["ThunderMonk", T("검은 해로 가는 길을 찾았소. 다만 그 길은 바깥이 아니라 안에 있더이다. 내게 오시오.", "I have found the road to the black sun. But it lies within, not without. Come to me.", "黒い太陽への道を見つけました。ただし、その道は外ではなく内にある。拙僧のもとへ。", "贫僧找到了通往黑日之路。只是那条路不在外面，而在心中。来找贫僧吧。")]
      ]
    },
    {
      giver: "ThunderMonk", title: T("거울 속의 나", "The One in the Mirror", "鏡の中のぼく", "镜中的我"), coins: 120, stage: "SkyTemple", duel: true,
      intro: [
        ["ThunderMonk", T("눈을 감으시오. 검은 해는 사람의 그리움을 비추는 거울이오. 가장 버거운 상대가 나올 것이오.", "Close your eyes. The black sun is a mirror for longing. It will show you your hardest opponent.", "目を閉じなされ。黒い太陽は人の恋しさを映す鏡。最も手ごわい相手が現れましょう。", "闭上眼睛。黑日是映照思念的镜子，最难对付的对手将会出现。")],
        ["me", T("오니보다 세요? …누군데요?", "Tougher than the Oni? ...Who is it?", "鬼より強いんですか? …誰ですか?", "比鬼王还强？……是谁？")],
        ["ThunderMonk", T("그대 자신이오.", "You.", "そなた自身です。", "你自己。")]
      ],
      field: [
        ["ShadowSelf", T("왜 또 왔어? 집에 갔으면 됐잖아.", "Why are you here again? You made it home. Wasn't that enough?", "なんでまた来たの? 家に帰れたなら、それでいいじゃないか。", "你怎么又来了？既然回了家，不就够了吗。")],
        ["me", T("…나랑 똑같이 생겼어.", "...You look just like me.", "…ぼくとそっくりだ。", "……和我长得一模一样。")],
        ["ShadowSelf", T("난 네가 삼킨 말이야. ‘무서워. 다 모른 척하고 싶어.’ 네가 배운 건 나도 다 할 줄 알아.", "I'm the words you swallowed. 'I'm scared. I want to look away.' And everything you learned, I can do too.", "ぼくは君が飲み込んだ言葉だよ。「怖い。全部知らないふりをしたい。」君が習ったことは、ぼくも全部できる。", "我是你咽下去的话。“我怕，我想装作什么都不知道。”你学会的，我也全都会。")]
      ],
      waves: [[foe("ShadowSelf", 190)]],
      barks: [
        ["foe", 0.7, [["ShadowSelf", T("여기 사람들은 너 없이도 잘 살아!", "They're fine here without you!", "ここの人たちは、君がいなくても平気だよ!", "这里的人没有你也过得很好！")], ["me", T("그럴지도 몰라.", "Maybe so.", "そうかもしれない。", "也许吧。")]]],
        ["foe", 0.35, [["ShadowSelf", T("그럼 왜 싸우는데!", "Then why are you fighting!", "じゃあ、なんで戦うんだよ!", "那你为什么要战斗！")], ["me", T("보고 싶었으니까!", "Because I missed them!", "会いたかったからだよ!", "因为我想见他们！")]], { heal: 20, ult: 40 }]
      ],
      last: [
        ["ShadowSelf", T("…졌네. 이제 날 지울 거야?", "...I lost. Are you going to erase me now?", "…負けちゃった。ぼくを消すの?", "……我输了。你要把我抹掉吗？")],
        ["me", T("아니. 무서운 건 나도 똑같아. 그러니까 같이 가자.", "No. I'm scared too, same as you. So let's go together.", "ううん。怖いのはぼくも同じ。だから、一緒に行こう。", "不。我也一样害怕。所以，一起走吧。")],
        ["ShadowSelf", T("…바보. 그 말, 계속 기다렸어.", "...Dummy. I've been waiting for you to say that.", "…ばか。その言葉、ずっと待ってた。", "……笨蛋。我一直在等你这句话。")]
      ],
      outro: [
        ["ThunderMonk", T("쓰러뜨린 것이 아니라 손을 잡았구려. 이제 검은 해도 그대를 꾀지 못할 것이오.", "You did not strike it down. You took its hand. The black sun can no longer tempt you.", "倒したのではなく、手を取りましたな。もう黒い太陽もそなたを誘えますまい。", "你没有击倒它，而是握住了它的手。黑日再也无法蛊惑你了。")],
        ["MechaBoxer", T("계산 완료. 도장의 석등 세 개를 밝히면 검은 해까지 길이 열립니다. 준비되면 말씀해 주십시오.", "Calculation complete. Light the dojo's three stone lanterns, and a path to the black sun will open. Tell me when you are ready.", "計算完了。道場の石灯籠を三つ灯せば、黒い太陽への道が開きます。準備ができたらお知らせください。", "计算完毕。点亮道场的三座石灯笼，通往黑日的路就会打开。准备好了请告诉我。")]
      ]
    },
    {
      giver: "MechaBoxer", title: T("하늘로 가는 등불", "Lanterns to the Sky", "空へ続く灯", "通天之灯"), coins: 150, goal: "light", look: "lantern", text: "lantern", need: 3, stage: "EclipseDojo", allies: ["elder"],
      intro: [
        ["MechaBoxer", T("승리 확률은… 계산하지 않겠습니다. 당신은 늘 계산을 틀리게 만드니까요.", "Your chance of winning... I will not calculate it. You always prove me wrong.", "勝率は… 計算しません。あなたはいつも計算を狂わせますから。", "胜率……我就不计算了。因为你总是让我算错。")],
        ["elder", T("이번에는 나도 가겠소. 혁이 지키던 문이니, 늙은 칼이라도 보태야지.", "This time I am coming too. Hyuk guarded that gate. My old sword should be there.", "今度はわしも行く。ヒョクが守っておった門じゃ、老いた刀でも加えねばな。", "这次我也去。那是赫守过的门，我这把老刀也该出份力。")],
        ["me", T("장로님이랑 같이 싸우는 건 처음이네요!", "I've never fought beside you before, Elder!", "長老と一緒に戦うのは初めてですね!", "还是第一次和长老并肩作战呢！")]
      ],
      waves: [[mon("EnemyRusher", 60), mon("EnemyMelee", 75)]],
      barks: [
        ["got", 0, [["elder", T("석등 앞에 서서 불을 붙이시오. 적은 내가 막겠소!", "Stand by a stone lantern to light it. I will hold them off!", "石灯籠の前に立って火を灯すのじゃ。敵はわしが止める!", "站到石灯笼前点火。敌人由我挡住！")]]],
        ["got", 1, [["ThunderMonk", T("첫 번째 불. 천둥이 길을 열겠소!", "The first flame. Thunder shall clear the way!", "一つ目の灯。雷が道を開きましょう!", "第一盏灯。让雷霆来开路！")]], { join: ["ThunderMonk"], heal: 20 }],
        ["got", 2, [["CrimsonStriker", T("두 개째! 불 하면 나지! 나도 낀다!", "That's two! Fire's my thing! Count me in!", "二つ目! 火といえば俺だろ! 混ぜろ!", "第二盏！说到火怎能少了我！算我一个！")]], { join: ["CrimsonStriker"], heal: 20 }]
      ],
      last: [
        ["elder", T("보시오. 불빛이 하늘까지 이어졌소.", "Look. The light reaches all the way to the sky.", "見なされ。灯が空まで続いておる。", "看，灯光一直连到了天上。")],
        ["HiddenBoss", T("…시끄러운 빛이로구나. 올라오너라, 작은 불씨야.", "...What noisy little lights. Come up, then, tiny ember.", "…騒がしい光よ。登ってくるがいい、小さき火種よ。", "……真是吵闹的光。上来吧，小小的火种。")]
      ],
      outro: [
        ["MechaBoxer", T("경로 확보. 마을 사람들이 모두 등불을 들고 나왔습니다. 97명입니다. …아니, 고블린까지 112명입니다.", "Path secured. The villagers have all come out with lanterns. 97 people. ...Correction: 112, with the goblins.", "経路確保。村の人々が皆、灯籠を持って出てきました。97人です。…訂正、ゴブリンも入れて112人です。", "路径已确保。村民们都提着灯笼出来了，共97人。……更正，加上哥布林共112人。")],
        ["elder", T("마지막 길이오. 작별 인사는 하지 않겠소. 아침에 봅시다.", "This is the last road. I will not say farewell. I will see you in the morning.", "最後の道じゃ。別れの言葉は言わぬ。朝に会おう。", "这是最后一程。我不说告别的话。早晨见。")]
      ]
    },
    {
      giver: "elder", title: T("삼켜진 태양", "The Swallowed Sun", "呑まれた太陽", "被吞噬的太阳"), coins: 500, goal: "eclipse", stage: "EclipseDojo",
      intro: [
        ["CyberNinja", T("배달 하나 부탁하지. 받는 곳은 저 하늘. 내용물은 아침이야.", "I have one delivery for you. Address: the sky. Contents: morning.", "配達を一つ頼む。届け先はあの空。中身は朝だ。", "拜托你送一件货。收件地址：天空。内容物：清晨。")],
        ["ShadowBrawler", T("…돌아와라. 혼자가 편하다는 말은 취소다.", "...Come back. I take back what I said about working alone.", "…帰ってこい。一人の方が楽だと言ったのは取り消す。", "……要回来。我收回那句习惯独来独往的话。")],
        ["me", T("다녀오겠습니다!", "I'm off! I'll be back soon!", "行ってきます!", "我出发了！")]
      ],
      field: [
        ["HiddenBoss", T("모두가 누군가를 기다리다 어두워졌다. 기다려도 아무도 오지 않는다. 그것이 유일한 진실이다.", "Everyone who waited grew dark in the end. Wait, and no one will come. That is the only truth.", "誰もが、誰かを待つうちに暗くなった。待っても誰も来ぬ。それが唯一の真実だ。", "所有人都在等待中归于黑暗。等下去也不会有人来，这是唯一的真实。")],
        ["me", T("아니. 내가 왔잖아.", "No. I came.", "ちがう。ぼくが来た。", "不对。我来了。")]
      ],
      waves: [[{ monsterKey: "HiddenBoss", maxHp: 740, isBoss: true, hidden: true, scale: 1.55 }]],
      barks: [
        ["foe", 0.8, [["HiddenBoss", T("오니의 불도, 선장의 바다도, 모두 내가 빌려준 것.", "The Oni's fire, the captain's sea. I lent them both.", "鬼の炎も、船長の海も、すべて我が貸したもの。", "鬼王的火，船长的海，都是我借出去的。")]]],
        ["foe", 0.52, [["ShadowSelf", T("무섭지? 나도. 그러니까 둘이서 하자!", "Scared? Me too. So let's do this together!", "怖い? ぼくも。だから二人でやろう!", "怕吗？我也怕。所以我们俩一起上！")]], { join: ["ShadowSelf"], heal: 40, ult: 40 }],
        ["foe", 0.26, [["kid", T("등불 보여요? 우리 다 여기 있어요!", "Can you see the lanterns? We're all here!", "灯籠、見える? みんなここにいるよ!", "看得见灯笼吗？我们都在这里！")], ["EnemyBoss", T("…불이라면 아직 조금 남았다. 가져가라, 꼬마.", "...I still have a little fire left. Take it, kid.", "…火なら、まだ少し残っている。持っていけ、小僧。", "……火的话，我还剩一点。拿去吧，小家伙。")]], { heal: 50, ult: 100 }]
      ],
      last: [
        ["HiddenBoss", T("어째서… 꺼지지 않는가…. 아침 따위… 누가 기다린다고….", "Why... will it not go out... Morning... who would wait for such a thing...", "なぜ… 消えぬ…。朝など… 誰が待つというのだ…。", "为何……不会熄灭……清晨这种东西……有谁会等……")],
        ["me", T("우리 모두. 아주 오래 기다렸어.", "All of us. We've waited a very long time.", "ぼくたちみんな。ずっとずっと待ってた。", "我们所有人。已经等了很久很久。")],
        ["HiddenBoss", T("…그런가. 그렇다면… 나도… 한 번쯤은….", "...Is that so. Then... perhaps I, too... just once...", "…そうか。ならば… 我も… 一度くらいは…。", "……是吗。那么……我也……哪怕一次……")]
      ]
    }
  ];

  // 8장을 끝낸 뒤 처음 마을에 들어왔을 때
  const MORNING = [
    ["kid", T("눈부셔요! 이게 아침이에요? 그림자가 이렇게 길어요!", "It's so bright! Is this morning? Look how long my shadow is!", "まぶしい! これが朝なの? 影がこんなに長いよ!", "好刺眼！这就是早晨吗？影子好长啊！")],
    ["elder", T("혁, 보고 있는가. …이 마을 이름을 바꾸어야겠구려. 황혼 마을이라기엔 해가 너무 밝소.", "Are you watching, Hyuk? ...We may need a new name for this village. It is far too bright for twilight.", "ヒョク、見ておるか。…この村の名を変えねばのう。黄昏の村と呼ぶには、日が明るすぎる。", "赫，你看见了吗。……这村子该改名了。叫黄昏村，太阳未免太亮了。")],
    ["me", T("그래도 저는 황혼 마을이 좋아요. 여러분을 처음 만난 곳이니까요.", "I still like 'Twilight Village'. It's where I met all of you.", "でも、ぼくは黄昏の村がいいな。みんなに初めて会った場所だから。", "可我还是喜欢“黄昏村”。因为那是我第一次遇见大家的地方。")]
  ];

  // 이야기가 흐르면서 바뀌는 잡담. [끝낸 임무 수가 이만큼일 때부터, 말]
  const TALES = {
    elder: [[9, T("그 칼집을… 아니, 아무것도 아니오. 챔피언부터 만나고 오시오.", "That scabbard... no, it is nothing. See the champion first.", "その鞘は… いや、何でもない。まずチャンピオンに会ってきなされ。", "那刀鞘……不，没什么。先去见冠军吧。")], [15, T("등불이 꺼져도 겁내지 마시오. 불씨는 사람 마음에 있소.", "Do not fear if the lanterns go out. The ember lives in people.", "灯籠が消えても恐れるな。火種は人の心にある。", "灯笼熄了也别怕。火种在人的心里。")], [19, T("아침에는 차가 더 맛있구려. 혁의 몫도 한 잔 따라 두었소.", "Tea tastes better in the morning. I poured a cup for Hyuk, too.", "朝の茶は一段とうまいのう。ヒョクの分も一杯ついでおいた。", "早晨的茶更香啊。我也给赫倒了一杯。")]],
    kid: [[4, T("그림자 아저씨가 몰래 사탕 줬어요. 비밀이래요!", "The shadow one secretly gave me candy. It's a secret!", "影の人がこっそり飴をくれたの。秘密だって!", "影子偷偷给了我糖。说是秘密！")], [9, T("응원 연습 중이에요! 이겨라! 이겨라!", "I'm practicing my cheer! Win! Win!", "応援の練習中! 勝って! 勝って!", "我在练习加油！必胜！必胜！")], [15, T("제 등불 만져 볼래요? 아직 따뜻해요.", "Want to touch my lantern? It's still warm.", "ぼくの灯籠、さわってみる? まだあったかいよ。", "想摸摸我的灯笼吗？还是暖的。")], [19, T("고블린 친구가 생겼어요! 이름은 ‘키히’예요!", "I made a goblin friend! Their name is Keehee!", "ゴブリンの友だちができたよ! 名前は「キヒ」!", "我交了个哥布林朋友！名字叫“嘻嘻”！")]],
    CyberNinja: [[10, T("장로가 그런 과거를 숨기고 있었다니. 편지로라도 쓰지.", "So the Elder hid a past like that. Could have sent a letter.", "長老があんな過去を隠していたとはな。手紙にでも書けばいいものを。", "长老竟藏着那样的过去。写封信也好啊。")], [15, T("하늘이 까매서 배달 경로가 엉망이야. 빨리 끝내자.", "That black sky is wrecking my routes. Let's end this fast.", "空が真っ黒で配達経路がめちゃくちゃだ。早く終わらせるぞ。", "天黑成这样，配送路线全乱了。快点解决吧。")], [19, T("아침 배달이라는 걸 처음 해 봤어. 나쁘지 않더군.", "I made my first morning delivery. Not bad at all.", "朝の配達というものを初めてした。悪くない。", "第一次送了早班货。感觉不坏。")]],
    ShadowBrawler: [[10, T("벗을 두고 온 사람의 눈은 안다. 장로도 그랬다.", "I know the eyes of one who left a friend behind. The Elder has them.", "友を置いてきた者の目は分かる。長老もそうだった。", "我认得抛下朋友之人的眼神。长老也是那样。")], [15, T("이 어둠은 내 것이 아니다. 기분 나쁘군.", "This darkness isn't mine. I don't like it.", "この闇は俺のものじゃない。気分が悪い。", "这黑暗不属于我。真不舒服。")], [19, T("해가 뜨니 그림자가 더 짙어졌다. …마음에 든다.", "The sun made my shadow darker. ...I like it.", "日が昇って、影が濃くなった。…気に入った。", "太阳一出，影子更浓了。……我喜欢。")]],
    MechaBoxer: [[9, T("응원 기능을 설치했습니다. 이. 겨. 라.", "Cheer function installed. Go. Team. Go.", "応援機能をインストールしました。が。ん。ば。れ。", "已安装加油功能。加。油。加。油。")], [15, T("태양광 충전 불가. 그래도 마음은 97% 충전 상태입니다.", "Solar charging unavailable. My heart, however, is at 97%.", "太陽光充電不可。ですが心は97%充電されています。", "太阳能充电不可用。但我的心已充到97%。")], [19, T("태양광 충전 100%. 이 기분을 ‘좋은 아침’으로 저장했습니다.", "Solar charge: 100%. I saved this feeling as 'good morning'.", "太陽光充電100%。この気持ちを「おはよう」として保存しました。", "太阳能充电100%。这种心情已保存为“早安”。")]],
    ThunderMonk: [[15, T("검은 해를 오래 보지 마시오. 그쪽도 그대를 보고 있소.", "Do not stare long at the black sun. It is staring back.", "黒い太陽を長く見つめぬよう。向こうもそなたを見ております。", "莫要久视黑日。它也在看着你。")], [19, T("천둥도 아침잠이 많더이다. 오늘은 고요하구려.", "Even thunder likes to sleep in. It is quiet today.", "雷も朝寝坊ですな。今日は静かです。", "雷霆也爱赖床。今天真安静。")]],
    FrostKnight: [[9, T("불씨 상자에 그대의 마을 이름이 있었다고. …막지 못해 미안하다.", "Your hometown was written on a crate of embers... I am sorry I could not stop it.", "火種の箱に、そなたの街の名があったと。…防げず、すまない。", "听说火种箱上写着你家乡的名字。……没能阻止，抱歉。")], [15, T("춥고 어둡다. 나에게는 익숙하지만, 아이에게는 아니지.", "Cold and dark. I am used to it. The child is not.", "寒く、暗い。私は慣れているが、あの子は違う。", "又冷又暗。我早已习惯，但那孩子不是。")], [19, T("아침 햇살에 갑옷이 조금 젖었다. …땀이다. 녹은 게 아니다.", "My armor is damp from the sun. ...It is sweat. I am not melting.", "朝日で鎧が少し濡れた。…汗だ。溶けたのではない。", "晨光让铠甲有点湿。……是汗，不是融化。")]],
    CrimsonStriker: [[10, T("집에 가고 싶은 마음은 나도 알아. 그래도 오니 녀석, 한 대는 맞아야 해!", "I get wanting to go home. But that Oni still has one punch coming!", "帰りたい気持ちは俺にも分かる。それでも鬼の野郎は一発殴らないとな!", "想回家的心情我也懂。但那鬼王还是得挨我一拳！")], [15, T("깜깜하면 내 주먹으로 밝히면 되지! 안 그래?", "If it's dark, my fists will light it up! Right?", "暗けりゃ俺の拳で照らせばいい! だろ?", "天黑就用我的拳头照亮！对吧？")], [19, T("아침 훈련이다! 해 뜨는 걸 보면서 뛰니까 최고야!", "Morning training! Nothing beats running into the sunrise!", "朝練だ! 日の出を見ながら走るのは最高だぜ!", "晨练啦！迎着日出跑步太棒了！")]],
    GoldenChamp: [[15, T("정전이 된 경기장이라도 챔피언은 링을 안 떠나!", "Even in a blackout, a champ never leaves the ring!", "停電した会場でも、チャンピオンはリングを降りない!", "就算场馆停电，冠军也不会离开擂台！")], [19, T("첫 아침 기념 시합을 열 거야! 입장료는 웃는 얼굴이고!", "I'm hosting a First Morning match! Admission: one smile!", "初めての朝の記念試合を開くぞ! 入場料は笑顔だ!", "我要办一场首个清晨纪念赛！门票是一张笑脸！")]],
    TideWrestler: [[14, T("동생이 그 배에서 나를 기다릴 거야. 꼭 데려와야 해.", "My sibling is waiting for me on that ship. I have to bring them back.", "あいつがあの船で俺を待ってる。必ず連れて帰る。", "我的手足在那艘船上等我，一定要带回来。")], [15, T("바다까지 새까매졌어. 그래도 등대는 안 끈다!", "Even the sea's gone black. But that lighthouse stays lit!", "海まで真っ黒だ。それでも灯台は消さないぞ!", "连大海都变黑了。但灯塔绝不能灭！")], [19, T("아침 바다 봤어? 동생이랑 같이 봤는데, 둘 다 말을 못 했어.", "Seen the sea at dawn? I watched it with my sibling. Neither of us could speak.", "朝の海を見たか? あいつと一緒に見たんだが、二人とも言葉が出なかった。", "看过清晨的海吗？我和家人一起看的，俩人都说不出话来。")]]
  };
  return { QUESTS, MORNING, TALES };
};
