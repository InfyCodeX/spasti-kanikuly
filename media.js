window.QUIZ_MEDIA = {
  "title": "Спасти каникулы!",
  "character": {
    "name": "Снежная королева",
    "file": "assets/images/queen.png",
    "size": [
      1122,
      1402
    ],
    "transparent": true
  },
  "music": [
    {
      "id": "lobby",
      "choice": 3,
      "title": "Мандарины",
      "scene": "Старт и ввод команд",
      "file": "assets/audio/music/03_lobby.mp3",
      "durationSec": 24.0,
      "loop": true,
      "suggestedVolume": 0.55
    },
    {
      "id": "freeze",
      "choice": 6,
      "title": "Ледяной бит",
      "scene": "Появление Королевы и заморозка",
      "file": "assets/audio/music/06_freeze.mp3",
      "durationSec": 12.0,
      "loop": false,
      "suggestedVolume": 0.3
    },
    {
      "id": "round1",
      "choice": 8,
      "title": "На цыпочках",
      "scene": "Раунд 1 · Кино наоборот",
      "file": "assets/audio/music/08_round1.mp3",
      "durationSec": 26.7,
      "loop": true,
      "suggestedVolume": 0.55
    },
    {
      "id": "round3",
      "choice": 11,
      "title": "Ледяная улика",
      "scene": "Раунд 3 · Смотри в оба",
      "file": "assets/audio/music/11_round3.mp3",
      "durationSec": 20.0,
      "loop": true,
      "suggestedVolume": 0.55
    },
    {
      "id": "round4",
      "choice": 15,
      "title": "Санки без тормозов",
      "scene": "Раунд 4 · Крокодил, один показ",
      "file": "assets/audio/music/15_round4.mp3",
      "durationSec": 60.0,
      "loop": false,
      "suggestedVolume": 0.55
    },
    {
      "id": "thaw",
      "choice": 17,
      "title": "Королева не при делах",
      "scene": "Разморозка календаря",
      "file": "assets/audio/music/17_thaw.mp3",
      "durationSec": 12.0,
      "loop": false,
      "suggestedVolume": 0.55
    },
    {
      "id": "podium",
      "choice": 20,
      "title": "Дискотека на пьедестале",
      "scene": "Награждение и пьедестал",
      "file": "assets/audio/music/20_podium.mp3",
      "durationSec": 15.0,
      "loop": false,
      "suggestedVolume": 0.55
    }
  ],
  "round2": {
    "title": "Где-то я это слышал",
    "plays": 2,
    "pauseBetweenMs": 3000,
    "answerSeconds": 25,
    "items": [
      {
        "number": 1,
        "file": "assets/audio/round2/q01.mp3",
        "durationSec": 6.0,
        "prompt": "Какая игра зашифрована в этих звуках?",
        "answer": "Minecraft",
        "note": "Нужно название игры, а не перечисление звуков."
      },
      {
        "number": 2,
        "file": "assets/audio/round2/q02.mp3",
        "durationSec": 6.0,
        "prompt": "Какая игра зашифрована в этих звуках?",
        "answer": "Brawl Stars",
        "note": "Подойдёт «Бравл Старс»."
      },
      {
        "number": 3,
        "file": "assets/audio/round2/q03.mp3",
        "durationSec": 6.5,
        "prompt": "Из какого мультфильма этот звук?",
        "answer": "Черепашки-ниндзя",
        "note": "Заставка. Год не спрашивать."
      },
      {
        "number": 4,
        "file": "assets/audio/round2/q04.mp3",
        "durationSec": 6.0,
        "prompt": "Из какого мультфильма этот звук?",
        "answer": "Губка Боб",
        "note": "Шаги. Подойдёт «Спанч Боб»."
      },
      {
        "number": 5,
        "file": "assets/audio/round2/q05.mp3",
        "durationSec": 9.5,
        "prompt": "Как называется песня?",
        "answer": "Шадэ",
        "note": "Принимать и «Шаде»."
      },
      {
        "number": 6,
        "file": "assets/audio/round2/q06.mp3",
        "durationSec": 8.0,
        "prompt": "Как называется песня?",
        "answer": "Тону",
        "note": "Исполнитель не обязателен."
      },
      {
        "number": 7,
        "file": "assets/audio/round2/q07.mp3",
        "durationSec": 9.6,
        "prompt": "Как называется песня?",
        "answer": "БИЗИ",
        "note": "Регистр не важен."
      }
    ]
  },
  "round3": {
    "round": 3,
    "title": "Смотри в оба",
    "instructions": "Сначала видны только вопросы. Для вопросов № 5–8 показать только viewport [x,y,ширина,высота] в исходных пикселях. При общей проверке — полная картинка и ответ. Время стартует после загрузки, переход вручную.",
    "items": [
      {
        "number": 1,
        "file": "assets/images/round3/Quiz_3_01.png",
        "size": [
          1672,
          941
        ],
        "viewport": null,
        "group": "Бюро находок",
        "prompt": "Кто забыл эти вещи?",
        "instruction": "Запишите имя персонажа.",
        "seconds": 30,
        "answer": "Уэнсдей",
        "note": "Засчитывать также «Вэнсдей», «Уэнздей» и Wednesday Addams."
      },
      {
        "number": 2,
        "file": "assets/images/round3/Quiz_3_02.png",
        "size": [
          1672,
          941
        ],
        "viewport": null,
        "group": "Бюро находок",
        "prompt": "Кто забыл эти вещи?",
        "instruction": "Запишите имя персонажа.",
        "seconds": 30,
        "answer": "Человек-паук",
        "note": "Засчитывать и «Питер Паркер»."
      },
      {
        "number": 3,
        "file": "assets/images/round3/Quiz_3_03.png",
        "size": [
          1672,
          941
        ],
        "viewport": null,
        "group": "Бюро находок",
        "prompt": "Кто забыл эти вещи?",
        "instruction": "Запишите имя персонажа.",
        "seconds": 30,
        "answer": "Джуди Хопс",
        "note": "Принимаем «Джуди» или «крольчиха-полицейская из Зверополиса»."
      },
      {
        "number": 4,
        "file": "assets/images/round3/Quiz_3_04.png",
        "size": [
          1672,
          941
        ],
        "viewport": null,
        "group": "Бюро находок",
        "prompt": "Кто забыл эти вещи?",
        "instruction": "Запишите имя персонажа.",
        "seconds": 30,
        "answer": "Гринч",
        "note": "Мешок и колпак могли принадлежать Санте, а единственный рог Гринч привязал псу Максу."
      },
      {
        "number": 5,
        "file": "assets/images/round3/Quiz_3_05.webp",
        "size": [
          531,
          531
        ],
        "viewport": [
          119,
          135,
          288,
          162
        ],
        "group": "Узнай по фрагменту",
        "prompt": "Кто в кадре?",
        "instruction": "Напишите, кого вы видите и во что он одет.",
        "seconds": 30,
        "answer": "Чёрный кот в капюшоне",
        "note": "Нужны две детали: кот и капюшон. «Кот в худи» тоже подходит."
      },
      {
        "number": 6,
        "file": "assets/images/round3/Quiz_3_06.webp",
        "size": [
          2048,
          1024
        ],
        "viewport": [
          707,
          90,
          640,
          360
        ],
        "group": "Узнай по фрагменту",
        "prompt": "Как зовут героиню мема?",
        "instruction": "Запишите имя персонажа, а не название напитка.",
        "seconds": 30,
        "answer": "Балерина Капучина",
        "note": "Принимаем «Балерина Капучино» и Ballerina Cappuccina. Одного слова «кофе» мало."
      },
      {
        "number": 7,
        "file": "assets/images/round3/Quiz_3_07.webp",
        "size": [
          1300,
          1000
        ],
        "viewport": [
          652,
          514,
          272,
          153
        ],
        "group": "Крупным планом",
        "prompt": "Что на фото?",
        "instruction": "Какое растение попало в кадр?",
        "seconds": 30,
        "answer": "Ёлка",
        "note": "Подойдут «ель», «ёлка» или «новогодняя ёлка»."
      },
      {
        "number": 8,
        "file": "assets/images/round3/Quiz_3_08.webp",
        "size": [
          1200,
          660
        ],
        "viewport": [
          383,
          109,
          496,
          279
        ],
        "group": "Крупным планом",
        "prompt": "Что на фото?",
        "instruction": "Какой фрукт обычно покупают к Новому году?",
        "seconds": 30,
        "answer": "Мандарин",
        "note": "«Мандаринка» и «мандарины» тоже засчитываем."
      }
    ]
  }
};
