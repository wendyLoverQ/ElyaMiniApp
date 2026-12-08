(() => {
  'use strict'
  // TRAE / GPT-6 / model ID unavailable: host locale selects localized controls; original prop names remain source names.
  const keys = ['status', 'snack', 'drink', 'walk', 'climb', 'work', 'dock', 'sleep', 'hello', 'chat', 'farewell',
    'gift', 'pinch', 'birthday', 'celebrate', 'dance', 'normal', 'happy', 'poor', 'ill', 'paused', 'failure', 'unavailable']
  const rows = {
    'zh-CN': '动作|点心|喝水|散步|攀爬|工作学习|躲边|休息|说话|聊天|告别|礼物|捏脸|生日|庆祝|舞蹈|平常|开心|低落|虚弱|已暂停|操作失败|这个表现没有对应动画',
    'zh-TW': '動作|點心|喝水|散步|攀爬|工作學習|躲邊|休息|說話|聊天|告別|禮物|捏臉|生日|慶祝|舞蹈|平常|開心|低落|虛弱|已暫停|操作失敗|這個表現沒有對應動畫',
    en: 'Actions|Snack|Drink|Walk|Climb|Work & study|Hide|Rest|Speak|Chat|Goodbye|Gift|Pinch|Birthday|Celebrate|Dance|Normal|Happy|Sad|Weak|Paused|Action failed|Animation unavailable for this appearance',
    es: 'Acciones|Merienda|Beber|Pasear|Trepar|Trabajo y estudio|Ocultar|Descansar|Hablar|Chat|Despedirse|Regalo|Pellizcar|Cumpleaños|Celebrar|Bailar|Normal|Feliz|Triste|Débil|En pausa|Acción fallida|Animación no disponible',
    ja: '動作|おやつ|水|散歩|登る|仕事と勉強|隠れる|休憩|話す|チャット|お別れ|贈り物|ほっぺ|誕生日|お祝い|ダンス|普通|嬉しい|悲しい|弱気|一時停止|操作に失敗|この表情のアニメーションはありません',
    ko: '동작|간식|물|산책|오르기|일과 공부|숨기|휴식|말하기|채팅|작별|선물|볼 꼬집기|생일|축하|춤|보통|행복|슬픔|지침|일시 정지|실행 실패|애니메이션 없음',
    ru: 'Действия|Перекус|Пить|Гулять|Лезть|Работа и учёба|Скрыть|Отдых|Говорить|Чат|Прощание|Подарок|Щипок|День рождения|Праздник|Танец|Обычно|Радость|Грусть|Слабость|Пауза|Ошибка действия|Анимация недоступна',
    de: 'Aktionen|Snack|Trinken|Gehen|Klettern|Arbeit & Lernen|Verstecken|Ruhe|Sprechen|Chat|Abschied|Geschenk|Kneifen|Geburtstag|Feiern|Tanzen|Normal|Froh|Traurig|Schwach|Pausiert|Aktion fehlgeschlagen|Animation nicht verfügbar',
    fr: 'Actions|Goûter|Boire|Marcher|Grimper|Travail et études|Cacher|Repos|Parler|Chat|Au revoir|Cadeau|Pincer|Anniversaire|Fêter|Danser|Normal|Heureux|Triste|Faible|En pause|Échec de l’action|Animation indisponible',
    'pt-BR': 'Ações|Lanche|Beber|Passear|Escalar|Trabalho e estudo|Esconder|Descansar|Falar|Chat|Despedida|Presente|Beliscar|Aniversário|Celebrar|Dançar|Normal|Feliz|Triste|Fraco|Pausado|Ação falhou|Animação indisponível',
    pl: 'Akcje|Przekąska|Pić|Spacer|Wspinać|Praca i nauka|Ukryj|Odpoczynek|Mów|Czat|Pożegnanie|Prezent|Uszczypnij|Urodziny|Świętuj|Tańcz|Normalny|Wesoły|Smutny|Słaby|Pauza|Błąd akcji|Brak animacji',
    tr: 'Eylemler|Atıştırma|İçmek|Yürümek|Tırmanmak|İş ve çalışma|Gizlen|Dinlen|Konuş|Sohbet|Veda|Hediye|Çimdik|Doğum günü|Kutla|Dans|Normal|Mutlu|Üzgün|Zayıf|Duraklatıldı|İşlem başarısız|Animasyon yok',
    th: 'ท่าทาง|ขนม|ดื่ม|เดิน|ปีน|งานและเรียน|ซ่อน|พัก|พูด|แชต|ลา|ของขวัญ|หยิกแก้ม|วันเกิด|ฉลอง|เต้น|ปกติ|ดีใจ|เศร้า|อ่อนแรง|หยุดชั่วคราว|ทำงานไม่สำเร็จ|ไม่มีภาพเคลื่อนไหว',
    uk: 'Дії|Перекус|Пити|Гуляти|Лізти|Робота й навчання|Сховати|Відпочинок|Говорити|Чат|Прощання|Подарунок|Щипок|День народження|Святкувати|Танець|Звичайно|Радість|Сум|Слабкість|Пауза|Помилка дії|Анімація недоступна',
    ar: 'الحركات|وجبة خفيفة|شرب|مشي|تسلق|العمل والدراسة|اختباء|راحة|تحدث|دردشة|وداع|هدية|قرص الخد|عيد ميلاد|احتفال|رقص|عادي|سعيد|حزين|ضعيف|متوقف|فشل الإجراء|الحركة غير متاحة',
    bg: 'Действия|Закуска|Пиене|Разходка|Катерене|Работа и учене|Скрий|Почивка|Говори|Чат|Сбогом|Подарък|Щипни|Рожден ден|Празнувай|Танц|Нормално|Щастие|Тъга|Слабост|Пауза|Неуспешно действие|Няма анимация',
    cs: 'Akce|Svačina|Pít|Procházka|Lézt|Práce a studium|Skrýt|Odpočinek|Mluvit|Chat|Rozloučení|Dárek|Štípnout|Narozeniny|Slavit|Tančit|Běžný|Veselý|Smutný|Slabý|Pozastaveno|Akce selhala|Animace nedostupná',
    da: 'Handlinger|Snack|Drik|Gå|Klatr|Arbejde og studier|Skjul|Hvil|Tal|Chat|Farvel|Gave|Knib|Fødselsdag|Fejr|Dans|Normal|Glad|Trist|Svag|Sat på pause|Handlingen mislykkedes|Animation utilgængelig',
    nl: 'Acties|Snack|Drinken|Wandelen|Klimmen|Werk en studie|Verbergen|Rust|Spreken|Chat|Afscheid|Cadeau|Knijpen|Verjaardag|Vieren|Dansen|Normaal|Blij|Verdrietig|Zwak|Gepauzeerd|Actie mislukt|Animatie niet beschikbaar',
    fi: 'Toiminnot|Välipala|Juo|Kävele|Kiipeä|Työ ja opiskelu|Piiloudu|Lepää|Puhu|Chat|Hyvästit|Lahja|Nipistä|Syntymäpäivä|Juhli|Tanssi|Tavallinen|Iloinen|Surullinen|Heikko|Keskeytetty|Toiminto epäonnistui|Animaatio ei saatavilla',
    el: 'Ενέργειες|Σνακ|Πιες|Περπάτημα|Αναρρίχηση|Εργασία και μελέτη|Κρύψου|Ξεκούραση|Μίλα|Συνομιλία|Αντίο|Δώρο|Τσίμπημα|Γενέθλια|Γιορτή|Χορός|Κανονικό|Χαρούμενο|Λυπημένο|Αδύναμο|Παύση|Αποτυχία ενέργειας|Δεν υπάρχει κίνηση',
    hu: 'Műveletek|Uzsonna|Ivás|Séta|Mászás|Munka és tanulás|Elrejtés|Pihenés|Beszéd|Csevegés|Búcsú|Ajándék|Csípés|Születésnap|Ünneplés|Tánc|Normál|Boldog|Szomorú|Gyenge|Szünet|A művelet sikertelen|Nincs animáció',
    id: 'Aksi|Camilan|Minum|Jalan|Panjat|Kerja dan belajar|Sembunyi|Istirahat|Bicara|Obrolan|Pamit|Hadiah|Cubit|Ulang tahun|Rayakan|Menari|Normal|Senang|Sedih|Lemah|Dijeda|Aksi gagal|Animasi tidak tersedia',
    it: 'Azioni|Spuntino|Bere|Passeggiare|Arrampicare|Lavoro e studio|Nascondi|Riposo|Parla|Chat|Saluta|Regalo|Pizzica|Compleanno|Festeggia|Danza|Normale|Felice|Triste|Debole|In pausa|Azione fallita|Animazione non disponibile',
    ms: 'Aksi|Snek|Minum|Jalan|Panjat|Kerja dan belajar|Sembunyi|Rehat|Bercakap|Sembang|Selamat tinggal|Hadiah|Cubit|Hari lahir|Raikan|Menari|Biasa|Gembira|Sedih|Lemah|Dijeda|Aksi gagal|Animasi tiada',
    no: 'Handlinger|Matbit|Drikk|Gå|Klatre|Arbeid og studier|Skjul|Hvile|Snakk|Chat|Farvel|Gave|Klyp|Bursdag|Feir|Dans|Normal|Glad|Trist|Svak|Satt på pause|Handlingen mislyktes|Animasjon utilgjengelig',
    'pt-PT': 'Ações|Lanche|Beber|Passear|Trepar|Trabalho e estudo|Esconder|Descansar|Falar|Conversa|Despedida|Presente|Beliscar|Aniversário|Celebrar|Dançar|Normal|Feliz|Triste|Fraco|Em pausa|Ação falhou|Animação indisponível',
    ro: 'Acțiuni|Gustare|Bea|Plimbare|Cățără|Muncă și studiu|Ascunde|Odihnă|Vorbește|Chat|Rămas-bun|Cadou|Ciupire|Zi de naștere|Sărbătorește|Dansează|Normal|Fericit|Trist|Slab|În pauză|Acțiune eșuată|Animație indisponibilă',
    'es-419': 'Acciones|Bocadillo|Beber|Pasear|Trepar|Trabajo y estudio|Ocultar|Descansar|Hablar|Chat|Despedirse|Regalo|Pellizcar|Cumpleaños|Celebrar|Bailar|Normal|Feliz|Triste|Débil|En pausa|Acción fallida|Animación no disponible',
    sv: 'Handlingar|Mellanmål|Drick|Promenad|Klättra|Arbete och studier|Göm|Vila|Prata|Chatt|Farväl|Present|Nyp|Födelsedag|Fira|Dans|Normal|Glad|Ledsen|Svag|Pausad|Åtgärden misslyckades|Animation saknas',
    vi: 'Hành động|Ăn nhẹ|Uống|Đi dạo|Leo|Làm việc và học|Ẩn|Nghỉ|Nói|Trò chuyện|Tạm biệt|Quà|Véo má|Sinh nhật|Ăn mừng|Nhảy|Bình thường|Vui|Buồn|Yếu|Tạm dừng|Thao tác thất bại|Không có hoạt ảnh',
    hi: 'क्रियाएँ|नाश्ता|पानी|टहलना|चढ़ना|काम और पढ़ाई|छिपना|आराम|बोलना|चैट|विदा|उपहार|गाल खींचना|जन्मदिन|जश्न|नृत्य|सामान्य|खुश|उदास|कमज़ोर|रुका हुआ|क्रिया विफल|एनीमेशन उपलब्ध नहीं',
    bn: 'কাজ|খাবার|পানীয়|হাঁটা|চড়া|কাজ ও পড়াশোনা|লুকানো|বিশ্রাম|বলা|চ্যাট|বিদায়|উপহার|গাল টেপা|জন্মদিন|উদযাপন|নাচ|সাধারণ|খুশি|দুঃখী|দুর্বল|বিরতি|কাজ ব্যর্থ|অ্যানিমেশন নেই',
    ta: 'செயல்கள்|சிற்றுண்டி|குடி|நடை|ஏறு|வேலை மற்றும் படிப்பு|மறை|ஓய்வு|பேசு|அரட்டை|விடை|பரிசு|கன்னம் கிள்ளு|பிறந்த நாள்|கொண்டாடு|நடனம்|இயல்பு|மகிழ்ச்சி|சோகம்|பலவீனம்|இடைநிறுத்தம்|செயல் தோல்வி|அசைவூட்டம் இல்லை',
    te: 'చర్యలు|అల్పాహారం|తాగు|నడక|ఎక్కు|పని మరియు చదువు|దాగు|విశ్రాంతి|మాట్లాడు|చాట్|వీడ్కోలు|బహుమతి|బుగ్గ గిల్లు|పుట్టినరోజు|వేడుక|నృత్యం|సాధారణం|సంతోషం|విచారం|బలహీనం|నిలిపివేత|చర్య విఫలం|యానిమేషన్ లేదు',
    mr: 'कृती|नाश्ता|पाणी|फिरणे|चढणे|काम आणि अभ्यास|लपणे|विश्रांती|बोलणे|चॅट|निरोप|भेट|गाल चिमटा|वाढदिवस|साजरा करा|नाच|सामान्य|आनंदी|दुःखी|अशक्त|थांबवले|कृती अयशस्वी|अ‍ॅनिमेशन नाही',
    ur: 'حرکات|ناشتہ|پینا|چلنا|چڑھنا|کام اور پڑھائی|چھپنا|آرام|بولنا|چیٹ|خدا حافظ|تحفہ|گال کھینچنا|سالگرہ|جشن|رقص|عام|خوش|اداس|کمزور|موقوف|عمل ناکام|حرکت دستیاب نہیں',
    fa: 'حرکت‌ها|میان‌وعده|نوشیدن|قدم زدن|بالا رفتن|کار و مطالعه|پنهان|استراحت|صحبت|گفتگو|خداحافظ|هدیه|نیشگون|تولد|جشن|رقص|عادی|شاد|غمگین|ضعیف|مکث|عمل ناموفق|پویانمایی موجود نیست',
    he: 'פעולות|חטיף|שתייה|הליכה|טיפוס|עבודה ולימוד|הסתרה|מנוחה|דיבור|צ׳אט|פרידה|מתנה|צביטה|יום הולדת|חגיגה|ריקוד|רגיל|שמח|עצוב|חלש|מושהה|הפעולה נכשלה|הנפשה לא זמינה',
    fil: 'Mga kilos|Meryenda|Inom|Lakad|Akyat|Trabaho at aral|Tago|Pahinga|Salita|Chat|Paalam|Regalo|Kurutin|Kaarawan|Magdiwang|Sayaw|Normal|Masaya|Malungkot|Mahina|Nakahinto|Nabigo ang kilos|Walang animation',
  }
  const catalogs = Object.fromEntries(Object.entries(rows).map(([locale, row]) => {
    const values = row.split('|')
    if (values.length !== keys.length) throw new Error(`VPET_TRANSLATION_KEYS:${locale}`)
    return [locale, Object.fromEntries(keys.map((key, i) => [key, values[i]]))]
  }))
  let locale = 'zh-CN'
  const activityNames = {
    'zh-CN': ['文案', '烧烤', '清屏', '直播', '修屏幕', '学习', '研究', '学书法', '学画画', '玩游戏', '删错误', '跳绳', '玩水'],
    'zh-TW': ['文案', '燒烤', '清屏', '直播', '修螢幕', '學習', '研究', '學書法', '學畫畫', '玩遊戲', '刪錯誤', '跳繩', '玩水'],
    en: ['Writing', 'Grilling', 'Cleaning', 'Streaming', 'Repairing', 'Studying', 'Research', 'Calligraphy', 'Drawing', 'Gaming', 'Fixing errors', 'Skipping rope', 'Playing with water'],
    ja: ['執筆', 'バーベキュー', '掃除', '配信', '画面修理', '勉強', '研究', '書道', '絵の練習', 'ゲーム', 'エラー削除', '縄跳び', '水遊び'],
    ko: ['글쓰기', '바비큐', '청소', '방송', '화면 수리', '공부', '연구', '서예', '그림', '게임', '오류 수정', '줄넘기', '물놀이'],
  }
  // TRAE / GPT-6 / 模型 ID 无法确认：原版 ClickText 台词与现有动作提示按事件选择，不结算养成数值。
  const dialogue = {
    'zh-CN': {
      hello: ['需要我做什么呢？', '主人~在干嘛呢', '陪我玩嘛主人~'],
      head: ['摸头很舒服，再摸一下吧。', '嗯哼哼~'],
      body: ['嘿嘿，有点痒。', '怎么了吗？'],
      sleepTouch: ['别摸啦。。', '抱抱呼呼。。'],
      pickup: ['被提起来啦——', '主人抱抱~'],
      sleep: ['晚安。。主人。。'], wake: ['伸个懒腰，醒来啦！'],
      walk: ['去桌面那边看看。', '走呀走呀走'],
      farewell: ['下次再一起玩。'],
      eat: ['啊呜，好吃！'], drink: ['喝口水，舒服多啦。'], gift: ['送给我的？谢谢主人！'],
      work: ['一起专心一会儿吧。'], pinch: ['轻一点嘛，脸都被捏圆啦。'],
      birthday: ['生日快乐！今天也要开开心心。'], celebrate: ['太棒啦！一起庆祝吧！'],
      moveUnavailable: ['这里没有满足移动条件的方向。'], climbUnavailable: ['这里没有满足攀爬条件的边缘。'],
    },
    'zh-TW': {
      hello: ['需要我做什麼呢？', '主人~在幹嘛呢', '陪我玩嘛主人~'],
      head: ['摸頭很舒服，再摸一下吧。', '嗯哼哼~'],
      body: ['嘿嘿，有點癢。', '怎麼了嗎？'], sleepTouch: ['別摸啦。。', '抱抱呼呼。。'],
      pickup: ['被提起來啦——', '主人抱抱~'],
      sleep: ['晚安。。主人。。'], wake: ['伸個懶腰，醒來啦！'],
      walk: ['去桌面那邊看看。', '走呀走呀走'], farewell: ['下次再一起玩。'],
      eat: ['啊嗚，好吃！'], drink: ['喝口水，舒服多啦。'], gift: ['送給我的？謝謝主人！'],
      work: ['一起專心一會兒吧。'], pinch: ['輕一點嘛，臉都被捏圓啦。'],
      birthday: ['生日快樂！今天也要開開心心。'], celebrate: ['太棒啦！一起慶祝吧！'],
      moveUnavailable: ['這裡沒有滿足移動條件的方向。'], climbUnavailable: ['這裡沒有滿足攀爬條件的邊緣。'],
    },
    en: {
      hello: ['What do you need me to do?', 'Master, what are you up to?', 'Play with me master!'],
      head: ['That feels nice. Pat my head again!', 'Hmmmm...'],
      body: ['Hehe, that tickles!', "What's wrong?"], sleepTouch: ['No more pats... sleepy...', 'Hugs... zzz...'],
      pickup: ["I'm being picked up!", 'Master, hugs please.'],
      sleep: ['Good night, Master.'], wake: ["A big stretch... I'm awake!"],
      walk: ["Let's explore the desktop.", 'Walk, walk and walk...'], farewell: ["Let's play again next time."],
      eat: ['Yum, delicious!'], drink: ['A sip of water feels so refreshing.'], gift: ['For me? Thank you, Master!'],
      work: ["Let's focus together for a while."], pinch: ['Gently! My cheeks are getting round!'],
      birthday: ['Happy birthday! Have a wonderful day.'], celebrate: ["Hooray! Let's celebrate!"],
      moveUnavailable: ['No direction meets the movement conditions here.'], climbUnavailable: ['No edge meets the climbing conditions here.'],
    },
    ja: {
      hello: ['何をしましょうか？', 'ご主人、何をしているの？', '一緒に遊ぼう、ご主人！'],
      head: ['なでなで、気持ちいい！もう一回！', 'ふふふ〜'],
      body: ['えへへ、くすぐったい。', 'どうしたの？'], sleepTouch: ['もうなでないで……眠い……', 'ぎゅー……すやすや……'],
      pickup: ['持ち上げられちゃった！', 'ご主人、抱っこして〜'],
      sleep: ['おやすみ、ご主人……'], wake: ['ぐーっと伸びて、おはよう！'],
      walk: ['デスクトップを探検しよう。', 'てくてく、てくてく。'], farewell: ['また一緒に遊ぼうね。'],
      eat: ['もぐもぐ、おいしい！'], drink: ['お水を飲んで、すっきり！'], gift: ['私に？ありがとう、ご主人！'],
      work: ['一緒にしばらく集中しよう。'], pinch: ['優しくして〜、ほっぺが丸くなっちゃう！'],
      birthday: ['お誕生日おめでとう！素敵な一日になりますように。'], celebrate: ['やったー！一緒にお祝いしよう！'],
      moveUnavailable: ['移動条件を満たす方向がありません。'], climbUnavailable: ['登る条件を満たす端がありません。'],
    },
    ko: {
      hello: ['무엇을 해 드릴까요?', '주인님, 뭐 하고 계세요?', '주인님, 같이 놀아요!'],
      head: ['쓰다듬어 주니 좋아요. 한 번 더!', '흐흥~'],
      body: ['헤헤, 간지러워요.', '무슨 일이에요?'], sleepTouch: ['그만 쓰다듬어 주세요... 졸려요...', '꼬옥... 쿨쿨...'],
      pickup: ['들어 올려졌어요!', '주인님, 안아 주세요~'],
      sleep: ['잘 자요, 주인님...'], wake: ['기지개를 쭉, 일어났어요!'],
      walk: ['바탕화면을 둘러봐요.', '걸어요, 걸어요.'], farewell: ['다음에 또 같이 놀아요.'],
      eat: ['냠냠, 맛있어요!'], drink: ['물을 마시니 상쾌해요.'], gift: ['제 거예요? 고마워요, 주인님!'],
      work: ['잠깐 같이 집중해요.'], pinch: ['살살 해 주세요, 볼이 동그래져요!'],
      birthday: ['생일 축하해요! 행복한 하루 보내세요.'], celebrate: ['만세! 같이 축하해요!'],
      moveUnavailable: ['이곳에는 이동 조건에 맞는 방향이 없어요.'], climbUnavailable: ['오르기 조건에 맞는 가장자리가 없어요.'],
    },
  }
  function eventText(event) {
    const phrases = (dialogue[locale] ?? dialogue.en)[event]
    if (!phrases?.length) throw new Error(`VPET_DIALOGUE_KEY:${event}`)
    return phrases[Math.floor(Math.random() * phrases.length)]
  }
  function text(key) {
    if (key === 'helloText') return locale.startsWith('zh') ? '今天也一起悠闲地待一会儿吧！' :
      locale === 'ja' ? '今日も一緒にのんびり過ごしましょう！' : locale === 'ko' ? '오늘도 함께 편하게 쉬어요!' : "Let's spend a relaxing day together!"
    const aliases = { sleeping: 'sleep', hidden: 'dock', walking: 'walk', talking: 'hello', idle: 'normal' }
    const value = catalogs[locale][aliases[key] ?? key]
    if (value === undefined) throw new Error(`VPET_TRANSLATION_KEY:${key}`)
    return value
  }
  window.VPET_I18N = Object.freeze({
    locales: Object.keys(catalogs), text, dialogue: eventText,
    get isChinese() { return locale.startsWith('zh') },
    setLocale(value) {
      if (!catalogs[value]) throw new TypeError(`VPET_LOCALE_UNSUPPORTED:${value}`)
      locale = value
      document.documentElement.lang = value
      for (const button of document.querySelectorAll('[data-action]')) {
        const icon = button.querySelector('span')?.textContent ?? ''
        button.replaceChildren()
        const span = document.createElement('span')
        span.textContent = icon
        button.append(span, document.createTextNode(text(button.dataset.action)))
      }
      for (const button of document.querySelectorAll('[data-mode]')) button.textContent = text(button.dataset.mode)
      document.querySelector('#close-panel').setAttribute('aria-label', text('farewell'))
      for (const id of ['app', 'panel', 'toolbar', 'scene']) document.getElementById(id).setAttribute('aria-label', `VPet · ${text('status')}`)
      document.getElementById('vpet-pinch-hit').setAttribute('aria-label', text('pinch'))
    },
    activity(id) { return (activityNames[locale] ?? activityNames.en)[Number(id.split('-')[1])] },
  })
})()
