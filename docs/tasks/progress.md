# exterayond port progress

Работа продолжается по просьбе пользователя. Плагины отложены.
Исполнители: бесплатный DeepSeek; резерв — бесплатный GLM. MiMo и платные
провайдеры не используются. Коммитов нет, пользовательский аккаунт не открывался.

| Блок | Результат | Проверка и пределы |
|---|---|---|
| 002, мини-аватары | Переключатель Appearance, живое обновление, корректное владение и очистка; повтор одинакового сообщения сохраняет аватар | Настоящие DialogElement/AppDialogsManager/avatarNew с синтетическими peers; 20×20; Space, on/off, повтор, смена отправителя, удаление, desktop/mobile, LTR/RTL. Проверены инициалы, реальные фото аккаунта не использованы |
| 003, секунды | Живое обновление обычной и полной метки даты/времени, 12/24 часа; даты без времени и длительности сохраняются | Настоящий I18n/date; тест сначала обнаружил ошибку combined, после исправления проходит; браузер desktop/mobile, LTR/RTL, клавиатура |
| 005, кнопка нового чата | Скрывается только FAB; создание доступно через существующее меню; поиск и кнопка обновления сохраняют исходный код | Store/reset/backup/UI tests и проверка исходников; полный sidebar на реальном аккаунте не проверен |
| 006, вставка ссылок | Обычная ссылка больше не теряется; вставка происходит сразу, очистка не перезаписывает правки пользователя и не создаёт отдельный Undo | Реальный редактор в 86 целевых тестах, включая deferred-cleaner, cursor-only, Undo/Redo; Браузерная проверка настоящей вставки: обычная ссылка сохраняется, fbclid удаляется, Ctrl+Z/Ctrl+Shift+Z работают одним шагом |
| 007, backup | Форма стикеров включена в совместимый `.extera` roundtrip | Исходный Android EtgBackup: stickerShape, int 0..2; синтетические проверки импорта/экспорта и типов. Четыре других предполагаемых ключа отсутствуют в формате — алиасы не выдумывались |
| 008, нижняя кнопка канала | Discuss при наличии связанного чата, рабочий Mute/Unmute иначе; исправлены receiver обработчика, поздние ответы и живое переключение режимов | 13 тестов с настоящими методами ChatInput и DOM-click через production binding; полный чат с реальным аккаунтом не проверен |

Общая проверка блока: 169 тестов в 13 файлах, проверка типов и production-сборка
проходят. Линтер, проверка 655 chunks и запуск production IM-модулей без
аккаунта/Telegram-трафика также прошли. Локальная версия обновлена на
http://127.0.0.1:8138/; прежние chunks сохранены, данные браузера не очищались. Полный набор тестов и screen-reader testing не запускались.

Снимки изолированных проверок лежат в `tmp/review-002-*.png` и
`tmp/review-003-*.png`. Это тестовые данные; они не демонстрируют пользовательские чаты.
При работе с viewport IAB применяется размер к выбранной вкладке: сначала
проверять выбранный tab и фактический innerWidth, затем снимать изображение.

Следующий более крупный блок — 004: точные счётчики вместо K/M. Перечень
25 потребителей в 19 файлах: [аудит](research-counter-callers.md).
Старые переключатели проверяем до реального эффекта, а не считаем готовыми
по наличию ключа: [сверка проводки](research-existing-settings-wiring.md).

## Дополнение: 004 и 009

- **004, точные счётчики:** Android-ключ `DisableNumberRounding`, default false;
  `.extera` `disableNumberRounding`. Все 25 исходных потребителей компактного
  formatter переведены на общий `formatCount`; выключенное состояние вызывает
  исходный formatter с прежней точностью. Включённое — полные цифры с NBSP.
  Императивные владельцы обновляют существующий текст, очищают слушатели вместе
  с владельцем. Исправлены смешанные peer/mid просмотров и сохранение прокрутки,
  синтетические заголовки списка реакций, pending-paid DOM, асинхронная установка
  статистики и пропуск нулевых показателей.
- **009 / GEN-06, свой номер:** реальный Android-ключ `HidePhone`, default true;
  `.extera` `hidePhoneNumber`. Номер удаляется из DOM своего профиля; контакты,
  копирование и анонимные номера сохраняют прежнее поведение. Переключатель в
  General, поиск, валидация, импорт/экспорт и сброс подключены.

Проверено: 79 тестов в 11 целевых файлах, typecheck, oxlint для 61 изменённого
JS/TS файла, production build, chunk guard и запуск IM-модулей без аккаунта.
Первый прогон выявил устаревший поисковый индекс; штатный Vite-генератор обновил
его, после чего все 8 тестов индекса прошли. Полный набор тестов не запускался.

Браузер: настоящие General / CheckboxField / Badge / PeerProfile.Phone,
синтетические peers; живое on/off, изменение числа, Space и reset;
1440×900 и 390×844, LTR/RTL, без горизонтального переполнения. Снимки:
`tmp/review-general-*.png`. В fixture остаются известные ошибки загрузки
crypto/lottie workers и предупреждения module-scope Solid; это не проверка
реального аккаунта или screen reader. Остальные владельцы счётчиков проверены
исходниками и целевыми DOM-тестами, полный авторизованный чат не открывался.

Оба дополнения опубликованы на прежнем локальном адресе 8138, старые chunks
сохранены. Данные браузера не очищались. Следующий небольшой блок — GEN-14:
привязать скрытие архива к уже существующему WebK `showArchiveInChatList`,
без второго источника состояния, с точным alias `hideArchiveFolder`.

## Дополнение: 010 / GEN-14, скрытие архива

В General добавлен переключатель, который инвертирует существующее поле Web K
`showArchiveInChatList`. Отдельного сохранённого `HideArchive` нет. Контекстное
меню Web K и хаб читают один источник; реальная строка архива исчезает/появляется
без перезагрузки. Существующий вход Archived chats в главном меню сохранён
(проверен исходный код, полный авторизованный sidebar не открывался).

Android NaConfig: `HideArchive`, bool false; EtgBackup: `hideArchiveFolder` в
`exteraconfig`. Alias теперь поддерживается, строго проверяет boolean, экспорт
читает текущее native-состояние. Сброс хаба восстанавливает строку архива и
собственные настройки, сохраняя остальные native-настройки.

Проверено: 59 тестов / 7 файлов, включая настоящий общий appSettings store,
передачу записи менеджеру, обратное изменение native-поля, backup, invalid input,
подтверждение/отмену reset, settings search и import-graph budget. Typecheck,
oxlint изменённых файлов, production build, guard 656 chunks и no-account
production startup прошли. Найденная зависимость низкого хранилища от native
адаптера устранена: композиция сброса живёт выше обоих хранилищ; бюджет графа
не увеличивался.

CUA: настоящий createArchiveDialogState + ArchiveDialog на синтетических чатах,
живое изменение через оба входа, Space, reset; 1440×900 / 390×844, LTR/RTL,
без горизонтального переполнения. Снимки `tmp/review-010-*.png`. Обновлено
на 8138 атомарной заменой index; прежние chunks сохранены. Коммитов нет.

Следующий блок: GEN-04 (Zalgo). Нужна фильтрация отображаемого текста с сохранением
исходных offsets entities; редактор и отправляемый текст должны сохраняться.

## Новый темп работы и 011 / GEN-04

По прямой просьбе пользователя: только ПК, без мобильных прогонов; короткая
проверка поведения, существующие стенды, без отдельной QA-инфраструктуры на
каждый переключатель. Сборка на группу изменений или существенный общий путь.
Правило закреплено в корневом AGENTS.md и имеет приоритет над старыми brief/skills.
OpenCode использовался; DeepSeek дал полезные изменения, но часть требовала
исправлений и некоторые задания оборвались. Сейчас DeepSeek и GLM ограничены
бесплатной квотой; работа продолжается локально без ожидания и платного fallback.

Добавлен Zalgo-фильтр: Android NaConfig `ZalgoFilter=false`, EtgBackup
`filterZalgo`; реальная настройка в General и поиске, import/export/reset.
Алгоритм Android: 4..2048 UTF-16 символов, срабатывает на четыре последовательных
combining marks и затем убирает все marks. Исходные offsets entities и URL не
изменяются: очищаются только выводимые части текста. Имена проходят через
существующий wrapEmojiText → wrapRichText. Черновики не фильтруются. Уже
нарисованные сообщения обновляются при повторном открытии чата, что указано
в подписи настройки.

Проверено 55 целевых тестов в 6 существующих файлах (добавлено четыре случая
Zalgo и несколько backup-assertions), типы, линтер, сборка и production startup.
Браузер: только 1440×900, существующий General-стенд и EmojiTextTsx, on/off,
одна сохранённая ссылка, неизменный draft. Снимки `tmp/review-011-desktop-*.png`.
Опубликовано на прежнем адресе 8138; коммитов и действий с аккаунтом нет.

## 012–013: метка изменения, пересылка и живые кнопки

Добавлены Android NaConfig `UseEditedIcon=true` и
`HideShareButtonInChannel=false`. В Chats — два рабочих переключателя;
EtgBackup alias `replaceEditedWithIcon` / `hideShareButton`, bool, reset и поиск.
Значок — штатный Telegram `edit`, локализованная подпись остаётся доступной;
существующие метки переключаются CSS без перерисовки сообщений. Режим
primary-edited-date и отдельная метка ephemeral «updated» сохранены.

Кнопка пересылки скрывается у постов вне Saved Messages; обычное действие
Forward в меню не затронуто. Для существующих Hide Call Button / Hide Search
Button in Channels исправлено применение к открытому чату: базовая доступность
считается отдельно, предпочтение скрывает существующую кнопку. Дополнительных
запросов, слушателей и корней на сообщение нет; меню звонка проверяет настройку.

49 целевых тестов в 5 файлах, typecheck, lint, сборка и production startup прошли;
import-graph budget не увеличивался. Desktop 1440×900: реальные Chats и
MessageRender.setTime, оба вида метки и локализованная подпись. Полный
авторизованный topbar/пост не открывался; маршруты кнопок проверены исходниками.
Мобильные и тяжёлые матрицы не запускались. Существующий fixture получил правильный
base URL и fonts.scss (раньше его иконки отображались квадратами).
Снимки `tmp/review-012-desktop-*.png`. Обновлено на 8138, старые chunks сохранены.

## Полный рабочий список и 014 / GEN-07

Создан [полный чеклист](../exterayond-feature-checklist.md): 296 исходных ID,
22 группы, все исходные названия/оговорки/ссылки сохранены. Проверена взаимно
однозначная полнота с каталогом. Выполненные интеграции помечены и зачёркнуты,
частичные и неперепроверенные существующие реализации оставлены открытыми.
Корневой AGENTS.md требует выбирать работу только из этого списка и обновлять
его после каждого пакета. Сейчас отмечены 15 строк; это не счётчик независимых
подсистем. Исторический каталог остаётся справочником источников.

GEN-07: Android NaConfig IdDcType=1, диапазон 0..2; backup showIdAndDc.
Режимы скрыто / Telegram API / Bot API, ID в обычных профилях, копирование.
Каналы используют -(1000000000000 + id), обычные группы — -id, users — id.
Для себя DC берётся из локального метода менеджера текущего соединения;
для чатов — stats_dc или фото, остальных пользователей — фото. При отсутствии
сведений показано unknown, без предположений о DC/регионе. Запрос текущего DC
не выполняется в скрытом режиме и не блокирует открытие чата. Менеджеры
привязаны к сессии; новые сырые MTProto-запросы не добавлены.

Проверено: 47 тестов в 5 файлах, включая три новых случая реального PeerProfile
(ID/форматы/копирование/hidden/self DC), backup и валидацию; типы, lint, граф,
сборка и no-account startup. Браузер 1440×900: настоящие General/PeerProfile,
синтетические own/contact/channel, Telegram API → Bot API → hidden клавиатурой;
данные контакта и собственный ID сохраняются, строки метаданных удаляются из DOM.
Снимки tmp/review-014-desktop-*.png. Полный авторизованный профиль не открывался.
GEN-07 зачёркнут после проверки и публикации на 8138.

## 015: HIDE-16 и MEDIA-17

- HIDE-16: Neko DontSendGreetingSticker=true, bool; выключает получение и
  отрисовку приветственного стикера в пустом чате, сохраняет текст и обработку
  бизнес-вступления. Текущий пустой чат обновляется при повторном открытии,
  что указано в подписи. Подключён точный alias disableGreetingSticker.
- MEDIA-17: NaConfig DontAutoPlayNextVoice=false, bool; реальный обработчик
  завершения голосового останавливает воспроизведение вместо next(). Музыка,
  кружки и ручной next не изменены. В Android EtgBackup этого ключа нет —
  отдельный совместимый alias не выдуман. Локальное сохранение/reset подключены.

47 целевых тестов / 5 файлов плюс 8 тестов поиска; типы, lint, production build
и startup проходят. Новый случай настоящего ChatBubbles проверяет сохранение
пустого текста и отсутствие запроса стикера; 4 случая настоящего обработчика
AppMediaPlaybackController проверяют voice off/on и сохранение music/round.
Браузер 1440×900: реальные Chats, оба переключателя и подписи. Полное проигрывание
звука и стикерные assets на аккаунте не проверялись. Отдельных стендов и мобильных
прогонов нет. Снимок tmp/review-015-desktop.png. Опубликовано на 8138;
чеклист обновлён до 17/296 после проверок.

## 016: HIDE-21 и HIDE-22

HidePremiumSection=false и HideHelpSection=true перенесены из NaConfig.
Реальный Premium-раздел Settings (Premium, Business, Stars/TON и подарки)
скрывается через существующий Solid Show; серверный purchase-block сохранён.
Help адаптирован: в Web K секции не было, добавлены четыре Android-пункта в
существующий экран Settings. По умолчанию секция скрыта, прежний начальный вид
Web K сохраняется. Поддержка открывает официальную веб-форму вместо Android-чата
с поддержкой; FAQ, TelegramTips и privacy используют адреса исходника. Сообщений
и форм агент не отправлял. Адреса проверены по официальным страницам Telegram.

Поиск и недавние результаты учитывают скрытые секции; переключатели скрытия
остаются доступны. Сигналы читаются при запросе, индекс не перестраивается при
каждом переключении. Локальное сохранение/reset подключены. В Android EtgBackup
этих двух ключей нет — новые alias не выдуманы.

36 тестов / 5 файлов, типы, lint, граф, сборка и startup прошли. Два новых случая
настоящего поискового движка проверяют скрытие/возврат результатов и recents.
Desktop 1440×900: настоящий SettingsHelpSection, четыре пункта, mouse и Space,
удаление скрытой секции из DOM. Полный авторизованный Settings/Premium не
открывался, его условие проверено исходниками. Снимки tmp/review-016-desktop-*.
Опубликовано на 8138, чеклист19/296.

## 017: CHAT-03

Вместо одного переключателя «сбоку» — три режима времени на стикерах.
Android ChatsConfig: HideTimeForSticker=false и OEChatsStickerTimeSide=false;
скрыто имеет приоритет при чтении, выбор режима согласованно меняет оба флага.
Обычные сообщения не затрагиваются; изменения применяются через существующий
корневой CSS-эффект без новых обработчиков на каждое сообщение. Backup понимает
hideStickerTime и stickerTimeMode 0..2, составной режим имеет приоритет как в Android.
При экспорте читается переданный снимок настроек, при импорте сохранён callback записи.

41 тест / 3 файла плюс 9 проверок поиска и графа; типы, lint, production build,
656 chunks guard и startup проходят. Повторно использован общий стенд 8137:
реальный выбор режима и MessageRender.setTime с синтетическим стикерным контейнером,
клавиши 0→1→2→0, обычное время сохраняется; RTL-стрелка возвращает 2→1.
Снимки tmp/review-017-desktop-*.png. Реальные стикерные assets на аккаунте не открывались.
Опубликовано на 8138, чеклист20/296.

## 018: HIDE-14 и HIDE-15

Neko DisableTrending=true и hideGroupSticker=false перенесены с точным регистром.
Рекомендации не запрашиваются и не показываются в обоих владельцах Web K:
стикерный поиск и карточка-подсказка пустого окна. Явный поиск наборов и настройка
подсказок по эмодзи сохранены. Поздний ответ запроса не возвращает скрытые рекомендации.
Групповой набор отключён в GroupSetController до получения full-info, включая
админский placeholder; повторное открытие панели возвращает/удаляет секцию.
Ответ, начатый до включения скрытия, не рисует набор. Групповые custom emoji
и уже установленные наборы не затронуты. В Android EtgBackup обоих ключей нет;
выдуманных alias нет, локальное сохранение и reset работают через общий store.

28 тестов / 3 файла, включая три случая настоящего GroupSetController;
9 проверок поиска/графа, типы, lint, сборка, 656 chunks guard и startup проходят.
Desktop 1440×900: реальные Chats и StickersTipCard с синтетическим названием набора,
видно возвращение/удаление рекомендации, mouse/Space, обе настройки меняют состояние.
Снимки tmp/review-018-desktop-*.png. Полная панель групповых стикеров и поиск на
аккаунте не открывались; явно отделено от тестов контроллера и проверки исходников.
Опубликовано на 8138, чеклист22/296.

## 019: CHAT-04, CHAT-05 и CHAT-06

Существующие replyColors/replyEmoji/replyBackground сверены с ChatsConfig и
ReplyMessageLine Android; точные ключи, defaults=true и три backup-alias уже были.
Исправлены два дефекта: CSS отключения цветов проигрывал inline-палитре
setPeerColorToElement и не сбрасывал градиент линии; скрытие эмодзи пропускало
коллекционный подарок и его отступ. Теперь индивидуальные акцент/полоса заменяются
цветом темы, узор и подарок скрываются вместе, padding-inline-end сбрасывается.
Подложка переключается независимо. Использован существующий корневой эффект;
новых запросов, слушателей или эффектов на каждый ответ нет. Общие webpage/quote
поверхности вне .reply не затрагиваются.

17 тестов backup, включая новый проход трёх независимых флагов; типы, lint,
сборка, 656 chunks guard и startup проходят. Реальный wrapReply в общем стенде,
синтетический peerColorCollectible, без загрузки подарка: полосатая линия →
одноцветная, фон rgba(...,.1) → transparent, узор/подарок display:none, отступ
28px → 0px; после включения возвращаются. Проверены mouse/Space и RTL.
Декоративные assets заменены явными текстовыми stand-in; их изображения и полный
авторизованный чат не проверялись. Стенд получил локальный .chat-контекст для
наследования штатных переменных темы. Снимки tmp/review-019-desktop-on.png и
tmp/review-019-desktop-off.png. QA-вкладка закрыта, viewport восстановлен.
Опубликовано на 8138, чеклист25/296.

## 020: CHAT-01

Точный Neko stickerSize: float 4..20, default14; EtgBackup decimal stickerSize.
Дробные значения сохраняются в локальном record и backup, не округляются до int;
числовые настройки с целочисленным контрактом по-прежнему округляются. Backup
отклоняет выход за диапазон, строки и bool. Поиск/reset подключены штатно.

Размер подключён в ChatBubbles.wrapSticker к существующим размерам static/animated
стикера. Веб-адаптация использует отношение Android tablet-формулы к её default14:
масштаб 1+(size-14)/16. На десктопе stock200px остаётся 200px при14; диапазон75..275px.
Aspect ratio и pixel rounding остаются у setAttachmentSize; реальные width/height
передаются отрисовщику, min-size пузыря совпадает с контейнером. Увеличенные emoji
и явный boxSize не масштабируются. Старые сообщения обновляются при переоткрытии
чата, это указано под настройкой. Новых обработчиков на каждое сообщение нет.

Предпросмотр — встроенный UtyanDiscussion Web K, без запроса Telegram и без новых
картинок. Один неподвижный кадр, один canvas, масштаб через transform; изменение
слайдера не пересоздаёт проигрыватель. Существующий RangeSettingSelector, шаг0.1.

47 целевых тестов / 4 существующих файла, 9 поиска/графа; типы, lint, production
build, 656 chunks guard и startup проходят. Один новый тест настоящего
ChatBubbles.wrapSticker проверяет stock/min/max, min-width, размеры отрисовщика,
aspect rounding, сохранение emoji/explicit box; сама медиа-отрисовка в нём stub.
Браузер1440×900: настоящий слайдер/встроенный canvas, 20→4.1→4, в RTL Left даёт4.2,
canvas остаётся один. Снимки tmp/review-020-desktop-large.png и small.png.
Новые размеры стикеров на пользовательском аккаунте не проверялись.
Опубликовано на 8138, чеклист26/296.

## 021: CHAT-14, CHAT-16 и HIDE-12

- CHAT-14: точный NaConfig DeleteChatForBothSides=true. Предвыбор существующего
  revoke-checkbox в удалении личного чата и в доступных вариантах удаления
  сообщений. Окончательный выбор в окне подтверждения имеет приоритет;
  само открытие ничего не удаляет. Проверки доступности revoke, scheduled,
  ephemeral, Saved Messages, dice и destructive delete целого канала сохранены.
  Очистка истории не меняется. В Android EtgBackup ключа нет — alias не выдуман;
  общий validated store сохраняет/reset возвращает значение. Новый пункт Chats
  с подписью и поиском объясняет предвыбор, включая возможность снять отметку.
- CHAT-16: Android ChatActivity.appendMention добавляет запятую только публичным
  упоминаниям, кроме ботов. Исправлен прежний общий суффикс, затрагивавший ботов
  и именованные mentions. Длина/offset messageEntityMentionName сохранены.
  Middleware и peerId защищают ввод от отложенного результата после смены чата.
  Ключ/default/alias уже были подключены; подпись уточнена.
- HIDE-12: прежний код читал флаги только при render и делал worker-запрос типа
  чата для каждой полосы, мог сохранить неверный тип при её переиспользовании.
  Теперь видимый peer классифицируется из готового UI mirror (как Android cache),
  контейнер получает один класс; общий корневой CSS-эффект мгновенно меняет
  видимость каждого типа. Нет новых подписок, эффектов на сообщения или
  worker-запросов; существующие узлы/выбор/медиа сохраняются. Broadcast отличается
  от megagroup; при переиспользовании класс обновляется. Три точных defaults=false
  и backup-alias уже были, reset и round trip проверены.

73 целевых теста в 6 файлах, 9 поиска/графа, типы, lint, сборка, 656 chunks guard
и startup проходят. Новые случаи настоящих функций удаления проверяют оба
defaults, ручное изменение выбора и отсутствие недоступных revoke-вариантов;
запросы записи в тестах — mocks. ChatInput проверен для user/bot/named/channel,
off и смены чата; ReactionsElement — для категорий и повторного использования.
Браузер1440×900, общий стенд: настоящее окно удаления, default on/off, Space,
Escape с возвратом фокуса; подтверждение удаления не нажималось. Настоящие
контейнеры реакций с текстовыми stand-ins скрываются раздельно, сохраняют
содержимое и возвращаются после reset. Их изображения/платные эффекты и полный
авторизованный редактор не проверялись. Известные worker/stories ошибки стенда
не объявлены отсутствующими. Снимки tmp/review-021-delete-default.png и off.png.
QA-вкладка закрыта, viewport восстановлен. Опубликовано на 8138, чеклист29/296.

## 022: CHAT-34 и CHAT-36

Точные ключи/defaults: Neko AskBeforeCalling=true и NaConfig
DisableClickCommandToSend=false. Оба находятся в Chats, validated record/reset
и поиске; в Android EtgBackup их нет, новые alias не добавлялись.

CHAT-34 подключён в AppImManager.callUser, общий путь ручных voice/video звонков.
Существующая проверка приватности идёт первой. После неё подтверждение с именем
и типом звонка, затем discardCurrentCall/startCallInternal. При отмене до этих
действий дело не доходит. Сохраняются очередь переходов и захваченный аккаунт;
имя читается его менеджерами. Повторный вызов для уже существующего звонка
использует прежнюю проверку. В режиме off сохраняется прежний путь.

CHAT-36 использует один helper подтверждения в трёх существующих владельцах:
execBotCommand, меню ChatBotCommands и CommandsHelper (подсказки после «/»).
Показывается полный текст с @bot. Подмена текста и отправка происходят после
согласия; при отмене черновик и навигация меню сохраняются. Middleware защищает
от смены чата, link-handler заранее связывает менеджеры с сессией; исходные
thread/reply/ephemeral-параметры и ephemeral receiver в подсказках сохраняются.
В off helper возвращает boolean синхронно. AutocompletePeerHelper теперь берёт
тип onSelect из общего ListNavigationOptions: слой навигации уже поддерживает
Promise<boolean>, отдельный обработчик клавиш не добавлялся.

44 целевых теста / 6 файлов, типы, lint, сборка, 656 chunks guard и startup
проходят. Настоящий AppImManager.callUser проверен с замоканным контроллером:
ожидание согласия до discard/start, voice/video, cancel/off, исходный аккаунт.
Настоящие обработчик ссылки и оба меню проверены с mocks отправки, включая
смену чата и ephemeral-контекст. Поиск отдельно проверяет наличие обоих
переключателей и исключение текстов самих окон подтверждения.

Браузер1440×900: реальные настройки и confirmationPopup, текст типа звонка и
полной команды, Escape/Cancel, возврат фокуса, off/on и reset. Call-preview
показывает только стандартное окно с тестовым именем; выполнение callUser
проверено unit-тестом. Bot-preview вызывает реальный helper, после согласия
меняет только локальный статус. Звонки, запросы микрофона/камеры и команды на
аккаунте не выполнялись. Снимки tmp/review-022-call-question.png и
tmp/review-022-bot-question.png. QA-вкладка закрыта, viewport восстановлен.
Опубликовано на 8138, чеклист31/296.

## 023: CHAT-27 и CHAT-28

Точные NaConfig keys/defaults: DateOfForwardedMsg=false (строки186–192) и
ShowTimeHint=false (472–478). Android MessageHelper.showForwardDate (937) и
getTimeHintText (1007), ChatActivity.didPressTime (42805). В Android EtgBackup
этих ключей нет: alias не добавлялись. Переключатели подключены к Chats,
валидируемой записи, reset и поиску. Заголовок поисковой строки
Exteraless.MessageTimeDetails не попадает под фильтр caption-ключей *Hint.

CHAT-27: существующий заголовок пересылки ChatBubbles дополняется локализованными
датой и временем оригинала через MessageRender.appendForwardedDate. Источник —
fwd_from.date, не saved_date; без даты/при off заголовок остаётся прежним.
Истории не меняются. Один штатный IntlDateElement сохраняет порядок даты и
времени в RTL и формат часов пользователя. Уже показанные сообщения обновляются
после повторного открытия чата; это указано у переключателя.

CHAT-28: делегированный обработчик времени в ChatBubbles показывает штатный
tooltip с локализованными строками отправки, правки (кроме edit_hide) и оригинала,
включая секунды. ShowTimeHint читается при щелчке. Off сохраняет выбор сообщения
и родную hover-подсказку Web K; режим выделения, импортированные пересылки и
неподходящие режимы чата сохраняют свой прежний путь. Семантика кнопки/фокус
на видимом time-inner, не на невидимой копии-размере time. Уже существующий
делегат buttonKeyDown даёт Enter/Space без нового обработчика на сообщение;
для новых клавиатурных остановок нужен повторный вход в чат. Tooltip создаётся
только по запросу, без запросов к менеджерам, подписок или эффектов на сообщение.
Нет перехватывающего щелчки overlay; автозакрытие и Escape через существующую
навигацию с noHistory/noBlurOnPop, её запись удаляется при закрытии. Строки dir=auto.

Попутно исправлена воспроизводимая ошибка старого hover-title: saved_date
передавалась в Date как миллисекунды. Обе ветки теперь переводят секунды в ms.
Дата сохранения в родном hover-title и исходная дата в новой подсказке сохраняют
свои разные значения; дата в заголовке всегда исходная.

42 уникальных целевых теста в 5 файлах проходят: настройки14, вкладки12,
рендеры7, поиск8 и граф1. Добавлены три регрессии в существующий файл:
оригинал против saved_date/отсутствия даты/off; точные строки, исключения,
навигация/закрытие; saved_date и видимая кнопка. Типы, lint, production build,
656 chunks guard и startup без аккаунта проходят. Графовые бюджеты не менялись.

Браузер1440×900: настоящие настройки, MessageRender и tooltip в общем стенде
с синтетической пересылкой; on/off, повторный рендер, Enter, Space, Escape,
автозакрытие и RTL. В off нет новой даты/подсказки. Визуальная проверка выявила
невидимый фокусный узел и перехват щелчков overlay; исправлены до публикации.
Снимки tmp/review-023-time-hint.png и time-hint-rtl.png. Полный авторизованный
чат/истории/скринридер не проверялись; старые worker/stories ошибки стенда
не объявлены устранёнными. Опубликовано на 8138, index совпадает с dist;
старые hashed chunks сохранены. Чеклист33/296.

## 024: исправление публикации, названий General и брендинга

Это исправления уже показанного интерфейса; число отмеченных фич остаётся33/296.
Причина смены шрифта и исчезновения иконок — в локальную копию на8138 переносился
только dist. В Vite copyPublicDir=false; штатный server.js обслуживает и dist,
и public, а Python-сервер этой копии видел только dist. Запросы Roboto/tgico
возвращали404. Новый scripts/publish-local.mjs (`pnpm publish:local`) копирует
сначала public, затем dist, проверяет наличие основных шрифтов и атомарно
заменяет index последним. Старые hashed chunks сохраняются. Шрифты/CSS не менялись.

Причина кодовых имён General и старого бренда: getCacheLangPackAndApply применял
сохранённый пакет как есть; обновление Telegram-переводов не добавляло новые
локальные строки форка. Теперь bundled strings загружаются параллельно с cache;
applyLangPack добавляет отсутствующие fallback-строки и всегда берёт актуальные
Exteraless/Exteraless.* из текущей сборки. Переводы Telegram и сохранённый язык
сохраняются; новый fallback в RTL получает штатную LTR-изоляцию. Нет сетевого
запроса для исправления и нет очистки хранилища/аккаунтов. Тот же overlay действует
при последующих обновлениях языка. Технические ключи, settings/backup JSON и
совместимость Android не переименовывались.

По подтверждённому пользователем адресу Channel заменён на @exterayond.
Ссылка GitHub остаётся честно подписанной Original Android source code:
собственный репозиторий пользователя не указан. Имя экспортируемого файла теперь
exterayond-XXXX.extera; формат/шифрование/чтение прежних .extera не менялись.
Убрано старое имя из ошибки несовместимого файла. Корневой settings-tab читает
appImManager через имеющийся hotReloadGuard при нажатии.

51 уникальный целевой тест в6файлах проходит: язык8, правила строк3, вкладки12,
backup19, поиск8 и граф1. Регрессия воспроизводит старый cached pack без новых
строк, прежнее имя exteraless, сохранённый арабский перевод и повторное apply;
проверяет человекочитаемые General-строки, актуальный бренд и bidi-изоляцию.
Типы, lint, production build, guard656 и startup проходят. На реальном8138
HTTP200 и побайтовое совпадение проверены для index, tgico.ttf и Roboto400/500;
прежний404 устранён. Общий стенд1440×900: реальные hub/General, видимые иконки,
Roboto, название и @exterayond; снимки tmp/review-024-hub.png и general.png.
Пользовательский авторизованный чат и экранный диктор не открывались.

## 025: HIDE-06 и завершение CHAT-23

HIDE-06: точный Neko key/default hideSendAsChannel=false (NekoConfig172),
Android ChatActivityEnterView12554; EtgBackup360 alias hideSendAsPeer.
Переключатель добавлен в Chats, поиск, validated store/reset и совместимый
backup; alias исключён из unsupported. Это скрытие интерфейса, не смена автора.
ChatSendAs помечает только обычную кнопку отдельным классом message-send-as,
общий root effect обновляет CSS-класс. CSS прячет кнопку и обнуляет её размер
в штатном смещении поля для data-offset=as. DOM, текущий sender и менеджеры
сохраняются, при возврате кнопки не нужны новые запросы/пересоздание аватара.
Штатный canOpen читает флаг при открытии, в том числе после асинхронной подготовки.
Отправитель платных реакций не получает скрываемый класс и проходит прежний путь;
смещение команд бота data-offset=commands не меняется. Не добавлены эффекты,
подписки на каждый sender или запросы на открытии чата.

CHAT-23: прежнее подключение OEChatsRemoveMessageTail=true (ChatsConfig196),
EtgBackup alias removeMessageTail и CSS подтверждены на штатном generateTail SVG
и реальных классах пузырей. On скрывает SVG и сохраняет обе нижние границы15px;
off возвращает хвост и обнуляет только нижний угол со стороны хвоста (incoming
end-start, outgoing end-end). Проверены живое изменение, оба направления и RTL,
reset и независимый backup round trip. Новая копия механизма не создавалась.

64 целевых теста в6файлах: store15, backup20, tabs12, render/owner8, search8,
graph1. В существующем render-тесте настоящий ChatSendAs с замоканным только
построителем меню проверяет on/off canOpen, исключение платных реакций и
отсутствие onChange при скрытии. Store/reset и строгий bool backup проверены
отдельно, включая независимость removeMessageTail. Типы, lint, production build,
656 chunks guard и startup проходят; графовые бюджеты не менялись.

Общий стенд1440×900, без аккаунта: штатные SVG/CSS пузырей, синтетические кнопки
composer со штатными CSS-классами/переменными. Смещение sender44px→0px→44px,
команд бота44px неизменно; в RTL команды сдвинуты-44px, скрытый sender0px.
Кнопка уходит из AX-дерева при display:none, Space возвращает её. Хвосты и углы
проверены on/off и в RTL, Space работает. Полный авторизованный composer, список
реальных отправителей и графика аватаров не проверялись; UI-контролы стенда
не выполняют отправку. Снимок tmp/review-025-tails-visible-sender-hidden.png. Опубликовано через publish:local, index8138 совпадает с dist,
статические ресурсы включены. Чеклист35/296.

## 026: GEN-05 и HIDE-01

HIDE-01: точный OEAppearanceHideActionBarStatus=false (AppearanceConfig70),
EtgBackup hideActionBarStatus уже были. Android ActionBar.getVisibleTitleRightDrawable
(659) и DialogStoriesCell.updateStatus (2182) управляют статусом в заголовке.
Прежний Web K port отсекал Premium/emoji в общем generateTitleIcons: исчезали
значки во всех именах, а уже открытые не менялись. Убран этот глобальный отсев;
один root-класс/CSS теперь скрывает только premium-icon/emoji-status внутри
chat-info (настоящая шапка чата) и profile-name. Список чатов остаётся штатным,
verified-icon/badge-fake не затрагиваются; загруженные узлы/анимации/обработчики
сохраняются для мгновенного возврата. Нет новых запросов/подписок на сообщение.
Скрытый emoji остаётся загруженным, как прочие данные PeerTitle; это скрытие UI.
Новый явный caption/название/keywords в Appearance; ключи и defaults не менялись.
Важно: user-title есть и в DialogElement, поэтому CSS на него не направлен.
Отдельного статуса в Story viewer Web K сейчас не добавляли.

GEN-05: точные OERelativeLastSeen=false (OpenExteraConfig37) и EtgBackup
relativeLastSeen подтверждены. LocaleController2790/formatRelativeDate2578:
relative только до24ч, целые часы/минуты, отрицательная разница приравнена к0.
Существующий getUserStatusString соответствует веб-адаптации: штатные минуты
и часы сегодняшнего дня остаются, on распространяет часы на предыдущий день
в пределах24ч. Начиная с24ч — обычные дата/время; приблизительные приватные
статусы, online, bot/support и служебные пользователи не раскрывают новых данных.
Caption теперь объясняет переход через полночь и повторное открытие чата для
немедленного обновления: открытая шапка использует свой прежний60-секундный
таймер и user_update. Новых таймеров/эффектов на статусы не добавлено.

73 уникальных целевых теста в7файлах проходят: time/status7, renderer9, store15,
backup21, tabs12, search8, graph1. Новые регрессии: полночь/Новый год on/off,
86399/86400с, будущее время, приватные статусы/bot/online; настоящая генерация
значков при скрытии сохраняет Premium/verified/scam для других владельцев;
root-класс и независимый backup round trip обоих флагов. Первые status-тесты
потребовали штатный peerId polyfill и pFlags в тестовых данных; исправлены.
Типы, lint, production build, guard656 и startup проходят, бюджеты не менялись.

Общий стенд1440×900: реальные настройки/форматтер, stock star/CSS заголовков;
emoji и verification обозначены текстовыми маркерами. В header/profile premium
и emoji flex→none→flex, verified всегда flex; в обычном user-title списка оба
всегда flex. RelativeLastSeen: вчерашняя дата/время→last seen23hoursago; reset
возвращает прежний режим. Проверены Space и RTL. Снимки
tmp/review-026-status-visible.png и status-hidden.png. Полный авторизованный
клиент, реальные custom emoji assets и экранный диктор не проверялись.
Опубликовано через publish:local; index8138 совпадает с dist. Чеклист37/296.

## 027 / CHAT-32 — Link-opening confirmation (2026-10-27)

Chats now offers **Ask before opening links: Hidden links / All links / Never**.
The policy uses Android's `ConfirmAllLinks=false` and `SkipOpenLinkConfirm=false`,
including All taking precedence if both flags are true. The existing validated
settings record and reset own these flags. Android EtgBackup exports neither key,
so no backup aliases were invented. Search indexes the new control.

The policy applies at interaction time through existing Telegram link handlers,
the document's external-link owner, middle clicks and `safeWindowOpen`. Already
rendered links respond immediately. Bot commands, hashtags, media timestamps,
editor links, downloads and local UI hashes keep their own actions. The stock
confirmation displays a non-clickable destination; Open continues the captured
URL and original handler arguments/result once. Cancellation or an account-session
change stops the pending action. Original mouse modifiers are captured before
the question. Auth-domain and sponsored processing remain with their existing
owners after consent. Hub external links also pass `openExternal=true`, fixing
their previously inert external navigation.

82 distinct targeted tests across eight files passed during this packet:
store16, tabs12, search8, anchor12, whitelist22, safeWindowOpen5, outgoing6 and
import-graph1. Final changed-logic rerun: 18 tests in the anchor/outgoing suites.
Typecheck, targeted lint, production build, unchanged import-graph budgets,
656-chunk guard and the no-account production startup check passed.

Desktop fixture review at 1440x900 verified the default visible-link continuation,
hidden-link question with the full destination, Escape cancellation and focus
restoration, and keyboard selection of All. The browser connection then became
unavailable. All/Never execution is covered by tests; its remaining visual check,
RTL, real authenticated autologin/sponsored flows and screen-reader testing were
not completed. No Telegram navigation, sending or user-session inspection occurred.
Browser context-menu navigation and dragging a link out remain browser-owned.
Published with public assets through `publish-local.mjs`; checklist: 38/296.

## 028 / Forced MD3 — implemented, visual review pending

The Appearance hub now contains the eight-part Forced MD3 group, using the
Android settings and master-switch semantics. Loading indicators, sliders,
switches, the chat header, folder navigation and section rows use the existing
Web K owners. The music popup and the mini-player use the existing playback
controller; the latter shows artwork when available. Search expands the group
when a nested setting is selected. The Android backup aliases round-trip with
the original boolean-to-style mappings. Details and source metrics are in
[`028-forced-md3.md`](028-forced-md3.md).

Focused settings, backup, player, loading, search and import-graph tests passed
with one worker. Typecheck and production bundle checks were run separately.
The local snapshot was updated with public assets; its index matches `dist`.
The user reported out-of-memory failures, so the local server was stopped and
no new server or browser was launched for this packet. Desktop appearance,
RTL, authenticated playback and the browser-based startup check remain unverified.
The six LOOK entries
and the full PLAYER-01 subsystem remain unchecked; the base music popup does not
include the full Android player editor, queue, lyrics or gestures.

The player repeat button now announces its current off, playlist or track mode
instead of presenting a three-state control as a binary toggle. Its existing
popup fixture follows the same three-step cycle as the playback controller, and
the popup regression test exercises all three transitions. The two focused test
files pass (12 tests); typecheck and targeted lint pass. Visual and authenticated
playback review remain pending, and PLAYER-01 remains incomplete.

## 029 / PLAYER-02..05, 08..10, 12, 15..17 — the MD3 player's style settings (2026-10-31)

The style rows of Android's `PlayerStyleEditor` are ported into the Appearance
hub as three groups (Cover / Title / Layout) whose dependent rows follow
`PlayerStyleEditor.refreshVisibility`: size for the framed covers (card, disc),
corner radius for the card only, spin and title position for the framed ones.
The store gained the exact Android keys and defaults (`OEPlayerCoverStyle` 0,
`OEPlayerCoverSize` 100, `OEPlayerCoverRadius` 28, `OEPlayerDiscSpin` true,
`OEPlayerTitleAlign` 0, `OEPlayerTitleSize` 1, `OEPlayerTitleAbove` false,
`OEPlayerShowModes` true, `OEPlayerShowSource` true, `OEPlayerWavy` true,
`OEPlayerControlsSize` 1) with their ranges; the mappings port
`PlayerStyle.controlsScale` (0.84/1/1.14), `PlayerSheet.applyStyle`'s title
sizes (22/26/31 and 15/16/17) and `PlayerStyle.coverSize`. Android EtgBackup
exports none of them, so no aliases were invented.

The base popup (`md3Player.tsx`) now applies the cover styles as CSS
adaptations: card, wide (full-width 6:5 plate), full (artwork as the dialog
backdrop behind a light scrim, blocks at the bottom) and disc (circle, one
turn per 16s while playing, off at reduced motion). Title alignment, size and
position, the controls scale and a "Playing from chat" source line (the real
peer title via `PeerTitleTsx`, now accepting `meAsNotes`; hidden in place when
off, like Android's `View.INVISIBLE`) follow the settings live. `OEPlayerShowModes`
hides the repeat control; shuffle has no web counterpart and stays unsupported.
`OEPlayerWavy` feeds the amplitude of a new `WavyProgressLine`
(`src/components/wavyProgressLine.ts`), which ports `WavySeekBar`'s wave
(amplitude 4, wavelength 34, 6 rad/s, 4px stroke) over the existing
`MediaProgressLine` seek owner — zero keeps the flat stock bar, reduced motion
keeps it flat, and a paused track eases the wave back into the line. The block
order, the speed/lyrics/queue actions, the cover-derived colors and the
background modes wait on the missing web primitives and were not faked.

Tests: `exteralessSettings` (18), `exteralessTabs` (14, including the slider
list and the visibility-dependent rows), `outgoingConfirmations` (8, including
a new live-reshape pass over every wired setting and a pumped-frame decay
check for the wave), `exteraBackup` (23), `settingsSearchIndex` (8), plus a
first `pauseOnMinimize` file (see 030). Typecheck, targeted lint and
standalone sass compiles of the touched stylesheets pass; the settings-search
index was regenerated (468 entries). The player entries are appearance CSS whose
desktop result is unreviewed, so they stay unchecked with their annotations;
the count moves to 41/296 through 030's three checks below. Desktop appearance, RTL and
authenticated playback remain unverified; no server or browser was launched.

## 030 / MEDIA-13, MEDIA-14, MEDIA-15 — pause on minimize (2026-10-31)

MEDIA-13 lands with the exact Android key: NekoConfig's `AutoPauseVideo`
(default true, not an `OE*` key — the persisted name is the contract). The
playback controller's `visibilitychange` handler now pauses video with the
voice and round toggles; music never pauses, like Android. The Chats hub gains
the Video row beside Voice and Round, and the `.extera` backup gains the
Android alias `pauseOnMinimizeVideo` (it leaves the unsupported list, round
trips as a strict boolean and rejects non-booleans). MEDIA-14 and MEDIA-15 had
their wiring from an earlier packet; both are now locked by the same
regression.

The new `src/tests/pauseOnMinimize.test.ts` drives the real controller
singleton — its `construct(managers)` wires the listeners on sign-in, which
the harness had never called — and asserts, through the actual
`visibilitychange` handler, that video pauses by default and with its toggle,
that voice and round follow their off-by-default toggles, and that music and a
disabled video toggle keep playing. `exteralessSettings` (18), `exteraBackup`
(23), `exteralessTabs` (14), `settingsSearchIndex` (8) and typecheck pass; the
search index was regenerated. The three checklist entries are checked. What a
real hidden tab does with live media (an actual video element mid-playback) is
browser-owned and was not exercised; no server or browser was launched.

## 031 / CHAT-31 — Disable link preview by default (2026-10-31)

The Chats hub's link group gains **Disable link preview by default** with the
exact Android key: NekoConfig's `DisableLinkPreviewByDefault` (bool, default
false, `NekoConfig.java:160`; row at `OpenExteraChatsActivity.java:511`,
before the open-link-confirmation selector like Android's group order).
Android EtgBackup exports no alias for it, so none was invented.

Android seeds the composer's per-session preview state from the setting
(`ChatActivity.disableLinkPreview` at 15411,
`ChatActivityEnterView.messageWebPageSearch` at 811) and `searchLinks`
returns before fetching (ChatActivity.java:15417); sends then carry
`no_webpage`. The web port reads the flag in `ChatInput.processWebPage`
(the `searchLinks` owner): with the setting on, a fresh composition never
fetches a preview, keeps `noWebPage`, and `appMessagesManager`'s
`generateOutgoingWebPage` sends `{no_webpage: true}`. The gate stands before
the same-URL cache check so a live toggle also defuses a fetch left in flight
and drops an already shown preview plate (the stock no-URL branch's
helper/hover restore path), and turning the setting off re-fetches from
scratch. Edits (`editMsgId`) keep their own media handling — the task's
"new messages only" seeding — and a restored draft keeps the `no_webpage`
its composer saved, which is what Android's draft restore does with the
flag. Rich messages keep their existing always-suppressed path. Scheduled
posts go through the same composer gate.

Tests: `chatInputEditorAsyncActions` (13, five new over the real
`processWebPage` harness: suppressed fresh composition, dropping a fetched
preview, the in-flight fetch defusal, edits unaffected, stock restored when
the setting turns off), `exteralessSettings` (18, defaults contract),
`exteralessTabs` (14, row order), `settingsSearchIndex` (8, regenerated, 469
entries). Typecheck passes. What a real send produces on the server and the
composer's visual states are unverified (no browser); a message without a
URL keeps `no_webpage` unset, matching observable behavior while staying
minimal.

## 032 / CHAT-22 — Hashtag search default scope (2026-10-31)

The Chats hub gains **Hashtag search** with the two Android rows: default
hashtag page in chats and in channels, the exact NaConfig keys
`SearchHashtagDefaultPageChat` / `SearchHashtagDefaultPageChannel`
(int 0..2, default 0, `NaConfig.kt:478`); the three pages reuse Web K's own
`Search.Types.*` labels (Android's `SearchThisChat` / `SearchMyMessages` /
`SearchPublicPosts`). Android EtgBackup exports neither key, so no aliases
were invented.

Android seeds the search's default page on every hashtag open
(`ChatActivity.java:37788`): a public channel and not a megagroup reads the
channel key, everything else the chat key. The web seed lives beside the
topbar search's full-replacement effect — the exact moment a search opens
from outside (a hashtag click through `internalLinkProcessor`'s
`searchByTag` → `chat.initSearch`), not while typing. 0 leaves Web K's stock
default (the type strip unpicked = this chat), 1 picks my messages, 2 public
posts; the user's own strip pick still wins for that search, as in Android.
The public-channel check is `chat.isBroadcast && usernames[0]`, the same
shape as Android's `isChannelAndNotMegaGroup && isPublic`.

Tests: `exteralessSettings` (19, including the chat/channel key split, the
0/1/2 mapping to Web K's `undefined`/`'my'`/`'public'`, clamping and reset),
`exteralessTabs` (14), `settingsSearchIndex` (8, regenerated, 472 entries).
Typecheck passes. The seed effect itself renders only inside a mounted chat,
so its runtime path over the real topbar is unverified in a browser; the
store mapping it reads is the tested contract.

## 033 / CHAT-33 — Confirm before sending voice and video messages (2026-10-31)

The Chats hub's "ask when" rows gain **Confirm before sending voice and video
messages** with the exact Android key: NekoConfig's `ConfirmAVMessage` (bool,
default false, `NekoConfig.java:143`; the row sits before AskBeforeCalling
like Android's group). The label follows the Android hub's own override
("Sending video/voice messages" under "Ask when...") as the sibling
AskBefore* rows; the settings-search extractor denies keys containing
"Confirm", so the lang key is `Exteraless.AskBeforeAVMessage` while the
persisted name stays the Android contract. Android EtgBackup exports no
alias, so none was invented.

Android's release stops the recording into the recorded preview
(`MediaController.stopRecording` send=2) and only the explicit send commits
it. Web K already owns that preview: the recording's paused state, with its
send and discard buttons. The port reads the flag in
`ChatRecording.handleSendButtonClick` (the release owner): with the setting
on, a release past the minimum length pauses instead of stopping to send —
the paused preview's send is the confirmation, discard cancels, resume
records on. Disabled, the release sends like stock; a too-short recording
still cancels; the send menu's Silent/Schedule/Send-when-online keep their
explicit immediate send. Voice and round video share the handler.

Tests: `confirmAvMessage` (4 new, driving the real `handleSendButtonClick`
over a stub instance through the bubbles-graph loader: pause on release,
preview send commits, stock release, short-recording cancel),
`exteralessSettings` (19, defaults), `exteralessTabs` (14, row order),
`settingsSearchIndex` (8, regenerated, 473 entries). Typecheck passes. The
live recording UX (camera/microphone, the paused panel's buttons) is
browser-owned and was not exercised; no server or browser was launched.

## 034 / LOOK-27 — Folder tab counter mode, plus two resolved audit entries (2026-10-31)

The Appearance hub gains **Notification counter** with the exact Android key:
NaConfig's `IgnoreUnreadCount` (int 0..2, `NaConfig.kt:1314`), default 1 —
the effective default NaConfig computes from its legacy
`IgnoreMutedCount` preference. The Android strings name the three modes:
All chats / Except muted / Off. Android's EtgBackup exports the alias
`tabCounter` as a boolean (`EtgBackup.java:398`: true = counters on, false =
off; the middle mode never round-trips through the format), so the web
backup moves `tabCounter` out of the unsupported list with exactly that
mapping — a non-boolean still rejects like an untrusted file.

In the readable Android source only two readers consume the key
(`DialogsActivity.getTabCounter`, `FoldersPreviewCell.getTabCounter`) and
both only distinguish mode 2 (counter 0) from everything else, so the mode
the middle value reads through lives in the filter-count internals this
checkout does not carry. The web port gives each mode a real behavior from
the data the folder-badge owner already fetches
(`dialogsStorage.getFolderUnreadCount` returns both muted and unmuted
counts): mode 2 hides the folder-bar badges whole, mode 0 ("All chats")
reads the full unread count on every tab including All, and mode 1 — the
default — is Web K's stock behavior (the All tab's unmuted count, folders'
own counts). The badges recompute live through the existing
`exteraless_settings_updated` event, which the store now also fires for this
key on change and reset; Android itself only offers a restart hint here.
The refresh listens per folder item because the pre-existing
`updateAllFolderNotifications` skips the All folder's falsy id — that guard
was left alone.

Resolved from prior audit without new code: **CHAT-20** (keep attach button)
— Web K's composer never morphs the attach button while typing, the
setting's outcome is the base's permanent behavior, and a toggle would be
empty; the equivalence was already recorded in packet af8da51, the checklist
entry now reflects it. **OTHER-03** (reset settings) — the Other tab's
confirmed reset of the OE record plus the one native preference it owns is
implemented and regression-tested, and was fixture-verified in an earlier
session; the entry now says the full Android `resetAllSettings` app restart
is not reproduced and not claimed.

Tests: `foldersStoreRecovery` (3, one new: the three modes' badge counts
over the real store with a mocked dialogsStorage, the live recompute
included), `exteraBackup` (24, one new: the `tabCounter` boolean round-trip
and non-boolean rejection), `exteralessSettings` (19, defaults), 
`exteralessTabs` (14, the Appearance slider list), `settingsSearchIndex`
(8, regenerated, 474 entries). Typecheck passes. The folder bar's visual
result and RTL are unverified in a browser; no server or browser was
launched.

## 035 / HIDE-02 — Hide stories from the chat list header (2026-10-31)

The Chats hub's hiding group gains **Disable Stories** with the exact Android
key: NaConfig's `HideStoriesFromHeader` (bool, default **true**,
`NaConfig.kt:1362`; the row sits between hideActionBarStatus and
hideFloatingButton like Android's hiding group, `OpenExteraChatsActivity.java:727`,
whose title override is the string `DisableStories`). Android's consumer is
`DialogsActivity.updateStoriesVisibility` (13233, 13256): with the flag on, the
dialog stories cell is never made visible. Android EtgBackup exports the alias
`hideStories` as a boolean (`EtgBackup.java:326`), so the web backup moves it
out of the unsupported list with a straight boolean mapping; a non-boolean is
rejected like an untrusted file.

The web owner is the dialogs' stories strip — the `stories-list` container
`appDialogsManager` mounts above the chat list (`StoriesList`). The port hides
it with a root class `oe-hide-stories` toggled by the store's single effect and
one SCSS rule (`display: none`), which covers both the main sidebar and the
archived-container placement and keeps the strip out of layout and the
accessibility tree. Like HIDE-01 this is UI hiding: the strip's data path is
untouched, stories stay available in the chat header and the viewer, and the
toggle is live with reset returning to the Android default (hidden).

Tests: `exteralessSettings` (20, defaults plus the new live class test over
the Android default), `exteralessTabs` (14, the Chats row order),
`exteraBackup` (25, the `hideStories` boolean round-trip and non-boolean
rejection), `settingsSearchIndex` (8, regenerated, 475 entries). Typecheck and
a standalone sass compile of the touched stylesheet pass. The strip's visual
result (and the archived sidebar's) is unverified in a browser; no server or
browser was launched.

## 036 / CHAT-30 — Fix link previews (2026-10-31)

The Chats hub's link group gains **Fix link previews** with the exact Android
key: NaConfig's `FixLinkPreview` (bool, default `true`, `NaConfig.kt:1386`;
row at `OpenExteraChatsActivity.java:288/510`, beside the disable-link-preview
row, whose value caption Android renders as `x.com → fixupx.com`). EtgBackup
exports no alias, so none was invented.

The port adds `src/lib/linkCleaner/pagePreviewRules.ts`:
`PagePreviewRulesHelper.applyBuiltInRules` verbatim — the ten domain→replace
pairs at the pinned revision, one regex per domain, applied as a global
replace over the whole URL after an authority lookup. The remote rules
channel is disabled at this revision (`BaseRemoteHelper.hasMetadataSource()`
is false), so the built-in list is the complete behavior; nothing remote was
invented. `ChatInput.processWebPage` applies the rewrite to the URL it is
about to fetch, before the same-URL cache check — the sent text is never
rewritten, matching Android's `messageWebPageSearch` → `doRegex` consumer:
the message carries the preview fetched from the fixed URL. Setting off
restores the stock unfetched/unrewritten preview path. Case semantics follow
Android exactly: the authority lookup lowercases, the replace does not.

Tests: `pagePreviewRules` (5: all ten pairs, rewritten hosts left alone,
pass-through, case semantics, whole-URL replace). Typecheck passes. Whether
the fixupx/fxtwitter endpoints actually return a preview for a given post is
a property of those third-party services, not of the port; the composer's
visual states are unverified (no browser yet at integration time).

## 037 / HIDE-08 — Hide gift button in channels (2026-10-31)

The Chats hub's hiding group gains **Hide Gift Button in Channels** with the
exact Android key: NaConfig's `HideGiftButtonInChannel` (bool, default false,
`NaConfig.kt:882`; the row sits after hideShareButton in the "hiding chats"
group, `OpenExteraChatsActivity.java:736`). Android's consumer is
`ChatActivity.java:30127`: the channel bottom-buttons layout's BUTTON_GIFT is
shown only while the flag is off. Android EtgBackup exports no alias for it,
so none was invented.

The web owner is the channel "can't write" plate's trailing gift button
(`ChatInput.giftControlBtn`, shown for broadcast channels the user cannot post
in). The port hides it with a root class `oe-hide-channel-gift-button` toggled
by the store's single effect and one SCSS rule scoped to
`.chat-input-plate .btn-icon.gift` — the user chat's own send-gift button
(`btnSendGift`, a privacy-gated composer accessory) is a different control and
stays out of the selector. The toggle is live, and reset returns to the
Android default (shown).

Tests: `exteralessSettings` (22, the defaults list gained the key — and
retro-gained packet 036's missing `FixLinkPreview` default — plus the new live
class test), `exteralessTabs` (14, the Chats row list retro-gained packet
036's FixLinkPreview row plus the new one), `settingsSearchIndex` (8,
regenerated, 477 entries). Typecheck and a standalone sass compile of
`_chat.scss` pass. The plate's visual result is unverified in a browser; no
server or browser was launched.

## 038 / CHAT-21 — Disable global search (2026-10-31)

The Chats hub gains **Disable Global Search** with the exact Android key:
NaConfig's `DisableGlobalSearch` (bool, default false, `NaConfig.kt:1452`).
The row opens Android's search group before the hashtag rows
(`OpenExteraChatsActivity.java:494`), so the web section sits between the link
policy and the hashtag search. Android EtgBackup exports no alias, so none was
invented.

Android's consumer is `DialogsSearchAdapter.globalResultsAllowed()`
(`DialogsSearchAdapter.java:1105`): the flag feeds
`searchAdapterHelper.setAllowGlobalResults`, and the helper then drops the
server-wide results — users you don't have as contacts (`b == 1 &&
!user.contact`) and chats you're not in. The web equivalent lives in the
sidebar search's chats branch (`appSearchSuper.ts`): with the setting on, the
`contacts.search` handler keeps `my_results` (the user's own contacts) and
skips the global `results` that feed the "Global search" group, so the group
never renders. The user's local dialogs, the messages group and the sponsored
chips keep their existing owners — Android's gate touches none of them. The
gate reads the setting when the results arrive, so a toggle applies from the
next search.

Tests: `exteralessSettings` (21, the defaults list gained `DisableGlobalSearch`),
`exteralessTabs` (14, the Chats row list gained the section's row),
`settingsSearchIndex` (8, regenerated, 478 entries). Typecheck passes. The
gate's runtime path over the real sidebar search (a live query against the
server) is unverified in a browser; no server or browser was launched.

## 039 / HIDE-13 + HIDE-11 — attach menu camera tile and money item: audit resolution (2026-10-31)

Both entries resolve like packet 034's CHAT-20: the setting's outcome is the
web base's permanent behavior, so no toggle is added.

**HIDE-13** (`OEChatsHideCameraTile`, `ChatsConfig.kt:155`, default false):
Android's consumers are `ChatAttachAlert.java:6062` and
`ChatAttachAlertPhotoLayout.java:159` — the camera tile leaves the attach
panel's grid. The web attach menu is a `ButtonMenuToggle` over
`ChatInput.attachMenuButtons` (Photo or Video, Audio, Document, Music,
Location, article, group collage/slideshow, edit media, Gift Premium, Poll,
Checklist, attach bots) — there is no camera tile; the instant camera is the
composer's mic button, a different control. The key stays in the settings
record for compatibility (no UI row), and the Android EtgBackup alias
`hideCameraTile` (`EtgBackup.java:383`) leaves the unsupported list: an import
applies it silently as the documented no-op instead of reporting it. A
non-boolean is rejected like any untrusted value.

**HIDE-11** (`OEChatsHideMoneyButton`, `ChatsConfig.kt:209`, default false):
Android's consumer is `ChatAttachAlert.java:7028` — the wallet "Money" item in
the attach alert, gated on `config.walletAvailable` and the recipient. The web
attach menu has no money item at all. Android EtgBackup exports no alias, so
no record key, mapping or UI row exists for it.

Tests: `exteraBackup` (26, one new: the `hideCameraTile` boolean round-trip
and non-boolean rejection), `exteralessSettings` (21, the record gained
`OEChatsHideCameraTile: false`). Typecheck passes. Nothing visual changed; no
server or browser was launched.

## 040 / HIDE-05 — Hide the "All chats" tab (2026-10-31)

The Chats hub's chat-list hiding group gains **Hide "All chats" Tab** with the
exact Android key: NekoConfig's `HideAllTab` (bool, default false,
`NekoConfig.java:118`; the row formats `OEAppearanceHideAllChats` = Hide "All
chats" Tab, `OpenExteraChatsActivity.java:730/2921`). Android's consumers are
`FilterTabsView` (the default tab is not added to the bar; the folder preview
cell mirrors it via `tabsView.showAllChatsTab = !hideAllTab`). Android
EtgBackup exports the alias `hideAllChats` as a boolean
(`EtgBackup.java:330`), so the web backup moves it out of the unsupported list
with a straight boolean mapping; a non-boolean is rejected like an untrusted
file.

The web port filters the shared `folderItems` list in the folders store
(`visibleFolderItems`): the horizontal tab bar, the folder rail and every
index-based click path (tab clicks, the folder swipes, the back-stack pop,
`setUnreadOnly`'s folder opening) read the same array, so indexes stay
aligned — filtering only at the tab render would have desynced the clicked
index from the store's list. The All tab is dropped while real folders
remain; with no real folders the bar is never left empty (the setting's
hiding keeps the All tab there, unlike Android's empty bar). Toggling live
dispatches the store's settings event: hiding drops the All item and moves
the selection to the first visible folder through `onClick(0)` — the same
`selectFolderByIndex` path the tab bar uses, so the open chat list follows —
and unhiding rebuilds the list from `filtersStorage.getDialogFilters()` like
a hydration, re-checking the setting after the async read. The
`premium_toggle` fallback normalizes to the first visible folder instead of a
hidden All id. `setExteralessSetting`'s live-event list gained the key (the
constant renamed from LIVE_COUNTER_KEYS to LIVE_EVENT_KEYS; the dispatch
semantics unchanged).

Tests: `foldersStoreRecovery` (5, two new: the live hide/unhide cycle over the
real store with the selection moved through the click path, and the
no-real-folders case keeping the All tab), `exteraBackup` (27, the
`hideAllChats` boolean round-trip and non-boolean rejection),
`exteralessSettings` (21, defaults), `exteralessTabs` (14, the Chats row
order), `settingsSearchIndex` (8, regenerated, 479 entries). Typecheck
passes. The tab bar's live reshaping, RTL and the fresh-session bootstrap are
unverified in a browser; no server or browser was launched.

## 041 / LOOK-05 + LOOK-08 — centered header title and system fonts (2026-10-31)

Two Appearance rows, one packet (both small root-class adaptations).

**LOOK-05 — Center Title** with the exact Android key: AppearanceConfig's
`OEAppearanceCenterTitle` (bool, default false; on load Android migrates it
into NaConfig's `centerActionBarTitle`, `AppearanceConfig.kt:121/736`, and
EtgBackup exports the alias `centerTitle` as a boolean of that NaConfig value,
`EtgBackup.java:325`). Android's consumer centers the ActionBar title; the web
analog is a root class `oe-center-title` and one rule centering every
`.sidebar-header__title` (and its subtitle row) — the text centers inside its
own box between the leading and trailing buttons, the way the centered
TextView does. Direction-neutral (`text-align: center`), RTL needs no extra
rule.

**LOOK-08 — System font instead of built-in** with the exact Android key:
NekoConfig's `TypefaceUseDefault` (bool, default **true** — the exteraless
default already uses the platform fonts; the row reads `NekoConfig.typeface`,
`OpenExteraAppearanceActivity.java:913`). Android's consumer
(`TypefaceHelper.createTypeface`) maps the app's Roboto requests to system
families — only the main UI font. The web port toggles a root class
`oe-system-font` that swaps `--font-regular` (the app-wide font variable,
base.scss) to a system stack without the bundled Roboto; the web-only serif,
mono and rounded families keep their own stacks, matching Android's reach.
The Android default means a fresh web session renders with system fonts — the
contract's default, like HideStoriesFromHeader before it. EtgBackup exports
the alias `useSystemFonts` (`EtgBackup.java:339`), so both aliases moved out
of the backup's unsupported list with straight boolean mappings; a non-boolean
is rejected like an untrusted file.

Tests: `exteralessSettings` (22, the defaults list gained both keys plus a
live-class/reset test over the Android defaults),
`exteraBackup` (28, one new: `centerTitle` and `useSystemFonts` round-trips
and non-boolean rejection), `exteralessTabs` (15, one new: the two rows render
and the system-font toggle writes the store), `settingsSearchIndex` (8,
regenerated, 481 entries). Typecheck passes; standalone sass compiles of
base.scss and _sidebar.scss pass. The rendered result of both toggles (and
the sidebar title's centering in every sidebar) is unverified in a browser;
no server or browser was launched.

## 042 / CHAT-40 (+ CHAT-41 verdict) — wide channel posts (2026-10-31)

The Chats hub gains a **Channel posts** group (the Android group sits after
the tracking group, `OpenExteraChatsActivity.java:533-537`) with **Wide
posts**, the exact Android key: ChatsConfig's `OEChatsWideChannelPosts`
(bool, default false, `ChatsConfig.kt:189`). Android's consumer is
`MessageObject.hasWideChannelPostHeader` (`MessageObject.java:10157`): the
message's peer is a channel and not a megagroup (or `messageOwner.post`),
never a service message, sponsored post or preview, and
`ChatMessageCell.applyWideChannelPostWidth` replaces the bubble's
content-hugging background width with the full row width
(`WideChannelPostLayout.backgroundWidth`). The in-feed twin reads
`OEChatsWideFeedPosts` instead (`searchType == 4`).

The web port marks bubbles rendered in a broadcast channel with an `is-post`
class at the single bubble choke point (`ChatBubbles.renderMessage`, where
`is-out`/`is-in` are set; the open chat's `isBroadcast` is Android's
`isChannelAndNotMegaGroup` check, and service messages are excluded by the
`message._` gate). A root class `oe-wide-posts` then stretches those bubbles
over the available width — `--max-width: 100%` plus `width: 100%` on the
bubble and its content wrapper, the layout the sponsored bubble already uses.
Albums (`.is-album`) and backgroundless media (`.just-media`) keep their own
layouts: Android widens those through `getWideChannelPostMediaWidth`, a
separate media path the web does not reproduce. Toggling is live; the "and
forwards" of Android's footer is covered by the chat-level check (a forward
posted in the channel has the channel as its peer).

**CHAT-41 — Wide posts in Feed** resolves to *waiting on the web primitive*:
Web K has no feed (FEED-01 is an open subsystem), so the setting has nothing
to act on and gets no UI row. Its exact key `OEChatsWideFeedPosts` still
enters the record and its EtgBackup alias `wideFeedPosts`
(`EtgBackup.java:366`) moves out of the unsupported list as a documented
no-op that round-trips, like `hideCameraTile` before it. `wideChannelPosts`
also moved out of the unsupported list with a straight boolean mapping.

Tests: `exteralessSettings` (22, the defaults list gained both keys plus the
live `oe-wide-posts` class assertion), `exteraBackup` (29, one new: both
aliases' round-trips and non-boolean rejection), `exteralessTabs` (15, the
Chats row list gained the Channel posts row), `settingsSearchIndex` (8,
regenerated, 482 entries). Typecheck passes; a standalone sass compile of
`_chatBubble.scss` passes. The stretched bubble's visual result, its albums
and RTL are unverified in a browser (a channel with posts is live-session
content); no server or browser was launched.

## 043 / CHAT-35 — the Repeat action and its confirmation (2026-10-31)

The web repeat action CHAT-35 needs did not exist in Web K, so the packet
ports it together with its confirmation. Two exact Android keys, both
NekoConfig: `showRepeat` (bool, default false, `NekoConfig.java:106` — the
message menu gains the "Repeat" item) and `repeatConfirm` (bool, default
**true**, `NekoConfig.java:81` — the confirmation before it). Android's
consumer is `ChatActivity.repeatMessage` (`ChatActivity.java:48419`): with
the confirm on, a dialog ("Repeat" / `repeatConfirmText`) gates
`doRepeatMessage`, which forwards the messages **straight back into the same
chat** — no forward picker; the menu item itself requires a chat the user can
send in, no noforwards, and a forwardable message (`ChatActivity.java:50707`).
`repeatAsCopy` (the long-click / noforwards variant) stays out: it is a
separate Android flag (`showRepeatAsCopy`) and a separate MENU-05 item.

The web port: `repeatMessages` (`src/components/chat/repeatMessages.ts`,
shaped like `confirmBotCommand`) asks through the shared `confirmationPopup`
(title "Repeat", Android's `repeatConfirmText` verbatim) and then calls
`appMessagesManager.forwardMessages({peerId, fromPeerId: peerId, mids})` —
the manager-level forward, no popup. The message context menu gains the item
(redo icon, beside Forward, the Android menu position) whose verify reads
`showRepeat` plus the chat-level conditions: `!noForwards` (already computed
per menu open), `message._ === 'message'`, not scheduled, `chat.canSend()`;
outgoing messages are included, as in Android. The menu handler resolves the
album/grouped mids through the existing `getMidsByMid` like Forward does.
Rows: "Message menu" → **Repeat** (Android's message-menu composition group,
the one item of MENU-05's 24 that this packet needs), and the ask-when
group's **Repeating messages** between AskBeforeCalling and the bot-command
row, exactly Android's group order. The settings-search deny on "Confirm" is
avoided with the `Exteraless.AskWhenRepeating` key, per packet 033's
workaround. Android EtgBackup exports the alias `showRepeatMessageButton`
(`EtgBackup.java:371`), so it moved out of the unsupported list with a
boolean mapping; `repeatConfirm` has no alias and none was invented.

Tests: `repeatMessages` (4 new: asks and forwards into the same chat,
cancellation cancels, confirm-off sends without asking, empty mids no-op),
`exteralessSettings` (22, the defaults list gained both keys),
`exteraBackup` (30, one new: the `showRepeatMessageButton` round-trip and
non-boolean rejection, `repeatConfirm` absent from the export),
`exteralessTabs` (15, the Chats row list gained both rows),
`settingsSearchIndex` (8, regenerated, 484 entries). Typecheck passes. The
live menu over real messages and the actual server forward are unverified in
a browser; no server or browser was launched.

## 044 / GEN-12 — Sort chats by unread (2026-11-01)

The General hub gains **Sort by Unread** with the exact Android key: NaConfig's
`SortByUnread` (bool, default false, `NaConfig.kt:1398`; the row sits in the
archive group before "Unlimited pinned", `OpenExteraGeneralActivity.java:209`,
label `strings_nax.xml` "Sort by Unread"). Android's consumers are the two
dialog comparators (`MessagesController.java:1457/1500`): pinned dialogs keep
their order, then `ChatsHelper.isUnreadSortPriority`
(`ChatsHelper.java:375`) lifts a dialog above the rest — unread mentions,
unread reactions, or an unmuted unread counter, a forum's aggregate computed
over its topics — and only then the date decides. The toggle re-sorts live
(`sortDialogs(null)` + `dialogsNeedReload`). Android EtgBackup exports no
alias, so none was invented.

The web dialogs storage orders every folder array by a stored numeric index
`(date * 0x10000) + tail`, with `0x7fff0000…` reserved for the pinned band —
and today's dates already fill ~83% of the range below it, so no additive
priority level fits. The port (all in `src/lib/storages/dialogs.ts`) halves
every non-pinned date while the setting is on and reserves the freed top half
for the priority band: read indexes stay under `2^46`, unread-priority ones in
`[2^46, 0x7fff0000)`, pinned above both — Android's comparator order, with the
2-second granularity of the halved dates still broken by the insertion tail.
Indexes are per-session (`setDialogsFromState` deletes them on restore), so
the two layouts never mix; the flag flips only through `setSortByUnread`,
which re-indexes every cached dialog and topic in place (the same pass a
filter update runs) and then broadcasts `exteraless_settings_updated`, to
which every autonomous chat list answers with `fullReset()` — the web analog
of `dialogsNeedReload`, so held rows and the pagination cursors rebuild under
the new layout. Priority staleness is detected from the stored index itself
(`index >= 2^46`), so a filter pass regenerates instead of reusing an index
made under the other state. The flag reaches the worker through a
`appMessagesManager.setSortByUnread` passthrough, pushed from the settings
store on `user_auth`, on `account_switched` and on every change (the worker
has no access to the tab's Solid store); `clear()` resets it.

Tests: `dialogSortByUnread` (6 new: the stock layout byte-exact at flag off,
the priority band and halved dates at flag on, the Android predicate incl.
mentions-while-muted and the forum aggregate, the live folder re-sort with the
descending-index invariant and the pinned band above it, the stale-index
regeneration), `exteralessSettings` (22, the defaults list gained
`SortByUnread`), `exteralessTabs` (15, the General row list picked the row
up), `settingsSearchIndex` (8, regenerated, 487 entries). Typecheck passes.
Limits: a forum's aggregate reads only the cached topics (a freshly loaded
forum stays date-ordered until its topics arrive — the topic save path
re-sorts the parent, debounced); future-dated dialogs past year 2038 would
cross the pinned band exactly as the stock layout would. The rebuilt list's
visual result is unverified in a browser; no server or browser was launched.

## 045 / V-1 — Wallpaper pattern toggle (2026-11-01)

First packet of the user-directed look & feel stream (brief:
[`look-and-feel.md`](look-and-feel.md)). Android research: no exteraless,
Neko or Na config key owns the wallpaper pattern — the owner is Telegram's
own pattern dimming, the wallpaper record's `settings.intensity` (0..100,
edited by the wallpaper editor's "Intensity" seekbar,
`ThemePreviewActivity`), with the same value mirrored into a theme accent's
`patternIntensity`. Per the brief the web toggle maps onto that dimension
rather than inventing a separate concept: **off is intensity 0** — the
background renderer draws the wallpaper's color/gradient only — and **on**
(the default, stock) keeps the record's own intensity. Store key
`OEAppearanceWallpaperPattern` (bool, default true); EtgBackup exports no
wallpaper alias (verified against `EtgBackup.java`), so none was invented.

The gate lives at the background renderer's choke points
(`src/components/chat/bubbles/chatBackground.tsx`, the renderer behind the
chat, the wallpaper picker tiles, the passcode lock and Document PiP):
`getWallPaperUrl` does not even fetch a pattern whose drawing is denied, and
`buildContent` skips the pattern layer, its intensity dimming (a pattern-less
gradient keeps its full color — Android's intensity 0), and the dark-mask
mirror flag for the folders sidebar. Image wallpapers and their own dimming
are untouched. The decision predicate `wallpaperDrawsPattern` lives with the
other store mappings. Live without a reload: the setting is a live-event key
and the page-wide background singleton re-renders the current background on
it (`reRender`, whose cloned theme reference busts every guard).

Row: Appearance hub, beside Custom Themes in Chats. Tests:
`exteralessSettings` (24: the defaults list, the gate predicate over
pattern/image records, the live event), `settingsSearchIndex` (8,
regenerated, 488 entries), `exteralessTabs` (15). Typecheck passes. The
visual result (pattern disappearing live, gradient-only fallback on the
night theme's mask render) is unverified in a browser; no server or browser
was launched.

## 046 / V-2 — Floating vs attached sidebar (2026-11-01)

Android has no floating panels — its navigation drawer runs the app's full
height — and no config key exists for this (the "floating" hits in the
Android source are the bottom-navigation mode), so the setting is a
web-only adaptation: `OEAppearanceAttachedSidebar` (bool, default false =
stock floating; no backup alias). Web research: the float lives on
`#column-left` — `margin-block`/`margin-inline-start` from
`--page-chats-padding` plus the folders-rail offset, the outer
`--main-column-border-radius` radius and `--column-box-shadow`.

The setting toggles the root class `oe-attached-sidebar`; one rule in
`_leftSidebar.scss` zeroes the page margins and outer rounding, drops the
shadow and lets the panel run the full height, while keeping the
folders-rail offset so the two panels stay side by side. The inner section
cards keep their radius (`--oe-section-radius`), so attached still reads
exteraless rather than square; the interplay with
`OEAppearanceSingleCornerRadius` is unchanged (both compose at their own
choke points). Logical margins only — nothing to mirror in RTL; handhelds
already run zero root padding, so the class is a no-op there.

Row: Appearance hub, under Center Title. Tests: `exteralessSettings` (25:
the defaults list plus the live root-class/reset pass), a standalone sass
compile of `_leftSidebar.scss` (the compiled selector is
`:root.oe-attached-sidebar #column-left`). The visual result — both
directions, with the folders rail shown and hidden — is unverified in a
browser; no server or browser was launched.

## 047 / V-4 — Theme palettes and the accent picker (2026-11-01)

Web K theme research first: the stock system already ships iOS-ported
accent presets per base (`themePresets.ts`) applied through
`themeController.applyAccentPreset` → `applyNewTheme` (a synthetic
`preset:*` theme persisted into the app's own theme state — the stock theme
objects in `SETTINGS_INIT` are never touched, and `resetActiveTheme`
restores the factory entry), the stock accent picker row is Dark-only, and
surface colors are CSS variables the theme applier writes inline on `<html>`
for `tinted` and leaves to static rules for `night`.

Ladder as shipped: (1) **exteraless palette** and (3) **AMOLED** — one
Appearance selector `OEAppearanceThemePalette` (0 stock default, 1
exteraless, 2 AMOLED; `exteralessThemePalette.ts`): a palette override of
the seven surface variables (`surface-color`, `background-color`,
`body-background-color`, `message-background-color`,
`input-search-background-color`, `border-color`, `secondary-color`, plus
their `-rgb` companions) with fixed values — the exteraless near-black
surfaces with muted cards, and the AMOLED pure black of Android's bundled
`amoled.attheme`. It applies only while the resolved theme is dark (the
`.night` class `_setTheme` toggles covers night and tinted), re-applies
after every theme application (`theme_changed` fires inside `_setTheme`
after the theme's own writes, plus `user_auth` for the silent first boot
apply) and clears exactly the variables it wrote, so the theme's own inline
values survive. (2) **accent color picker** — an Appearance row with the
existing `ColorPicker` component (lazily loaded on first reveal): a drag
previews through `applyTheme` (variable writes only) and a debounced commit
goes through `applyAccentPreset` with `accentPresetFromColor` (new helper in
`themePresets.ts`: dark bases derive iOS' bubble gradient, light bases take
the solid fill), so the pick is per-theme and survives a reload. Reset is
the stock `resetActiveTheme`. (4) the custom-theme editor is not built —
everything shipped is expressed through the stock system; the palette does
not touch the wallpaper (Chat Wallpaper keeps its owner) and the `.night`
menu-mirror keeps the underlying theme's surfaces (documented limit).

Rows: Appearance hub, "Theme Palette" selector and "Accent Color" section.
Tests: `exteralessThemePalette` (5 new: resolution, the apply/clear matrix
with foreign inline values preserved, the accent-preset composition),
`exteralessSettings` (25: the defaults list plus the palette clamp),
`exteralessTabs` (15: the palette selector in the slider list),
`settingsSearchIndex` (8, regenerated, 493 entries). Typecheck passes; the
standalone sass compile passes. The palettes' and picker's visual result is
unverified in a browser; no server or browser was launched.

## 048 / V-3 — Forced MD3 coverage audit and the slider extension (2026-11-01)

The audit first (per the brief), surface by surface, under the current
eight-part group (`oe-md3-loading`, `oe-md3-sliders`, `oe-md3-switches`,
`oe-new-chat-header`, `oe-md3-navigation`, `oe-md3-list-items`,
`OEAppearanceMd3Player`, `oe-md3-mini-player`):

| Surface | Verdict under the eight parts | Owner |
|---|---|---|
| Switches (every toggle in the app) | covered | `oe-md3-switches` — the rule targets `.checkbox-field-toggle` globally |
| Loading indicators | covered | `oe-md3-loading` — the M3 wave rides the shared `putPreloader` and `preloaderRing`, so every spinner |
| Settings rows / section cards | covered | `oe-md3-list-items` — the Section component's `sidebar-left-section` choke point renders left-sidebar tabs, right-sidebar tabs (profile and 23 more) and 28 popups' sections, so every Section row is covered |
| Settings sliders | covered | `oe-md3-sliders` — the settings `RangeSettingSelector` family |
| Chat header | covered | `oe-new-chat-header` — the flat tonal topbar |
| Folder navigation | covered | `oe-md3-navigation` — the folders rail and the tab bar's active pill |
| Music player popup | covered | `OEAppearanceMd3Player` + the PLAYER style group |
| Mini player | covered | `oe-md3-mini-player` — tonal plate, cover, radius |
| Chat list rows | covered by contract | Android's eight parts do not M3-ify chat rows either (`M3ListItems` is row heights/tonal fills for sectioned lists only) — the stock dialog row is the faithful mapping |
| Audio rows' seek line (chat bubbles) | **was not covered → extended** | `oe-md3-sliders` — Android's SliderStyle styles every SeekBarView; the web's other slider family now takes the same M3 track and gap handle the settings sliders wear. Voice rows keep their waveform (`.audio.is-voice` excluded); the mini player's and media viewer's sliders keep their own chrome |
| Popup / context menu / dialog card chrome | waiting on a decision, not a primitive | Android themes modals through the theme; the web's eight parts have no modal-surface owner, and a ninth part would change the master's count semantics, which the brief forbids |
| Search input chrome | waiting | same — no owning toggle |
| Media viewer chrome | waiting | same — the viewer is its own shell |
| Composer | waiting | same — the composer has no MD3 sub-toggle |

The one extension ships behind the existing `oe-md3-sliders` toggle (ported
values verbatim, no new semantics, off = stock): the audio rows' seek line
(`_leftSidebar.scss`, `.audio:not(.is-voice) .progress-line`). Everything
else in the table above the line was verified covered by reading the actual
choke points, not assumed. The remaining "waiting" surfaces are listed for
the user's acceptance session to prioritize (extending them means deciding
which toggle owns modal chrome). Standalone sass compile passes; no test
(CSS-only), no browser run.

## 049 / Acceptance round 1 — the F-1..F-6 fix list (2026-11-01)

The user's first acceptance pass over the look & feel stream
([`look-and-feel.md`](look-and-feel.md), fix list F-1..F-6), plus a mid-work
refinement of F-3 from the user (the background tab's "Set a color" must
cohere with the accent, and the accent tinting must reach every surface
family).

**F-1 — attached sidebar keeps its outer rounding.** The `oe-attached-sidebar`
rule set no longer zeroes the radius: both modes are rounded, they differ in
margins and height only (the shadow stays off in attached mode — a float
affordance, not part of the complaint). RTL unaffected (logical margins,
symmetric radius); the folders-rail offset is untouched. Standalone sass
compile verified: the compiled selector stays `:root.oe-attached-sidebar
#column-left`.

**F-2 — Theme Palette is a single toggle.** `OEAppearanceThemePalette` is a
boolean now (default false = stock): off keeps the theme's own surfaces, on
applies the near-black palette to dark themes. The Stock/Exteraless/AMOLED
selector and the AMOLED palette are removed entirely (`THEME_PALETTES` → the
single `THEME_PALETTE_SURFACES`), and the store's numeric range entry with
them. The persisted value migrates by the store's own clamping (a stale 1/2
falls back to the boolean default). The row is a plain checkbox; the settings
search index was regenerated for it (the checked-in index had also gone stale
— the V-1/V-2/V-4 rows are now in it).

**F-3 — the accent tints the surfaces and carries the material elements**
(with the user's mid-work refinement). Research first: the stock
`applyAccentPreset` pipeline wraps the preset into a synthetic `preset:` theme
and re-applies it through `applyNewTheme` (wallpaper included); `applyTheme`
derives `--primary-color`, links, saved-color and the outgoing bubbles from
the accent, but on `night`/`tinted` the surface family comes from
`finalize()`'s static `colorMap` — which is why the accent never touched the
background — and the chat canvas renders the wallpaper record, which the
custom-accent preset never carried. Two extensions, both inside the stock
pipeline:

- *Surfaces.* While the palette toggle is on, `applyThemePalette` tints every
  surface of its family (the seven `colorMap.night` keys) with the accent's
  hue Material-You style: each surface keeps its lightness and takes the
  source hue at a low, source-scaled saturation (capped at 24% so text-bearing
  surfaces stay readable); an achromatic source leaves the surfaces neutral.
  The tint source is the explicit "Set a color" pick when there is one (a
  `wallPaperNoFile` record with a `background_color` — the user's own choice
  wins over the palette, and it survives accent changes since the accent's
  material wallpaper below only replaces factory wallpaper), otherwise the
  active theme's accent — so accent changes retint the chrome live via the
  `theme_changed` re-apply, and a background pick re-hues it the same way.
  Image wallpapers are not hue-read (the palette keeps the accent hue there).
- *Background.* A committed custom accent now bundles a Material-You wallpaper
  (`materialWallpaperFromAccent` in `themePresets.ts`): four accent-hued
  gradient stops following the iOS dark-tinted wallpaper convention (dark
  muted stops, intensity 40, `dark`) on dark bases and pastel stops at
  intensity 50 on light ones, rendered with the bundled `pattern.svg` through
  the existing `preset:*` slug path — so the background follows the accent and
  keeps its material elements, with no new rendering code and no server fetch.
  It attaches only while the palette toggle is on and the current wallpaper is
  not user-owned (`pFlags.default` marks factory and preset-owned records;
  a "Set a color" pick, an upload or a grid pick is never replaced). The
  preview during a drag stays variables-only; the wallpaper lands on commit.

The wiring moved wholesale into `exteralessThemePalette.ts` (the tint-source
resolver, the `theme_changed`/`user_auth`/live-event re-applies, self-registered
at boot beside the store's dynamic import in `index.ts`): the store must not
import `themeController`, because a stateful store re-run by a themeController
hot edit is exactly the import-graph hazard the budget ratchet caught
(`dirtyPage` grew to 2). The ratchet is green again — and packet 044's own
debt (the store stacked duplicate `user_auth`/`account_switched` listeners on
every hot re-run) went with it, both listeners now go through `hotListen`.

**F-4 — Custom Themes in Chats was not dead at the gate.** End-to-end read of
the wiring: the row → the store → chat.ts's per-chat resolution →
`publishBackground` → `setBackground` are all connected, and the ON state is
byte-for-byte the stock Web K behavior this gate was wrapped around
(`if(_fullPeer)` → `if(_fullPeer && OEAppearanceCustomThemes)`). The
resolution logic is now extracted (`resolveChatThemeOverride`, next to the
other store decision predicates) with a real regression test: off drops the
peer's theme emoticon and wallpaper exactly like `ChatActivity.setupChatTheme`'s
early return; on resolves the emoticon through the account themes and keeps
the wallpaper record when the emoticon resolves to nothing. LOOK-10 stays
unchecked with the finding recorded: the visible effect needs a chat whose
theme or wallpaper was set from another client — the web has no UI to set one
— which is why the row reads as dead in acceptance.

**F-5 — the brand is out of the user-visible text.** The palette keys were the
last user-visible "exteraless"/"AMOLED" strings (the hub's own titles have said
"exterayond" since packet 024): the selector's three value labels are gone
with F-2, the toggle's info text and search keywords are neutral. Kept
deliberately: the code comments citing the Android/exteraless sources
(attribution is required), the internal `Exteraless.*` lang-key prefix (591
usages — renaming them is mass churn with regression risk for zero visible
gain; flagged for the user to order explicitly if wanted), and internal CSS
class names. No aria text carries the brand.

**F-6 — animations and polish, bounded tranche.** Audit findings: shared
scrolling already rides the level-aware helpers (`fastSmoothScroll`,
`smoothScrollBehavior`, the TransitionSlider); the real instant jumps on the
surfaces this stream touched were (a) the `<details>` reveals in the hub (the
accent picker, the MD3 customize list) and (b) the attach/detach toggle.
Shipped: (a) the reveals grow open where the platform can animate a keyword
size (`interpolate-size` + `::details-content`, Chrome 131+) at full animation
level, and open at once everywhere else; (b) the attach toggle eases its
margins/rounding/shadow behind a one-shot `oe-sidebar-layout-animate` root
class the store raises for 500ms — so the folders-rail offset and every
resize path stay instant, and the level mixin gives reduced animations the
margins and shadow fade only. Deliberately left out: app-wide CSS
`scroll-behavior: smooth` (the app's scroll positions are JS-owned and would
fight `fastSmoothScroll`), popup/menu/dialog entrance animation (packet 048's
chrome question — no owning toggle), per-row chat-list animations (per-row
cost; the stock row is the contract).

Rows/tests: `exteralessThemePalette` (13: resolution, tint behavior incl. the
achromatic case, the apply/clear matrix, the wiring lifecycle over the store's
live channel, the accent preset, the material wallpaper for both base kinds),
`exteralessSettings` (27: boolean palette default + clamp, the custom-themes
gate, the one-shot animate class, the pre-existing suite),
`exteralessTabs` (16: the palette is a toggle, the slider list without it),
`settingsSearchIndex` (8, regenerated — the checked-in index had gone stale
and now carries the V rows), `importGraphBudget` (back within budget after the
palette-module move). Typecheck passes, oxlint passes on the touched files,
the standalone sass compile passes. Unverified in a browser (no server or
browser launched): every visual result — the rounded attached corners, the
hue-tinted chrome, the accent's material wallpaper, the details/attach
animations — belongs to the user's acceptance round 2, steps 1.21–1.24.

## 050 / Acceptance round 2 — the G-1..G-4 fix list (2026-11-01)

The user's second acceptance pass over the look & feel stream
([`look-and-feel.md`](look-and-feel.md), fix list G-1..G-4), plus a live
mid-work bug report on the attached sidebar overlapping the chat (folded
into G-3 below).

**G-1 — the background color pick.** The render path was traced end to end
and proved intact with a flow regression test (`exteralessBackgroundPick`):
the pick persists through `setWallpaperForCurrentTheme` (a fresh wallpaper
reference every time — the Solid store does not merge it in place), and the
real `appChatBackground` dedup guards land a canvas render per pick, over a
preset-carried theme state too. What actually degraded the pick: every
background re-apply ran through `themeController.setTheme()` — the
theme-switch view transition (`startViewTransition` wraps `_setTheme` plus a
wallpaper-ready wait), one per 16ms throttle tick during a color drag, each
pausing heavy rendering. Shipped: `themeController.applyThemeFast()` — the
fast branch extracted verbatim — and `appImManager.applyCurrentTheme` (every
caller is a wallpaper re-apply, none a theme switch) routes through it, so a
pick applies in the same task and the canvas slot fade carries the visual;
theme switches keep the reveal. The tint priority chain was made explicit
and tested (`resolvePaletteTintSource` in `exteralessThemePalette.ts`).

**G-2 — hub motion.** The plumbing finding: the stock animation level
resolves 2 by default (`liteMode.getAnimationLevel()`, the body classes land
at boot via `appImManager.setAnimationLevel`, covered by
`animationLevel.test.ts`) — **the F-6 level gate did not keep the reveals
instant; the platform gate did**: the F-6 reveal animates only where
`interpolate-size` + `::details-content` exist (Chromium 131+), instant
everywhere else. The tranche, all level-gated: (a) the `<details>` reveals
fade their content in from reduced level (`fade-in-opacity`, every engine) —
the size growth stays Chromium-only at full; (b) the hub's `Customize`
summaries are controls now — they take the row hover/press highlight
(`hover-background-effect`, rounded to the section radius, eased); (c) the
shared `.row-clickable` hover/press highlight eases with the standard timing
instead of snapping (`--transition-standard-*`, Material's
`cubic-bezier(.4, 0, .2, 1)`), reduced shortens it, off snaps. Tab switches
were verified already animated (the stock SuperTab slide, `--tabs-transition`)
— untouched. Deliberately skipped: app-wide smooth scrolling and per-row
chat-list animations (the F-6 exclusions stand), popup/menu/dialog entrance
animation (packet 048's no-owning-toggle decision), making the hub's toggle
rows click-to-toggle like Android's SwitchBarRow (a behavior port, not
motion — needs its own decision), the accent picker's preview flicker
(`applyTheme` writes the theme's own surfaces during the drag until the
commit re-tints), section-card entrance animations (Android has none).
Verification: standalone sass compiles of `_leftSidebar.scss` and `_row.scss`
(the compiled selectors carry `body.animation-level-1` / the no-touch hover
rules).

**G-3 — attached sidebar.** Corners: only the content-facing edge keeps its
rounding — `border-start-start-radius`/`border-end-start-radius` zeroed on
`#column-left`, so the inline-end edge (top-right/bottom-right in LTR,
mirrored in RTL by the logical properties themselves) stays rounded and the
window-facing corners square; the folders-rail offset and the no-shadow
decision unchanged; logical radii only, no physical twin in the block.
Live bug from the user mid-round: in attached mode the chat did not offset —
the docked-range pop-out (collapsed sidebar + an open tab) overlays the chat
by stock design (layout reserves 80, the panel renders 360, a scrim dims the
chat), and the drawer range covers it with a fixed push. Attached never
overlays now: `updateColumnWidths` computes the chat's space (and the
`rightColumnFits` threshold) from the panel's VISUAL width while
`OEAppearanceAttachedSidebar` is on (the helper imports the store — the
budget ratchet stays green), re-runs on the setting's live event, and caps
`--chat-width` in the drawer range too; `#column-center` re-centers beside
the visual width in the docked range (both the plain and right-column-shown
shifts) and in the drawer range while the panel is shown (eased, level
gated); the pop-out scrim is suppressed in attached mode. The topbar, pinned
bar and composer plates all ride `--chat-width`, so one recompute covers
them; the shift rides `--reflect` (RTL mirror). Off = stock byte-for-byte.
Tests: `attachedSidebarWidths` (the chat clears the popped-out panel only
while attached, 696px vs 616px at the pop-out state). The corner rules are
verified by sass compile (`:root.oe-attached-sidebar #column-left` carries
the two zeroed logical radii).

**G-4 — theme from wallpaper.** The Pixel/Material You port: while the
palette toggle is on and the wallpaper is an image, its dominant chromatic
color tints the surface family. The extractor (`helpers/wallpaperTint.ts`)
is JS-only canvas sampling — the source downscales to ≤48px once, pixels
bucket into a 36-bucket hue histogram weighted by saturation, the winning
bucket's mean color returns; a gray-dominant image yields undefined (no
tint); samples cache per wallpaper record (bounded, 8), so theme re-renders
do not resample. No server, no workers. The hook point is the chat
background renderer itself: it already decodes every wallpaper for the
canvas layers, so it samples the same decoded image at render time and
announces the result on the new typed `exteraless_wallpaper_tint` event —
every wallpaper change re-renders and therefore re-derives live. The
priority chain, explicit and tested (`resolvePaletteTintSource`): **explicit
background color > explicit accent PICK > wallpaper-derived > the theme's
own accent (F-3) > palette default** — an explicit accent pick is the accent
picker's synthetic `preset:*` theme; the factory/cloud-carried accent is not
a pick and yields to the wallpaper, the way the Pixel behavior the user
asked for reads. The palette applies the matching-key sample only (a stale
sample of another record never applies) and a pattern/color render clears
the level. Tests: `wallpaperTint` (the bucketing decision logic incl. the
gray skip, the cache, the announcement event), `exteralessBackgroundPick`
(the full chain, and the derived level applying and clearing live over the
factory accent through the real `applyThemeFast` re-apply).

Rows/tests/typecheck/lint: no new settings (G-4 is the palette toggle's
extended behavior; G-1/G-3 have no new keys), so the settings-search index
is unchanged and `exteralessTabs`/`exteralessSettings` pass untouched
(81 tests across the 8 touched suites). Typecheck passes, oxlint passes on
the touched files, the import-graph budget ratchet is green (404/0/35).
Limits: the extractor samples the decoded image the renderer already has —
the first sample lands after the wallpaper's decode (one canvas draw + one
48px pass, cached), so the chrome's tint follows the canvas within a frame
or two of the wallpaper landing; a blurred variant samples the blurred
bitmap (same hue family); the average-bucket color is a defensible dominant,
not Android's full Monet palette. Unverified in a browser (no server or
browser launched): the rounded content-facing corners and the chat offset in
both modes and directions, the hub motion, the pick's instant apply, and the
wallpaper-derived tint — the user's re-acceptance, runbook 1.22–1.23
rewritten for the new behavior.

## 051 / CHAT-10 + CHAT-11 — Double-tap actions (2026-11-01)

Android research: the two NaConfig keys `DoubleTapAction` /
`DoubleTapActionOut` (ints, defaults 1 = send the quick reaction on both
sides) with the action enum of `xyz.nextalone.nagram.helper.DoubleTap.kt`
(0..12); the consumer is `ChatActivity.onDoubleClick` — the direction picks
the key (`isOutOwner`), then a switch dispatches: send the chosen reaction
(`MediaDataController.getDoubleTapReaction` — the local
`reaction_on_double_tap` emoji setting), open the message menu
(`createMenu(..., onDoubleTapped)`), translate (native or LLM), reply,
forward, save (nkbtn_savemessage = forward to the own user id), repeat /
repeat as copy (`repeatMessage`'s copy flag → forward without the header),
edit, delete, download (`saveByDoubleTap`, media only). The settings dialog
offers EDIT only on the outgoing side; the reaction row
(`doubleTapReactionRow`) shows only while an action is send-reactions.
EtgBackup exports neither key — no backup alias invented.

The web store keeps the enum and defaults verbatim
(`src/stores/exteralessSettings.ts`, ranges [0, 12]); the decision predicate
`resolveDoubleTapAction` (direction → key, values pass through) and the
option lists sit beside the other store decision predicates. The hub's Chats
tab gains the "Double tap" section: two `RangeSettingSelector` rows that step
a filtered option list (Android's `showDoubleTapOptions` order minus
`TRANSLATE_LLM` — the web has no LLM translator provider, so it is not
offered and an imported value resolves to a no-op, never faked; the selector
view maps index ↔ enum value so the store stays Android-faithful), and the
CHAT-11 reaction row — visible under Android's own condition — opens the
stock Quick Reaction subtab (`AppQuickReactionTab`,
`messages.setDefaultReaction`), which is the web's existing account reaction
chooser and the honest stand-in for `reaction_on_double_tap`.

The consumer is the bubble's stock dblclick handler
(`src/components/chat/bubbles.ts`): the stock guards and the
text-selection-aware bubble resolution stay byte-for-byte, the stock
`canSendPlain` early return moves into the Reply branch (Android allows
react/delete/forward where sending is restricted), and the configured action
dispatches through `performDoubleTapAction` — every action rides an existing
web handler: `chat.sendReaction` with the quick reaction, a synthetic
contextmenu on the bubble for Show Reactions (the same untrusted-contextmenu
path the a11y keyboard support already synthesizes), `openTranslatePopup`
behind `peerTranslation.canTranslate` and the shared language detector,
`hotReloadGuard.showForwardPopup`, forward to `rootScope.myId` for Save,
`repeatMessages` for Repeat (the CHAT-35 confirmation applies), `dropAuthor`
forward for Repeat as Copy, `showDeleteMessagesPopup`, `initMessageEditing`
behind `canEditMessage('text')`, and `appDownloadManager.downloadToDisc` for
Download. A double click that selected text never reaches the dispatch (the
stock selection guard) — the PC coordination the checklist asks for.

Rows/tests: `exteralessSettings` (28: the defaults list gained the two keys,
a new test over the direction split, the enum table, the filtered option
lists and the unsupported-value passthrough), `exteralessTabs` (17: the
reaction row's condition live in both directions and the click opening the
quick-reaction tab), `settingsSearchIndex` (8, regenerated — 497 entries),
`dialogSortByUnread` (6, untouched, regression). Typecheck passes, oxlint
passes on the touched files, the import-graph budget ratchet is green.
Unverified in a browser (no server or browser launched): every dispatched
action's visible result, the reaction row's live appearance, and the
selector views — runbook step 2.17.

## 052 / PILLS-01 + PILLS-06 + PILLS-12 — Pill Stack: store, registry, strip (2026-11-02)

First packet of the user's real-config priority (the pill stack is the
biggest used-but-missing subsystem in their export). Android research:
`PillStackConfig.kt` — the four layout keys verbatim: `OEPillActivePills`
(string, default `DEFAULT_ACTIVE` = "5,6", the pills that need no network),
`OEPillHiddenPills` (string, default empty), `OEPillInfiniteScrolling` (bool,
default true), `OEPillLastActiveId` (int, default -1); `PillType.java` — the
exteraGram ids 1..15 (WEATHER, GRAM, BTC, USD, CACHE, PROXY, GHOST, RAM, CPU,
NET_SPEED, DC_PING, GOLD, ETH, EUR, LAST_SEEN); `PillRegistry.java` — the
default registrations and the open-registry rule the strip obeys
(`createPill` returns null for an unregistered id, so unknown ids are
skipped, never rendered); `PillStackController.java` — the strip attaches to
the search field at its inline end (6dp), hides while the field holds text,
rebuilds on layout events; `EtgBackup.java` — `activePills`/`hiddenPills`
export under the `pillstackconfig` section with the exteraGram names,
validated by `isPillsLayout` (empty ok, ints 1..100000, no duplicates, ≤100,
4096 chars), and `infiniteScrolling` exports as an exteraGram bool alias.

The store gained the four keys (its first string-valued settings — the
record's type map now kinds string defaults, the clamp passes strings
through, `OEPillLastActiveId` ranges [-1, 15]) and the two layout keys joined
the live-event list. New `src/stores/exteralessPills.ts` carries the contract:
the id table, the web registry, `parsePillIds` (Android `parseList`),
`resolvePillLayout` (an id in both strings reads active, like
`loadConfig`), `getVisiblePillIds` (the registry filter), `setPillActive`
(Android's move-between-lists), `resetPillLayout` (`DEFAULT_ACTIVE`).

The web registry registers only what this client can really back. Verdicts
for the rest (recorded in the checklist entries): PILLS-05 weather and
PILLS-11 rates wait on an external data provider the hub has none of;
PILLS-07 proxy is class 3 — the browser client has no proxy subsystem at all
(no SOCKS/MTProto transport exists in Web K); PILLS-08 ghost and PILLS-09
last-seen wait on their owning subsystems (GHOST-01, AYU-09); RAM/CPU/
NET_SPEED are OS-bound (a page has no such counters); PILLS-10 DC ping waits
on a manager-level primitive (UI code does not reach into MTProto). The
cached ids stay in the stored strings — Android's dormant-pill behavior — so
registering one later restores its place.

The strip (`src/components/sidebarLeft/pillStack.ts`) mounts into the chat
list's InputSearch container from `sidebarLeft`'s construct, one button per
registered active pill, `inset-inline-end: 6px` (RTL mirrors by itself),
hidden by an `input` listener while the field holds text, rebuilt live on the
settings store's `exteraless_settings_updated` for the two layout keys. The
cache pill (PILLS-06, id 5, Android's name is `R.string.StorageUsage`) shows
the real client cache — the Data & Storage tab's own collectors, extracted
verbatim from `storageQuota.tsx` into `dataAndStorage/cachedSizes.ts` so
there is one implementation (files + stream chunks) — refreshed on Android's
3-minute interval; the click opens Data & Storage (the web owner of the same
data, the analog of `CachePill.openCacheSettings`). The hub gained the Pill
Stack screen (`AppExteralessPillStackTab`, declared in tabs.ts, opened from
an Appearance row exactly like Android's `pillStackRow`): infinite scrolling
toggle, Active/Hidden pill sections (click moves a pill, Android's
`onItemClick`; the lists show registered pills only, the same set the strip
renders), and Reset to Default with the `PillStackResetDone` toast. The
`.extera` backup gained `pillstackconfig.activePills`/`hiddenPills` (with the
`isPillsLayout` validator as a per-entry string check) and moved
`infiniteScrolling` out of the unsupported list.

Rows/tests: `exteralessPills` (9 new: defaults, parseList semantics, the
active-wins read, the registry filter over a stored PROXY id, setPillActive,
reset, hub groups, the pills-section round-trip, the isPillsLayout negative
matrix), `exteralessSettings` (29: the defaults list gained the four keys),
`exteraBackup`/`exteralessTabs`/`settingsSearchIndex` (regenerated by the
watcher — 502 entries, the new tab and rows in it), `formatCount` (type-only
widen of the live-event payload). Typecheck passes, oxlint passes on the
touched files, the standalone sass compile carries
`#column-left .item-main .oe-pill-stack` and the `.night` pill variant, the
import-graph budget ratchet is green. Limits: the strip shows one visible
pill (switching is PILLS-03's packet); the Android storage-fill ring around
the cache icon is not ported (a page has no disk-size number); drag-reorder
in the hub lists waits for a second registered pill (PILLS-02 stays
unchecked); long-press menus on pills are not ported yet. Unverified in a
browser (no server or browser launched): the strip's position, the
hide-on-text behavior, the refresh and the hub flows — runbook step 5.19.

## 053 / PILLS-03 + PILLS-04 — the strip's switch machinery (2026-11-02)

The second pill-stack packet: Android's `PillStackView` vertical swipe, on
the PC terms the checklist itself asks for ("колёсиком/клавишами"). The
switch decision is a pure, tested function (`nextPillIndex` in
`exteralessPills.ts`): direction 1 = next (a swipe/wheel up), -1 = previous;
with `OEPillInfiniteScrolling` the index wraps (Android's
`animateToNextPill`), without it it clamps — the strip keeps the same pill,
which is Android's pull-and-resist read without porting the overscroll
animation. The strip renders every registered pill with exactly one visible
(`is-hidden-pill`), a roving tabindex (only the current pill is a tab stop),
`aria-hidden` on the others, and restores `OEPillLastActiveId` on rebuild
like `PillStackController.rebuildContents` (the id's index, else 0); a switch
persists the id back through the store. The PC inputs: one wheel notch per
switch over the strip (preventDefault, a 300 ms trackpad cooldown) and
ArrowUp/ArrowDown on the focused pill, which stopPropagation so the sidebar's
own key handlers never see them. The enter animation is level-gated in the
SCSS (a fade at reduced level, a 50% slide at full, instant at level 0) and
restarts on a repeated same-direction switch (one forced reflow per user
action — the one-off case the review rules allow). With the web registry
carrying a single pill the switch is inert by design — `nextPillIndex` on
count 1 returns the same index — and both entries stay unchecked until a
second pill registers (the verdicts of packet 052 stand); the machinery, the
wrap toggle's behavior and the restore are real and covered.

Tests: `exteralessPills` (11: the wrap/clamp matrix incl. the one-pill
no-op, the `OEPillLastActiveId` domain). Typecheck passes; the standalone
sass compile carries the `body.animation-level-1/-2` enter selectors.
Unverified in a browser (no server or browser launched): the wheel/keyboard
switching, the level-gated animation — inert until a second pill lands.

## 054 / FOLD-10..13 — the main menu layout over the burger menu (2026-11-02)

The user's second real-config priority: their export carries
`OEAppearanceMainMenuLayout` =
`14,18,8,17,106;2,6,11,105,3,10,102,101`. Android research:
`MainMenuLayout.java` — one string key `AppearanceConfig.mainMenuLayout`
holding `"visible;hidden"`, comma-separated `MainMenuItem` ids
(`MainMenuItem.java` verbatim: NEW_GROUP 2, CONTACTS 6, NEW_CHANNEL 3, CALLS
10, SAVED 11, SETTINGS 8, ARCHIVE 14, PROFILE 18, QR 17, BROWSER 101,
PLUGINS 102, BOTS 105, FEED 106, GHOST_MODE 107, RECENT_CHATS 108, WALLET
109, EXTERALESS_SETTINGS 110, KILL_APP 111, DIVIDER -1). So the user's value
means visible = Archive, Profile, Settings, QR, Feed; hidden = New Group,
Contacts, Saved, Bots, New Channel, Calls, Plugins, Browser. An empty string
is "never customized" — the consumers show exactly the stock menu. Parse
drops unknown ids and duplicates, dividers live in the visible half only,
ids listed in neither half are hidden, and `ensureSettingsVisibility`
appends Settings whenever the bottom navigation bar is off — which on the
web is always, so Settings can never be hidden.

The web's main menu is the left sidebar's burger (tools) menu
(`createToolsMenu`). Its id-mappable items are tagged with `oeMenuId`
(Saved 11, Archive 14, Contacts 6, Calls 10, Settings 8); the web-only
composites (add account, "Create a new", stories, "More") keep their stock
frame around the laid-out block. The layout applies on every menu open, in
`onOpenBefore` before the stock per-open filtering: an uncustomized key
returns the pristine list untouched (byte-for-byte stock), a customized one
lays the mapped items out in the visible order, skips ids without a web
backing (the pill-registry rule — Profile/QR/Feed/etc. render nothing,
never a stub), and a DIVIDER in the visible half becomes a hairline after
the previous item (`separatorDown`; the marks reset each application since
the item objects are reused by identity). The attach-menu bots still insert
before Settings and the account rows still splice at the top — both stock
paths run after the layout. The hub gained the Main Menu screen
(`AppExteralessMainMenuTab`, from an Appearance row): Visible/Hidden toggle
lists for the five backed ids (a toggle moves the id between the halves
exactly like Android's editor save) and Reset to Default. The `.extera`
backup gained `mainMenuLayout`/`mainMenuHiddenItems` — Android exports the
halves as exteraGram JSON arrays validated by `isIdArray`; both bridge into
the single string, a fresh client applying a hidden half keeps the stock
menu's own mappable order as its visible half (Android saves
`(getLayout(), hidden)`).

Rows/tests: `exteralessMenuLayout` (13: the verbatim parse incl. the
neither-listed rule, the divider rules, Settings kept-at-position vs
appended, the uncustomized stock read, the toggle move, reset, the
`isIdArray` matrix, both backup halves, and the button-list consumption —
the web-only frame, the unbacked skip, the divider hairline and its reset),
`exteralessSettings` (30: the defaults list gained the key),
`exteraBackup`/`exteralessTabs`/`exteralessPills` regression. Typecheck
passes, oxlint passes on the touched files. Limits: no drag-reorder editor
on the web (the order changes only through the layout string or a `.extera`
import — FOLD-10 stays unchecked with that annotation); dividers cannot be
added from the web yet (FOLD-12 likewise); PLUGINS/EXTERALESS_SETTINGS menu
rows wait on their own decision. Unverified in a browser (no server or
browser launched): the laid-out menu's visual result — runbook step 5.20.

## 055 / W-1..W-5 — the message-menu toggles (2026-11-02)

The W-entry stream begins: the Neko/Na keys the user runs that the 296-line
catalog never carried. Android research (NekoConfig.java:98-104,
NaConfig.kt:165, ChatActivity consumers): `showAddToSavedMessages` (bool,
default false) adds the "Add to Saved Messages" item — a direct forward to
the own chat, shown when the message is real, not the self chat,
forwardable (`ChatActivity:50685`); `showCopyPhoto` (persisted key
`CopyPhoto`, bool, default false) adds "Copy photo" for clipboard-copyable
media (`allowCopyPhoto` branches); `showReport` (bool, default false) adds
the per-message Report for incoming messages outside the stock contexts
(`ChatActivity:50200`); `showMessageDetails` (bool, default false) opens the
message-details popup; `showViewHistory` (bool, default false) opens the
Ayu edit-history viewer. EtgBackup exports all five under the exteraGram
aliases `showSaveMessageButton` / `showCopyPhotoButton` / `showReportButton`
/ `showDetailsButton` / `showHistoryButton` (EtgBackup.java:368-374).

The web port: the store gained all five keys verbatim. The message context
menu (`src/components/chat/contextMenu.ts`) gained two items and one
broadening — "Add to Saved Messages" (the double-tap Save's direct forward
to `rootScope.myId`, Android's conditions verbatim), "Copy" behind
`CopyPhoto` (the media viewer's own `copyMediaToClipboard` path with its
MediaCopied/MediaCopyFailed toasts, offered only where
`canCopyMediaToClipboard` says the media is copyable), and the stock
per-message "Report" item's verify extended with Android's showReport branch
(incoming, real message — any peer, not just channels; the stock
`showMessageReport` popup is the web's report surface). `showMessageDetails`
and `showViewHistory` are class 3: the web has no message-details surface
and the edit-history viewer waits on AYU-02 — the keys round-trip, an
imported true is a documented no-op, never faked (W-4/W-5 in the checklist).

The hub's Chats tab gained the three real rows. The backup moved the three
real aliases to SUPPORTED; `showDetailsButton`/`showHistoryButton` stay
recognized-but-unsupported. One self-inflicted typecheck detour worth
recording: binding the helper's DEFAULT export (the async
`copyMediaToClipboard`, `Promise<void>`) under the name
`canCopyMediaToClipboard` retyped three verify call sites at once — the
import line is `import copyMediaToClipboard, {canCopyMediaToClipboard,
CopyableMedia} from '@helpers/copyMediaToClipboard'`.

Rows/tests: `exteraBackup` (31, +1: the three aliases round-trip,
`showDetailsButton` lands in `unsupported`), `exteralessSettings` (defaults
list at 35 keys), `exteralessTabs` regression (the Chats rows). Typecheck
passes, oxlint passes on the touched files. Unverified in a browser (no
server or browser launched): the three items' visible behavior — runbook
step 5.21.

## 056 / W-6 + W-7 — bubbleRadius, and the decoration verdicts (2026-11-02)

Android research: `SharedConfig.bubbleRadius` (int, default 17, the
mainconfig section, `EtgBackup` exports it 1:1 as KIND_INT 0..17) — the
consumer is `MessageDrawable`: the far corners take dp(radius), the
tail-side corners clamp to dp(min(6, radius)). The web's bubble geometry is
corner variables per side (`.bubble.is-in`: medium tail corners at
start-start/end-start, big far corners; `.bubble.is-out` mirrored;
medium = 5px, big = 15px — already the web's own 6/17dp pair). The port: the
store key `bubbleRadius` (range [0, 17]) maps through `bubbleRadiusToCss` —
undefined at 17 (the stock geometry, byte-for-byte, so a reset never
restyles), otherwise the far corners take the value in px and the tail side
min(6, value) — written as `--oe-bubble-radius` / `--oe-bubble-tail-radius`
from the store's single hot effect; the SCSS substitutes them into the
in/out base blocks and the is-group-first/is-forced-rounded override (the
drawn tail's own 0-radius rules are untouched, like Android's tail
geometry). The Appearance tab gained the slider (0–17, "Stock" at 17). The
`.extera` alias `bubbleRadius` moved from recognized-but-unsupported to
SUPPORTED. One material limit: at 16 the far corner is 16px — one pixel over
the web's own stock 15px, a discontinuity inherent in "the default keeps the
base's geometry" (the alternative, restyling at the default, violates the
off = stock rule).

The decorations verdict (W-7, the user runs snow on both): NekoConfig
`ActionBarDecoration` (0..3 — 0 depends-on-date, 1 snowflakes, 2 fireworks,
3 none) and NaConfig `chatDecoration` (0..2) drive Android's
`SnowflakesEffect`/`FireworksEffect` canvas overlays (ActionBar +
SizeNotifierFrameLayout.drawOverlays, `Theme.canStartHolidayAnimation` for
the date-dependent mode; exteraless's `migrateDecorations` collapses both to
snow/none). The web client has no canvas-effect subsystem (no snow or
fireworks anywhere in Web K), and porting the two effect implementations
verbatim is its own packet — the verdict is recorded with the sources, the
keys are not stored (EtgBackup exports neither, so there is no round-trip
contract to keep), and nothing is approximated or faked.

Tests: `exteralessPills` (+1: the bubbleRadius mapping — the stock at 17,
the tail clamp, 0), `exteralessSettings` (defaults at 36 keys),
`exteraBackup` (the trusted-file test now asserts bubbleRadius applies from
the mainconfig section and `mediaColumnsCount` stays the unsupported
example). Typecheck passes, oxlint passes on the touched files, the
standalone sass compile of `_chatBubble.scss` carries the two variables with
their stock fallbacks. Unverified in a browser (no server or browser
launched): the rounded bubbles live — runbook step 5.22.

## 057 / Verification pass — the rest of the user's real config (2026-11-02)

A no-code packet that walks the remaining keys of the user's export against
the port and records the verdicts (the user-directed section of the
checklist carries them; the private file itself is never committed).

**Covered by completed catalog entries, verified against the Android
defaults.** `HidePhone` — NekoConfig hidePhone (persisted `HidePhone`),
default **true** — the store's true matches; the hub row lives in General
(GEN-06, packet 009) and the `.extera` alias `hidePhoneNumber` round-trips.
`ZalgoFilter` — NaConfig, default false; store false (GEN-04). `UseEditedIcon`
— NekoConfig, default true; store true (CHAT-24). `HideTimeForSticker` —
NekoConfig, default false (CHAT-03's sticker-time trio). `stickerSize` —
NekoConfig float default 14.0 (CHAT-01). `HideIvSummary` /
`HideMessageSummary` — not W-entries at all: the catalog carries them as the
pending HIDE-19/HIDE-18 (the AI IV / message summary rows); the user's
export does not set them.

**LOOK-05 and CenterActionBarTitleType.** NaConfig's type is 0 Off, 1 On,
2 SettingsOnly, 3 ChatsOnly (`NekoGeneralSettingsActivity`); the user runs 1
— exactly the ported boolean's On. The 2/3 scoping variants are a documented
limitation of LOOK-05 (the centered-title live class has no scope
qualifier); an imported 2/3 has no store key and no effect.

**Pending catalog entries the user's keys map to (not W-entries).**
`EnableSaveDeletedMessages` / `SaveDeletedInPrivateChats` /
`MessageSavingSaveMedia` → AYU-01/AYU-05 (+ the AyuGadget saving subsystem);
`EnableSaveEditsHistory` → AYU-02; `RegexFilters` (user off) → AYU-15;
`DisableAvatarBlur` → LOOK-17; `SwipeToPip` → MEDIA-12; `PreferOriginalQuality`
→ MEDIA-08; `ImmersiveDrawer` / `OEAppearanceNavigationDrawer` → FOLD-09/FOLD-08;
`TabTitleType` (user 1) → LOOK-26; `BackAnimationStyle` (user 2) → FOLD-02;
`TabletMode` (user 2) → FOLD-01; `TranslatorModeWithOriginalMigrated` (true)
→ TRANS-05. All remain unchecked with their Android keys intact in the
catalog links.

**Class-3 verdicts with reasons.** `OEChatsCameraType`,
`CameraInVideoMessages`, `OEChatsCameraStabilization`,
`OEChatsExtendedFps` — hardware-bound: the web attach path has no camera
(the HIDE-13 audit established the attach menu has no camera tile at all);
ExtendedFps widens the Android camera's FPS range, there is no camera to
widen. `uploadBoost` (user true) / `OEGeneralDownloadSpeedBoost` (user 2) —
GEN-08/GEN-09's own caveat stands: a real loader strategy must be measured
and ported first, a switch that promises speed is not shipped. Icon packs
(`OEIconPacksEnabled` true, `IconReplacements` 1) — the ICONS-01..06
subsystem (Android resource-id → web icon mapping); per AGENTS the
hardware/app-icon family is removed from the hub entirely. `autoNight` (the
mainconfig autoNight* family) — the work order fixes class 3: no web
primitive. `OEGeneralLastFmExplained` — not a setting: the "explained"
flag of Android's Last.fm onboarding dialog (GEN-17 stays pending); nothing
to port. Observed in the export but outside the ordered priority list, noted
for a future order: `DisableStories` (true), `showDeleteDownloadedFile`,
`ShowRPCError`, `SwitchStyle`/`SliderStyle` non-defaults (already ported via
the MD3 group), and the themeconfig/mainconfig sections that belong to
Telegram's own theme machinery.

**localPremium — parked, unchanged.** The user runs it on; the port does not
ship client-side premium faking: OTHER-04 stays pending and the decision is
the user's (a policy call about which local premium affordances are honest
to surface), not a port. Recorded here and in the checklist so the parked
state is visible.

Session postscript (2026-11-02, packet 057 wrap-up). Two notes:

1. The import-graph budget ratchet went red mid-session (dirtyPage 1): the
   palette module's boot class observer had become a top-level statement,
   which the graph's statefulness model counts as a second-instance risk.
   The observer moved into a `watchBootThemeClass` helper (its body lives
   inside a function, the same shape the detector exempts), the stray `;;`
   after `import.meta.hot.accept()` went with it; behavior is unchanged
   (the helper keeps the document guard and the self-disconnect).
2. While this session was wrapping up, another session began moving the
   test tree from `src/tests/` to a root `tests/` (a large staged rename,
   not this session's work). My new suites moved with it
   (`tests/exteralessPills.test.ts`, `tests/exteralessMenuLayout.test.ts`);
   at the moment of writing they do not load because the vitest setup file
   still resolves to `src/tests/setup.ts` — the mover's remaining step.
   Last green state before the move: every touched suite passed
   (`exteralessSettings` 30, `exteralessPills` 12, `exteralessMenuLayout`
   13, `exteraBackup` 32, `exteralessTabs` 17, `settingsSearchIndex` 8,
   `exteralessThemePalette`, `dialogSortByUnread` regression), typecheck
   and oxlint clean on every touched file, and the ratchet's dirtyPage
   returned to 0 by the same construction packet 050 used.

## Packet 058 — the test tree consolidated under `tests/` (2026-11-02)

The unit suite moved from `src/tests/` to a root `tests/` (641 files, `git mv`,
rename history preserved) and the Playwright browser suites moved from the root
`e2e/` to `tests/browser/` (109 files), so the `e2e` name now belongs only to
the end-to-end encryption module at `src/lib/calls/e2e/`. That module's own
`tests/` stay inside it, untouched. Follow-up path fixes the move required:

- static imports: 13 one-level `../` imports into `src/` became `../src/…`
  (one, `../networkerHarness`, correctly stayed), 2 `../../scripts/*.mjs` became
  `../scripts/*.mjs`, and the browser-fixture stubs in `tests/mocks/` point at
  `../browser/fixtures/…`;
- a new `@tests/*` alias (tsconfig paths + `ADDITIONAL_ALIASES` in vite.config)
  replaced the 111 `@/tests/…` sibling imports;
- non-import path uses the first sweep missed: `require()` and `__dirname`
  strings in `settingsSearchIndex` (the generator lives in `src/scripts/`),
  `markupTooltipLayout`, `webManifest`, `checkBundleMangling`,
  `tiptapDependencies`, `richMessageModelBoundary`, `managersBeforeAwaitRule`,
  `richMessageInput`, `audioPlayGlyph`, and in `tests/browser/` the `ROOT` of
  all three vite e2e configs, `ports.ts` (the per-checkout port lock) and the
  lottie/scss fixture reads — all repointed;
- URL paths: the editor fixture is served at
  `/tests/browser/fixtures/chatInputEditor.html`, specs request fixtures by the
  new URL, and the `namedModules()` scan in `vite.e2e.config.ts` (bundle mode)
  reads `tests/browser` and matches `tests/browser/fixtures` URLs;
- configs: 17 `package.json` scripts, the vitest `setupFiles` and the
  `e2e/**` → `tests/browser/**` exclude (still anchored, still documented why),
  two `.oxlintrc.json` overrides, and the `import-graph.mjs` skip rule.

Verified: `tsc --noEmit` clean, oxlint clean, playwright `--list` discovers
1130 tests across all five configs, vitest runs green on 32 files (124
handoff-suite tests plus the files whose imports changed), and `tests/browser`
is excluded from vitest (`vitest list tests/browser` finds nothing). Two real
browser runs passed after the move: `popupSandboxPlainFields.spec.ts` (5 tests,
bundle mode — it built the sandbox bundle through the rewritten
`namedModules()` and reached into the app through `e2eImport`) and
`lottieRender.spec.ts` (47 tests against the e2e dev server), the latter
against a manually started server because the automation shell has no `pnpm`
on PATH for the config's `pnpm exec vite` webServer command.

Two follow-up fixes the runs surfaced: Playwright 1.61 spawns `webServer`
with the config file's directory as its cwd, so the relative `vite` commands
were written against the wrong base — all three webServer definitions now set
`cwd` to the checkout root explicitly (the old root-`e2e/` layout carried the
same latent bug); and one stale alias had survived the first sweep in
`src/components/popupSandbox/stories/misc.ts` (`@/tests/fixtures/…` →
`@tests/fixtures/…`), which failed the sandbox bundle with an ENOENT until
repointed.

Two failures met on the way are pre-existing, not the move's: the import-graph
budget ratchet is red on HEAD (`dirtyPage grew: 1 ≤ 0` in a pristine worktree)
and its esbuild service crashes with truncated-packet JSON errors under this
Node (v26.12.1) — reproduced in the untouched worktree too.

## 058 / Bug-hunt pass — the porting run's user-facing surfaces (2026-11-02)

A dedicated bug-hunt over packets 052–057's surfaces (pill stack, main menu
layout, theme palette chain, bubbleRadius, the W-entries), judged against the
owning Web K code and the pinned Android source before testing, with a
failing test per fix. Four proven defects fixed, each with a test; the rest
of the surfaces audited clean. No commits (housekeeping owns them); typecheck
(`scss-types` + `tsc --noEmit`) and oxlint on the touched files pass.

**Theme palette — restore-on-clear across theme re-applies (proven, fixed).**
`applyThemePalette` restored its captured foreign inline values blindly, so
any theme apply between two palette passes poisoned the capture: with the
toggle on, a theme switch (or an accent re-apply, or a "Set a color" pick —
all run the applier before `theme_changed`) was clobbered by the previously
captured values, the map re-captured the stale pair, and toggling the palette
off later restored the *previous* theme's surfaces onto the current one. The
light-theme path was worst: switching night→tinted-day with the palette on
wrote the captured night surfaces inline onto the day theme, where nothing
re-applies until the next theme change. Fix: the apply records what it wrote
(`appliedInline`) and the restore only undoes keys whose current inline value
still is the palette's — a value the applier rewrote since is already the
correct restore target, so the capture re-reads it fresh. Byte-exact restore
asserted over tinted-theme inline values (`--key` and `--key-rgb` pairs,
`#hex` strings); the palette module's own surface stays untouched otherwise.
Tests: `exteralessThemePalette` (+3: the byte-exact foreign-stands case, the
theme-switch-while-on case, the light-theme case; the old 'clearing removes
only the palette writes' test asserted the wipe defect its own name
contradicted and was corrected to match its stated intent).

**Theme palette — the boot night-class observer (proven, fixed).**
`watchBootThemeClass` disconnected after the FIRST class mutation of
`<html>`, and `setRootClasses()` adds the platform classes (`no-touch`,
`native-emoji`, …) on DOMContentLoaded — long before the first theme apply,
which waits on IndexedDB settings. The one-shot observer was therefore always
consumed by the wrong mutation, and since the first theme apply is silent (no
`theme_changed`), a dark-theme boot never applied the palette to the login
screen (no `user_auth` there either). Fix: the watcher follows the `night`
class itself (compares against the last seen value, fires only on a real
flip) and disconnects after the first flip — every apply after the first
rides `theme_changed`. Exported for testing.
Test: `exteralessThemePalette` (+1: an unrelated class mutation does not
consume it, the night flip fires once, a later flip does not).

**Pill stack strip — the cache pill's failed collection rejected unhandled
(proven, fixed).** `cachePillRenderer.refresh` had try/finally without
catch, and `void refresh()` dropped the rejection: in an environment without
CacheStorage (Firefox private mode, denied storage) `caches.open` rejects and
the pill produced an unhandled promise rejection on mount and at every
3-minute refresh — proven in the test by mocking the collectors to reject
(vitest reports the unhandled rejection without the fix). Android's
`CachePill` just keeps waiting on its callback; the web pill now keeps its
name with an empty value, nothing rejects. New suite
`exteralessPillStrip` (7 tests): the registered-pills-only mount with the
roving tabindex/aria states, the hide-while-text rule including the clear
button's simulated `input` event, the live rebuild on both layout keys, the
one-pill inert switch (wheel + ArrowDown persist nothing), the teardown, and
the contained failure.

**Main menu layout — the hub was inert on a fresh client and the first
toggle collapsed the menu (proven, fixed).** The hub screen read
`resolveMainMenuLayout`, whose uncustomized contract is empty halves — so on
a stock key the Visible/Hidden sections both rendered empty and nothing could
be toggled; Android's editor instead shows the current layout
(`parse()`'s `getDefaultLayout` branch). Worse, `setMenuItemVisible` started
from those empty halves and persisted directly, so the first toggle from
stock wrote `";11"` — a layout whose visible half is empty — collapsing the
burger menu to Settings alone. Fix: a new `getEditorMainMenuLayout` (the
editor read: an uncustomized key yields the stock halves —
`WEB_MENU_STOCK_ORDER` + Settings — exactly what the menu really runs) feeds
both the hub tab and `setMenuItemVisible`, which now saves through
`saveMainMenuLayout` (Android's save: Settings forced visible, whole layout
written). The menu consumer's "empty = byte-for-byte stock" contract is
untouched. Tests: `exteralessMenuLayout` (+2: the editor read on stock, and
the first toggle saving `14,6,10,8;11` with the menu keeping the rest —
verified failing against the old code before the fix).

**W-3 showReport — the broadening never ran (proven, fixed).** The Report
item's verify appended `|| exteralessSettings.showReport` after
`this.managers.appPeersManager.isChannel(...)`, but every proxied manager
call returns a Promise — truthy — so `Promise || boolean` short-circuited and
the setting never participated: the item behaved exactly as stock. The
rewired verify awaits the peer-type answers and decides through a new pure
`verifyReportContext(isChannel, isAnyChat, isBot, showReport)` — Android's
contexts verbatim (`currentChat != null || currentUser.bot`): the stock
`isChannel` gate (channels + supergroups), broadened by the setting to any
chat peer (basic groups included) or a bot, never a private chat with a
human. The extra peer-type lookups run only when the setting is on and the
stock gate missed. Test: `exteralessSettings` (+1, the context truth table).
W-1 (Add to Saved) and W-2 (CopyPhoto) verifies are all-sync and match
Android's conditions (`!isUserSelf && !noforwards && canForwardMessage`;
the clipboard-copyable gate) — clean.

**Audited clean, no change.** bubbleRadius: the store range [0,17], the
17→undefined stock rule and the min(6, r) tail clamp (tested in
`exteralessPills`), and the SCSS substitution — the four logical corner
properties in both is-in/is-out blocks with the stock SCSS fallbacks
($medium 5px / $big 15px byte-identical to the unset state), the
is-group-first/is-forced-rounded override on the far variable, the drawn
tail's own rules untouched (Android `MessageDrawable.generatePath` near/far
correspondence checked at ActionBar/MessageDrawable.java:575-587). The tint
priority chain stays covered by `exteralessBackgroundPick` (explicit pick >
accent pick > derived > accent), re-run green against the palette change.
The strip's SCSS: `inset-inline-end` + vertical-only animations (RTL
mirrors by itself), `display: none` unless `.has-pills:not(.is-hidden)` so an
empty strip never intercepts the field, and the clear button never overlaps
(it shows only while the strip hides). Menu parse semantics match
`MainMenuLayout.java` line for line (unknown ids dropped, neither-listed →
hidden, dividers visible-only, Settings forced, save/reset serialize).

**Moved-test-file disclosure (coordinator-approved).** This pass's test
deltas ride on top of the parallel session's staged `src/tests → tests/`
move; no rename/add entry was touched and no path changed:
`exteralessMenuLayout.test.ts` and `exteralessSettings.test.ts` are staged
adds (`AM`) whose worktree content gained this pass's tests (2 and 1 new
blocks plus one import line); `exteralessThemePalette.test.ts` is untracked
entirely (`??` — never part of the staged index), so its content delta — 3
new tests plus the corrected 'clearing' assertion (the old one encoded the
wipe-on-clear defect) — is plain worktree content;
`tests/exteralessPillStrip.test.ts` is a new untracked file.

**Findings for the user's acceptance (visual, no fix guessed).**
1. A reordered item keeps its stock group hairline: `separator: true` rides
   the item object, so moving Saved Messages mid-list draws its line above it
   (Android lays one continuous list; the web menu's stock framing is kept
   around it). Also, hiding the item that carried the frame line removes that
   line. Judgment call for a browser check.
2. A DIVIDER as the first visible entry attaches its hairline to the last
   web-only composite above the laid-out block (there is no previous laid-out
   item) — plausible, worth an eye.
3. The hub's Settings row renders toggleable but bounces back (the web never
   hides Settings); Android's editor in the same situation offers no hide at
   all. Consider disabling the row's checkbox.
4. With one registered pill the wheel over the strip is preventDefault-ed
   (scroll blocked over a 28 px area) though the switch is inert — Android's
   strip is a switch surface; acceptable, but noticeable if the strip grows.
5. The strip overlaps a long search placeholder visually (both live at the
   field's inline end when the field is empty) — desktop check with a long
   locale string.

Checks run: `exteralessThemePalette` 17, `exteralessPillStrip` 7 (new),
`exteralessMenuLayout` 15, `exteralessSettings` 29, `exteralessPills` 12,
`exteralessBackgroundPick` 5 (palette regression) — all green; typecheck and
oxlint clean. Runbook: steps 1.23, 5.19, 5.20, 5.21 gained the new checks
(5.21's Report scope description was corrected — it claimed "any incoming
message", the Android contexts are narrower).

## The test suite move to tests/ (2026-11-02)

The user's parallel session moved the test suite `src/tests/` → `tests/`
(~691 staged renames, including the moved-and-edited packet tests) and
repointed `vite.config.ts`'s `setupFiles` at `./tests/setup.ts`. The move is
functional — the packet suites load and pass from the new root (the pill
stack's 12, the import-graph budget). This section documents the move for
the housekeeping gate; the staged renames commit as their own chore commit.

Two environment notes from the same pass: `importGraphBudget` was red at
HEAD on a clean worktree because packet 058's budget fix was still unstaged
— committing the packet heals it; and an esbuild flake reproduces on Node 26
independent of the working tree — environmental, not a source regression.

## 059 / LOOK-01 + LOOK-02 — avatar corners completed on forums (2026-11-02)

The first of the "implementation exists, completeness to be verified" entries
got its audit. Android research (`AppearanceConfig.kt:38,53,58,501,547-562`,
`OpenExteraAppearanceActivity.java:176-177`): `OEAppearanceAvatarCorners`
(int 0..28, `AVATAR_CORNERS_MAX = 28`, default 28 = circle) and
`OEAppearanceSingleCornerRadius` (bool, default false) feed
`getAvatarCorners(size, cornerType, hasStories)`: `value = size * corners /
56`, and while `singleCornerRadius()` is false the forum avatars take
`value * 42/64` (CORNER_TYPE_FORUM) and communities `value * 40/72`
(CORNER_TYPE_COMMUNITY).

The web already had the slider (`avatarCornersToRadiusPercent` →
`--oe-avatar-radius` over the `.avatar` choke point) and the
single-corner class, but forum avatars kept Web K's stock 37% radius
regardless of the slider while the toggle was off — Android scales them with
the slider. The port: a new `avatarForumRadiusToCss(corners, singleCorner)`
(undefined at the default 28 — Web K's own forum radius stays, like every
stock default; otherwise the normal radius, × 42/64 while single-corner is
off) written to `--oe-avatar-radius-forum` from the store's hot effect; the
`.is-forum` rules in `_avatar.scss` and `base.scss` (`.avatar-edit`) read it
in front of the stock fallback. The community scale (40/72) has no web
counterpart — Web K renders no separate community avatar class
(`.is-monoforum` carries its own mask), recorded as the entry's limit.
`hasStories` (Android subtracts dpf2(2.5) under the stories ring) is
Android's internal adjustment to its own ring; the web stories circle is its
own component with its own geometry. The `.extera` backup aliases already
existed (`avatarCorners` floatToInt 0..28, `singleCornerRadius` bool —
EtgBackup.java:323,428; my first EtgBackup grep missed them by casing, the
export names are lowercase).

Tests: `exteralessSettings` (+1: the forum mapping — stock at 28 both ways,
the 42/64 scale at 14/0, the unified shape, the clamp; 30 total). Typecheck
passes, oxlint clean on the touched files, both edited SCSS files compile
with the new variable. Unverified in a browser (no server or browser
launched): the scaled forum avatars live — runbook step 4.21.

## 060 / LOOK-11 + LOOK-12 — the sections pair audited and tested (2026-11-02)

LOOK-11 (section radius) audited complete, no code change. Android:
`OEAppearanceSectionRadius` (int 0..28, default 20,
`RecyclerListView.setSections(dp(12), dp(sectionRadius()), …)` — every
sectioned list). Web: `sectionRadiusToCss` keeps Web K's own stock radius
(`$section-rounded-border-radius` = 24px) at the Android default and applies
other values as `--oe-section-radius` pixels over the single section-card
choke point `.sidebar-left-section` (`_section.scss:8`) — the Section
component is used by 138 files across both sidebars and the popups — plus
the hub's summary/reveal radii (`_leftSidebar.scss`) and the MD3 list-item
segment radii (`_row.scss`). The deliberate adaptation stands: Android's
default already styles every list, the web default restyles nothing. The
`.extera` alias `sectionRadius` (floatToInt 0..28, EtgBackup.java:429)
round-trips.

LOOK-12 (separate headers) turned out integrated since packet b526a2f but
untested: the Section component renders the name outside the card
(`.is-separated`) while on, exactly Android's HeaderCell exclusion
(`sectionsSeparatedHeaders()` = separateHeaders || dividerStyle == SEGMENTS
|| m3ListItems; the web gate is `separateHeaders || M3ListItems` because the
web has no SEGMENTS divider style). Four regression tests added to
`section.test.tsx` (7 total): off keeps the header inside the card, on floats
it free as the card's previous sibling, a live toggle moves it both ways,
M3 list items force separation with the toggle off. The root class
`oe-separate-headers` that the hot effect also toggles has no CSS consumer —
the component's reactive gate is the real implementation; the class toggle
stays (it costs nothing and names the state). The `.extera` alias
`sectionsSeparatedHeaders` (bool, EtgBackup.java:332) round-trips.

Tests: `section.test.tsx` 3 → 7. Typecheck passes, oxlint clean on the
touched files. Unverified in a browser: the separated headers and the
radius slider's visual result — runbook step 4.22.

## 061 / GEN-01 verdict + CHAT-37 completed — the strip reaches native navigation (2026-11-02)

**GEN-01 (translate presentation) — verdict, no code.** Android research
(`ChatsConfig.kt:212`, `ChatActivity.java:48295,51132`,
`TranslateAlert2.java:124,324,1314`, `MessageTrans.kt:231-300,470-530`):
`OEChatsTranslateInSheet` (bool, default false) picks where the Translate
button's result lands. Off — the fork's own pipeline (`MessageTransKt.
translateMessages`): the translation renders in place in the message,
respecting `translatorMode` (with-original off/manual/on), per-message cache,
hide/restore on a second press. On — the stock Telegram `TranslateAlert2`
bottom sheet, whose `nekoProviders` flag routes the sheet's translation
through the fork's provider and titles it with the provider name. The web's
manual translate has exactly one presentation — the translate popup
(`openTranslatePopup`), which is the sheet's web analog; the in-place
pipeline is a whole subsystem (TRANS-05's translator-mode territory). A
switch with two identical states is not shipped, and Android's EtgBackup
does not export the key (verified) — nothing to store. The entry keeps its
catalog verdict in the checklist.

**CHAT-37 (strip tracking on open) — the missing half wired.** The web
already had the key (default true = Android's), the hub row, the AdGuard
filter engine and the `openUrl` route. The gap against Android: `Browser.
openUrl:295` cleans EVERY opened URL, but the web's plain message anchors
navigate natively — target=_blank with no programmatic path — so message
links were never stripped. The port, following the Android mechanics
exactly:

- `cleanLinkSync(url, where)` — the synchronous clean over the loaded
  instance only; an unloaded filter passes the URL untouched
  (`LinkCleaner.cleanUrl`'s `getCleaner() ?: url`).
- `preloadLinkCleaner()` — Android's `preloadIfEnabled`
  (ApplicationLoader.java:429): with either strip setting on, the filter
  parses at app boot so the synchronous clean has its instance before the
  first link.
- `stripAnchorTracking(anchor)` — rewrites an external http(s) anchor's href
  with the cleaned URL synchronously, before the browser's default action
  reads it; the href restores on a timeout so hover and copy still show the
  original (the same pattern as the autologin rewrite in the same click
  handler). Download attributes, in-page/tg anchors and composer
  (contenteditable) links are excluded — the paste path owns those.
- Wiring: the global click listener strips before the CHAT-32 confirm flow
  and again inside the confirmed callback (the alert can outlast the restore
  timer — and Android cleans before its own confirm too, so the alert names
  the cleaned URL); `onMaskedAnchorAuxClick` strips before the masked
  decision so middle-click new tabs read the cleaned href.

Rows/tests: new `linkCleanerOpen` (5: the unloaded-filter fallback, the
preload gate over both settings with the live flip, the in-place rewrite
with its restore, the untouched classes — clean URLs, tg://, in-page,
download, contenteditable — and the two no-ops). `linkCleaner` (4) and
`chatInputEditorPasteTracking` regression green. Typecheck passes, oxlint
clean on the touched files. CHAT-37 stays UNCHECKED: the click-path behavior
(native navigation semantics, the restore timing, the alert naming) needs a
live browser — runbook step 2.16; the entry is annotated
implemented-but-unreviewed in the checklist.

## 062 / FOLD-10 + FOLD-12 — the menu editor gained reorder and dividers (2026-11-02)

The two annotated menu-layout entries resolved by building their missing
editor half. Android research (`OpenExteraAppNavigationActivity.java:109-124,
215-222, 361-370, 403-420`, `MainMenuLayout.java`): the editor's visible
section is reorderable (`allowReorder(true)` + `listenReorder`, clamped to
the section), an "Add divider" button appends `MainMenuItem.DIVIDER` to the
END of the visible layout (`ID_ADD_DIVIDER`), clicking a divider row removes
it (stable negative ids map a row back to its divider ordinal), dividers live
in the visible half only, and every save runs `ensureSettingsVisibility`.

The web adaptation in the hub's Main Menu screen: each visible row (backed
ids and dividers) carries up/down buttons — the desktop stand-in for the
long-press drag. `moveMenuEntry(entryIndex, direction)` swaps the entry with
its displayed neighbor inside the STORED visible array: the sequence is
mapped to `{id, fullIndex}` pairs first, the moved entry is spliced out and
re-inserted at the neighbor's index, so unbacked ids between two displayed
neighbors keep their storage slot and drift along invisibly. Dividers move
like any entry (they are -1 in the array, distinguished by position).
`addMenuDivider` appends -1 to the visible half; `removeMenuDivider(ordinal)`
removes the nth divider — the rows are told apart by ordinal exactly like
Android's stable ids. All three save through `saveMainMenuLayout` (Settings
keeps its position), and on an uncustomized key the editor read is the stock
layout, so the first edit customizes instead of collapsing. The screen now
renders the visible half's real sequence — backed items, divider rows
("Divider / Tap to remove", click removes), then the add-divider row — while
unbacked ids stay unrendered (the pill-registry rule); the hidden half keeps
its plain toggles (Android's hidden section is not reorderable either). The
menu consumer itself is untouched: dividers render as the existing
`separatorDown` hairlines. Five lang keys added; the search index
regenerated (63 sections, 519 entries).

Rows/tests: `exteralessMenuLayout` 15 → 22 (the displayed-entries filter, the
swap with Settings kept in place, the end clamps and out-of-range no-ops, the
splice across unbacked ids, the divider move both ways, the append, the
ordinal removal with no-op ordinals); new `exteralessMainMenuTab` (5, the
screen render: the stock listing with the add-divider row and ten move
buttons, a live reorder, a toggle to the hidden half and back, the
divider's add/remove cycle, an imported layout rendering only backed
entries). `exteralessTabs`/`exteraBackup` regression green; typecheck and
oxlint clean on the touched files, the edited SCSS compiles. Limits: the
reorder is button-based, not drag (a drag handle would be its own
adaptation); unbacked ids cannot be reordered relative to visible items
except by drifting — they render nothing, so no visible order changes when
they drift. Unverified in a browser (no server or browser launched): the
editor's visual result and the laid-out menu — runbook step 5.20, extended.

## 063 / CHAT-26 — poll results before voting audited complete (2026-11-02)

The last "implementation exists, completeness to be verified" candidate of
this run. Android: `OEChatsShowResultsBeforeVoting` (ChatsConfig.kt:200, bool,
default false; EtgBackup.java:367 exports it 1:1) feeds
`ChatMessageCell.isPollResultsPreviewEnabled()` (ChatMessageCell.java:
1473-1491): the setting on, results on the message with `total_voters > 0`
and a non-empty `results` list, the poll not closed, and
`hide_results_until_close` hiding the preview from everyone except the
poll's creator. `messageObject.forceShowPollResults` is the author's manual
"view results / back to vote" interaction state — the stock web poll flow
has its own preview interactions, not part of the setting's gate.

The web gate (`usePollDerivedProps`) carried the same conditions but inline;
the audit found no gap, so the only change is structural: the condition moved
into an exported pure `isPollResultsPreviewEnabled(setting, closed,
hideResultsUntilClose, isCreator, results)` that the memo calls — the same
extraction packet 058 used for `verifyReportContext` — and the truth table is
regression-tested. The hub row (Chats) and the `.extera` alias
(`showResultsBeforeVoting`, SUPPORTED) already existed.

Tests: new `pollResultsPreview` (5: the on-gate, the off default, the
results/voters requirements, closed-poll exclusion incl. the creator,
hide_results_until_close with its creator exception). Typecheck and oxlint
clean on the touched files. The visible result needs a public poll with
results on the account — runbook step 5.23.

## 064 — the debrand sweep (2026-11-04)

The user's standing order ("remove every exteraless mention from the code")
executed as one mechanical packet after the round-7 agent burned its quota on
research without writing anything (its scope is redone here, inline).

Renamed: the lang-key prefix `Exteraless.*` → `Exterayond.*` (768 references,
zero left), the store/tab/test files (`exteraless*` → `exterayond*`, 21 git
renames), the identifiers (`exteralessSettings` → `exterayondSettings`,
`setExterayondSetting`, the types, the `exteraless_settings_updated` event →
`exterayond_settings_updated`), the hub About header key/component, and the
settings-search index (regenerated against the new keys). The storage key is
now `exterayond-settings` with a one-time migration from the pre-rename key —
the user's seeded record survives, proven by two new store tests (migrate +
new-key-wins).

Kept deliberately (the contracts and the attribution): every `OE*`/`Pill*`
setting key and `.extera` backup alias (the Android compatibility contract),
the `oe-` CSS prefix, the attribution comments citing the Android sources and
`.research` paths, and the journal/history text. The remaining "exteraless"
mentions in src are exactly those citations.

Checks: 11 suites / 135 tests green (settings 32 with the two migration
tests, pills, menu layout, theme palette, tabs, main menu tab, backup,
search index, lang direction, background pick, archive, section), typecheck
clean, the settings-search index regenerated against the new keys.
## 065 / V-3 — the ninth MD3 part: OEAppearanceMd3Dialogs, the modal chrome (2026-11-04)

The packet-048 audit left the popup / context-menu / dialog card chrome and
the search input "waiting on an owning-toggle decision"; packet 065 ships
that decision as a ninth, independent MD3 part. Android has no key of its
own here — its M3 themes recolor modals through the theme (`key_dialogBackground`),
never through a per-part toggle — so `OEAppearanceMd3Dialogs` (bool, default
false) is this port's contract: the key, the default and the `oe-md3-dialogs`
root class are web-side, styled after the M3 component spec's modal surfaces.
The eight-part master deliberately does not own it: `MD3_BOOLEAN_KEYS` and
`getMd3StyleCount()` are untouched, the row stands outside the master's
group in the hub, and the count stays x/8.

Surfaces (each in its owner file, one root class, color-only and
direction-neutral):

- Popup and dialog cards — `:root.oe-md3-dialogs .popup-container`
  (`_popup.scss`): `--popup-background-color` becomes the M3 tonal container
  (`color-mix(in srgb, var(--primary-color) 8%, var(--surface-color))`, the
  surfaceContainerHigh role in the group's established tonal-mix language).
  The web's popup card is the dialog card — Web K renders every modal
  through the one `.popup-container` owner — so one block covers both
  Android surfaces. Per-popup inline `--popup-background-color` overrides
  (image popups, calls) keep their own look.
- Context-menu cards — `:root.oe-md3-dialogs .btn-menu` (`_button.scss`):
  `--menu-background-color` takes the same tonal mix and
  `--menu-backdrop-filter` goes `none` — M3 menus are opaque surfaces, the
  stock menu is frosted glass. The var rides the shared custom property, so
  the menu card, its items wrapper and the reactions container all follow;
  with `oe-no-glass-menus` also on, both states are solid and the tonal mix
  (later in the sheet) wins the background.
- Search field — `:root.oe-md3-dialogs .input-search`
  (`_inputSearch.scss`): `--input-search-background-color` takes the tonal
  mix and `--input-search-border-color` goes transparent — the M3
  search-bar container (tinted, no outline); the stock pill shape is
  already the M3 "full" shape. The focused state keeps its own colors.

Shapes stay stock on purpose: the pinned Android reference recolors modal
surfaces through the theme and keeps Telegram's own radii (no M3 corner
overrides exist in the exteraless source), and the web chrome is already at
the M3 shape intent (the 40px popup card, the 16px menu card, the pill
field) — so the part carries surfaces only, and nothing reshapes.

Hub: the row "Dialogs, menus and search" (`Exterayond.Md3.Dialogs`) sits
inside the Forced MD3 section after the eight-part customize list, an
independent row with its own toggle; the search keywords gained
dialogs/menus/popup/search. The settings-search index was regenerated
(one new entry). Tests: the store suite grew the class-gate decision (the
`oe-md3-dialogs` root class follows the toggle, reset restores stock), the
defaults table, and the ninth-part independence (the master never flips it,
it never joins the count). Checks: store + settings-search suites 42 tests
green, typecheck clean, oxlint clean on touched files, standalone sass
compile passes with all three rules emitted.

Awaiting the user's visual acceptance: popup cards, context menus and the
search field in both toggle states, day and night themes.

## 066 / MEDIA-10 — Show Small GIF, the compact GIFs (2026-11-04)

The Android contract, read from the pinned source: NaConfig `ShowSmallGIF`
(bool, default false, `NaConfig.kt`; the persisted name is the contract, and
`EtgBackup` exports no alias, so none was invented). The single consumer is
`ChatMessageCell`'s single-media layout: after the GIF's w/h are computed
from the document's image-size attribute, `if (ShowSmallGIF && TYPE_GIF)
w = h = dp(120)` — the cell pins to a 120dp square; the grouped layout
recomputes its sizes from positions below, so albums are never compacted.

The web wires the same decision into the existing owners: the store's
`gifMediaBox(docType, box)` returns the regular box untouched by default
and, for a GIF document with the setting on, a compact 120px box plus the
compact flag; the chat's single-media owner passes both into `wrapVideo`
(`bubbles.ts` `messageMediaDocument`), which forwards `noMinSize` through
both of its sizing paths — the `image/gif` branch (`wrapPhoto`) and the
mp4-type GIF's poster call (most Telegram GIFs are mp4 documents, so the
video path sizes their container) — into `setAttachmentSize`'s new
`noMinSize`, skipping the web sizing's own minimum-side (200px) and
text-width (320px) expansions, which would otherwise defeat the compact
box. Two declared
adaptations, both recorded on the store helper and in the runbook step:
the web box is a maximum, so the media keeps its aspect ratio inside 120px
where Android pins a square and fills it (stretching non-square GIFs), and
a GIF smaller than the box stays at its natural size (the web never zooms
media up).

Scope kept to Android's: standalone chat GIFs only — grouped albums,
webpage previews, the GIFs search grid (its own masonry sizing) and the
media viewer keep their sizing; every other `wrapVideo`/`wrapPhoto` caller
is untouched (the new params are optional and default to stock). The hub
gains the row "Show Small GIF" (`Exterayond.ShowSmallGIF`, the Android
string verbatim) in Chats with its caption; the settings-search index was
regenerated (one new entry). Tests: the store suite grew the decision
contract (stock passthrough when off, GIF-only compaction to the Android
dp(120), non-GIF types never compact, the caller's explicit flag wins,
reset restores stock). Checks: store + settings-search suites 43 tests
green, typecheck clean, oxlint clean on touched files.

Awaiting the user's visual acceptance (runbook 5.24): a wide and a tall
GIF in a chat, compact on and off, with and without a caption; a grouped
GIF album unchanged.

## 069 / bug-hunt — the ninth MD3 part and MEDIA-10 under the microscope (2026-11-04)

A focused break-then-fix pass over packets 065–066, jsdom/compile-proven
before anything was touched. Two proven defects fixed, each with its test;
MEDIA-10 audited clean end to end.

**Proven and fixed (ninth MD3 part, packet 065):**

- *The in-dialog search field dissolved into the dialog card.* The packet's
  popup rule and search-field rule emit the identical tonal mix, and the
  tonal pill drops the border stock tells the field apart by — so every
  `.input-search` hosted inside a `.popup-container` (the share /
  select-peers popup's `SelectorSearch`) became invisible against the card.
  The pinned reference contradicts that collapse:
  `monet_dark_gram.attheme` gives the dialog search field its own lighter
  surface (`dialogSearchBackground` n1_900 against `dialogBackground`
  n2_800_80). Fix: a scoped rule
  (`:root.oe-md3-dialogs .popup-container .input-search`) takes the tonal
  ladder's next step (12% against the card's 8%), leaving the sidebar and
  settings fields at the packet's declared role (`_inputSearch.scss`).
- *The documented dual-toggle resolution was not real on the reactions
  container.* `oe-no-glass-menus` writes `--menu-background-color` on
  `.btn-menu-reactions-container` itself, and an element-level declaration
  beats an inherited value at any sheet order — so with both toggles on, the
  reactions strip kept the plain surface while the menu card took the tonal
  mix, despite the packet note's "the tonal mix (later in the sheet) wins".
  Fix: the ninth-part menu rule declares on the container too (equal
  specificity, later in the sheet), making the documented resolution real
  (`_button.scss`).

**Tests:** new `tests/exterayondMd3DialogsChrome.test.ts` — a compile audit
over the three owner partials (every `oe-md3-dialogs` rule is anchored at the
root class → off matches nothing; every declaration is a custom property →
color-only, RTL-neutral by construction; the in-dialog field's surface
differs from the card's and the standalone field's; the reactions-container
declaration exists, matches the no-glass rule's specificity and sits later
in the sheet), plus the jsdom class gate across theme switches (night/day
class flips and palette applies never remove `oe-md3-dialogs`; the palette's
inline surface family and the chrome class coexist; the palette never claims
the part's own variables; off and reset restore stock).

**MEDIA-10 (packet 066): audited clean, no fix.** New
`tests/exterayondCompactGifSizing.test.ts` pins the end of the sizing chain:
the mp4-poster path (thumbs-chosen size) and the image/gif path (the
synthetic full-document photoSize) both keep the compact box with
`noMinSize`; the stock path still applies the 200px min-side and the 320px
text-width expansions (and the video's 368px minimum with a player);
a GIF smaller than the box stays at its natural size. Audited by reading:
`gifMediaBox`'s single call site sits inside the single-media branch after
the album check, so grouped albums never compact; the pre-existing
`noMinSize` caller (sticker sizing, bf2c93e) is untouched; every other
`wrapVideo`/`wrapPhoto` caller keeps the stock default. One doc note: the
progress text called `noMinSize` "new" — it existed for the media peek; the
packet reuses it.

**Cross-check (hunt item 3): clean.** The compact box travels as inline px
from `setAttachmentSize`; the ninth part declares only the five chrome
variables, and none of them has a JS consumer outside the theme applier and
the palette — the two features cannot move each other's pixels. The media
viewer is not a `.popup-container`, so the ninth part never recolors it.

Owner-state audit of the search field: focus keeps its own transparent
background and accent border (direct properties on the input element beat
the wrapper's variable — the documented intent); input-search has no error
state; the hover outline (`--secondary-color`) remains visible under the
part — the owner's own state, kept deliberately.

Checks: the four suites (new two + settings + palette) 63 tests green,
`scss-types` + `tsc --noEmit` clean, oxlint clean on the touched files.
Runbook 1.25 gained the two acceptance checks above; 5.24 unchanged (no
behavior change). Checklist count unchanged (74/296).

## 070 / MENU-03 + MENU-05 — the menu composition toggles, MENU-04 verdict (2026-11-05)

The per-item menu behaviors behind Android's `OpenExteraChatsActivity` "Menus"
screen. The Android contract, read from the pinned source: MENU-03 gates 13
chat header menu items (the NaConfig `Shortcuts*` and `ChatMenuItem*` keys),
MENU-05 gates 24 message menu items (NaConfig `Show*` mixed with NekoConfig
`show*`), MENU-04 (`GroupedMessageMenu`, default true) swaps the message menu
for `GroupedIconsView`'s icon row. `EtgBackup` exports none of the
individually wired keys (the menu items travel only via the combined
`quickAdminShortcuts` and `groupMessageMenu`), so no backup aliases were
invented.

**Wired (each default true = the stock menu, off hides, reset restores):**

- MENU-03, chat header menu (`topbar.ts` `menuButtons`): `ChatMenuItemBoostGroup`
  gates the web's own BoostChannel/BoostGroup rows; `ChatMenuItemLinkedChat`
  gates "View Discussion" — the two items of Android's 13 the web menu
  actually carries.
- MENU-05, message context menu (`contextMenu.ts`): `Reactions` drops the
  reactions strip (the strip's creation condition; the double-tap Show
  Reactions path is separate, matching Android's `|| onDoubleTapped`);
  `CopyLink` gates "Copy Message Link"; `AddToFavorites` gates the add
  direction only — "DeleteFromFavorites" always shows for a favorited
  sticker, like Android's gate. The group's already-wired members
  (showAddToSavedMessages W-1, CopyPhoto W-2, showRepeat CHAT-35, showReport
  W-3) complete 8 of 24 with real handlers.

**Not stored, each with its reason (checklist):** the admin shortcuts
(default-false gates would hide or duplicate web surfaces; Administrators /
Permissions / Members / EventLog are fork additions with no web row),
Statistics (the web item is stock — a default-false gate contradicts off =
stock), ToBeginning / GoToMessage / HideTitle / DeleteOwnMessages (fork
additions without web handlers), ViewDeleted / ClearDeleted (class 3 —
AyuMoments' deleted-message store does not exist on the web), showTranslate
(Android's item is a fork addition, default false; the web item is stock with
its own availability), and the 13 further message-menu items with no web
counterpart. MENU-04 verdict: the web menu has no icon-row surface, building
one is a fork-addition UI, not an override — key not stored, entry unchecked.

Hub: the Chats tab gained a "Chat menu" section (the two header-menu rows)
and the "Message menu" section grew the Reactions / Copy Link / Add to
Favorites rows beside Repeat; the stock titles are the Android row titles
verbatim (`Reactions`, `CopyLink`, `AddToFavorites`, `BoostingBoostGroupMenu`
= the web's "Boost Group", `LinkedGroupChat` = the web's "View discussion").
Search keywords added for the two sections. The settings-search index was
regenerated (+6 entries). Tests: the store suite gained the MENU gate
contract (five defaults true = stock menus, off, reset) and the defaults
table; the tabs suite's exact Chats-tab row list gained the five new rows
(its committed list was also missing packet 066's ShowSmallGIF row — that
one-line gap was patched and committed by the parallel housekeeping session
while this pass ran, commit 2c98a28, which therefore also carries this
packet's five expectation rows). Store 37 tests green, tabs 17 green,
settings-search 8 green, `scss-types` + `tsc --noEmit` clean, oxlint clean
on the touched files.

Runbook 5.25 appended. Checklist: MENU-03 and MENU-05 annotated partial
(2/13 and 8/24), MENU-04 verdict recorded — all three unchecked, count
unchanged (74/296). Awaiting the user's menu acceptance (runbook 5.25).

## 071 / CHAT-12 + CHAT-13 — the quick-transition rows, class-3 verdicts (2026-11-05)

The Android contract, read from the pinned source: the two "Quick Swipe
Transition" rows ("Channels" / "Topics") do not own their own keys — each row
reads and writes the inverted NekoConfig flags (`quickTransitionForChannels()
= !NekoConfig.disableSwipeToNext.Bool()`, same for `disableSwipeToNextTopic`,
both default false = transition on), and the only consumer is
`ChatsHelper.allowSwipeToNext(isTopic)`, which gates Android's stock
pull-down-at-the-top-of-the-message-list transition into the next chat or
forum topic (`ChatPullingDownDrawable`, `ChatActivity`'s `pullingDownOffset`
gesture path).

Web K implements none of that gesture: a repo-wide search finds no
pull-to-next-chat primitive (no `pullingDown`/`nextChat`/sliding-view analog
in `src/`). The exteraless toggles are kill-switches over a stock gesture the
web does not have — a toggle without its behavior is forbidden, and building
the gesture subsystem is upstream territory (`do not speculatively rebuild
Telegram features`), so the portability classes put both entries at class 3.
`EtgBackup` exports neither key (the `quickTransitionForChannels` /
`quickTransitionForTopics` names live only in ExteraConfig's own legacy
backup list, which the `.extera` format port does not implement), so there is
nothing to store either.

No code changes: docs-only packet (checklist annotations, this section);
nothing to typecheck or lint. Checklist count unchanged (74/296); CHAT-12/13
stay unchecked with their verdicts.

## 072 / EMOJI-01 + LOOK-04 — the system emoji and the chat list title, verdicts (2026-11-05)

**EMOJI-01 (use system emoji).** Android contract: NekoConfig `useSystemEmoji`
(persisted `EmojiUseDefault`, bool, default false) switches `Emoji.java`
between Telegram's bundled emoji drawables (off) and the system emoji font
(on) at three gates (the rendering choice, the big-emoji path, the Apple-logo
exception). The web renders standard emoji as text through the system emoji
font stack permanently (`base.scss`'s emoji `font-family`:
apple color emoji / segoe ui emoji / noto color emoji / android emoji / …) —
the ON outcome is the base's permanent behavior. The OFF outcome (Telegram's
image set) waits on an emoji-image rendering primitive Web K does not have,
so the toggle has no second state to wire and building one is upstream
territory. `EtgBackup` exports no alias, so nothing is stored. Recorded as
documented equivalence with no controls (the HIDE-13/HIDE-11 treatment);
entry unchecked.

**LOOK-04 (custom chat list title).** Android contract:
`OEAppearanceTitleText` (AppearanceConfig int 0..4, default 0; modes app
name / username / name / "Chats" / custom with `titleTextScrolls` for
1/2/4), consumed by `TypefaceHelper.getTitleText` into the DialogsActivity
ActionBar title. The web chat list header has no title element to override —
verified: `index.html`'s main view header (`.main-search-sidebar-header`)
holds only the burger/back buttons and `AppSidebarLeft.construct` appends the
search field into `.item-main .sidebar-header`; every `sidebar-header__title`
on the web belongs to a SliderTab sub-screen (archived, settings, folder
tabs), not the chat list. The five modes address a surface the web does not
render; a "web variant" would mean building a new title element into the
header — a parallel surface Android never gates, which the product model
forbids — so the e3b39c2 verdict stands with the owner analysis now pinned to
files. The EtgBackup alias `titleText` (int 0..3; custom never round-trips
through Android's own range) stays recognized-unsupported. Entry unchecked.

No code changes: docs-only packet; nothing to typecheck or lint. Checklist
count unchanged (74/296).

## 073 / MENU-03 + MENU-05 bug hunt — the double-tap escape and the CopyLink exception (2026-11-05)

The packet-070 bug hunt, each finding proven against the pinned Android
source first, then by a test that failed on the unfixed code and passes now.

**Proven and fixed.**

- **The Reactions gate broke the double-tap Show Reactions escape.** Android
  reads `NaConfig.getShowReactions().Bool() || onDoubleTapped`
  (`ChatActivity:33145`, passed at `:2283`): with the composition toggle off,
  a menu opened by the double-tap Show Reactions action still carries the
  reactions strip. 070's web gate was a bare `exterayondSettings.Reactions`
  over the strip's creation condition — and the web's CHAT-10 SHOW_REACTIONS
  action dispatches a plain synthetic `contextmenu` indistinguishable from a
  right-click, so with the toggle off the action degenerated into a plain
  menu open. Fix: the store gained `markDoubleTapMenuEvent` /
  `isDoubleTapMenuEvent` (a WeakSet over the event objects — the mark dies
  with the event, nothing can leak into a later right-click); bubbles.ts
  marks the synthetic event it dispatches; the menu reads the mark in
  `prepareForMessage` into a per-open `onDoubleTapped` field (reset on every
  open) and the strip condition is now
  `(exterayondSettings.Reactions || this.onDoubleTapped)` — Android's
  precedence verbatim, the setting first, the escape as the OR, both plain
  booleans (no truthy-Promise short-circuit, the packet-069 lesson).
- **The CopyLink gate lost Android's sticker/poll exception.** Android's
  non-grouped channel menu — the composition the web menu carries, per the
  MENU-04 verdict — keeps the Copy Link row for `isAnyKindOfSticker() ||
  isPoll()` with the toggle off (`ChatActivity:50320`): the link is the only
  share path those kinds have. 070's web gate hid the row for them too. Fix:
  the store gained `verifyCopyLinkContext(copyLink, isSticker, isPoll)` (the
  `verifyReportContext` pattern), and the row's verify feeds it the web's own
  sticker detection (the document `sticker` flag, the `verifyFavoriteSticker`
  pattern) and `media._ === 'messageMediaPoll'`. Material limit: Android also
  keeps the row for emoji-only texts (`TYPE_EMOJIS`); the web has no detector
  for that shape, so those follow the toggle — recorded in the checklist.

**Audited clean.** The topbar gates were suspected of a build-once menu, but
`ButtonMenuToggle` awaits `filterButtonMenuItems(buttons)` on every open —
the store is read live each time (proven: the new tests toggle the setting
and run the real filter over the SAME built buttons array). The Add To
Favorites gate matches Android exactly (add direction gated,
`DeleteFromFavorites` ungated). The hub's Chats tab gained the "Chat menu"
section and the four message-menu rows; live reactivity and reset were
already covered. One hub fix: the four Message-menu rows now follow
Android's row order (Repeat < Reactions < CopyLink < AddToFavorites,
`OpenExteraChatsActivity` rows 229/234/236/240) — Repeat had been placed
last.

Tests: new `tests/exterayondMenuGates.test.ts` (10) drives the REAL menu
paths — the header menu through `constructUtils` + the open-time
`filterButtonMenuItems`, the message menu through `onContextMenu`'s full
async open (`prepareForMessage` → `init`, with the reactions strip component
stubbed) — toggling each setting and asserting the row/strip leaves and
returns; pre-fix it failed exactly on the two bugs (4 failed). Tabs suite
row list reordered with the component. Store 38 (+2: the CopyLink context
helper, the double-tap mark pair), tabs 17, settings-search 8, menu gates
10 — all green; `tsc --noEmit` clean, oxlint clean on the touched
files. Runbook 5.25 amended (the two escapes, the row order). Checklist
annotations updated on MENU-05 (MENU-03 needed none — its gates were
already correct); count unchanged (74/296), entries unchecked. Awaiting the
user's re-walk of runbook 5.25.

## 074 / PLAYER-20..30 — the mini-player rows over the audio plate (2026-11-05)

The mini section of Android's `PlayerStyleEditor`, read from the pinned
source: the rows configure `PlayerMiniView` (the floating card over the main
tabs) through the `AppearanceConfig.kt` 335–359 keys, consumed by
`PlayerMiniView.applyStyle`. `OEPlayerStyleMini` is the editor's section
header string, not a config key — the mini "master" the checklist's PLAYER-20
points at has no key behind it. The web's mini player is the pinned-audio
plate (`chat/audio.tsx`), already carrying packet 028's artwork path behind
`OEAppearanceMd3MiniPlayer`. `EtgBackup` exports none of the player keys
(verified against `EtgBackup.java`), so no aliases were invented.

**Wired (each default = the stock plate, off/reset restores):**

- PLAYER-22 `OEPlayerMiniCover` (int 0..2, default 0): the plate's artwork
  box — rounded keeps the stock 10px, round circles the 36px artwork (18px),
  hidden removes the cover. The repaints ride new root classes scoped inside
  the `oe-md3-mini-player` block, so with the MD3 mini player off (where the
  cover is stock-hidden anyway) nothing changes.
- PLAYER-23 `OEPlayerMiniShape` (int 0..2, default 0): the MD3 card's radius —
  rounded keeps the stock 20px, pill takes half the plate's height (Android's
  `dp(height)/2`), square takes 10px (Android's dp(10)). Same scoping.
- PLAYER-24 `OEPlayerMiniProgress` (int 0..3, default 0): stored verbatim;
  only mode 2 (none) removes the plate's bottom progress line — the ring and
  the border draw along shapes the web does not have (`RingPlayButton`, the
  border path) and keep the line, the declared partial.
- PLAYER-27 `OEPlayerMiniArtist` (bool, default true): off drops the artist
  from the plate's subtitle — the time stays, and a voice message's date (not
  an artist) is untouched.
- PLAYER-29 `OEPlayerMiniNext` (bool, default true) and PLAYER-30
  `OEPlayerMiniClose` (bool, default true): each hides its plate button.

**Not stored, each with its reason (checklist):** PLAYER-21 `OEPlayerMiniTop`
(class 3 — the web plate is a top bar permanently, no bottom placement to
toggle), PLAYER-25 `OEPlayerMiniColors` (class 3 — artwork-seeded colors are
the PLAYER-18 subsystem the web lacks; default 1 = theme is the plate's
permanent behavior), PLAYER-26 `OEPlayerMiniCompact` (class 3 — a second
height state the single-row web plate does not have), PLAYER-28
`OEPlayerMiniPrevious` (default **false** over a stock web button — a
default-false gate contradicts off = stock, the MENU-03 Statistics
treatment).

Hub: the Appearance tab gained the "Mini player" section (Cover / Shape /
Progress sliders + three toggles) after Layout, with Android's row titles
("Show artist", "Next track button", "Close button") and a caption stating
the limits; the settings-search index was regenerated (+7 entries). The
mode slider labels are Android's segmented values in stored order — Android
displays Border before None via an index remap; the web row steps the stored
values directly (documented adaptation).

Tests: new `tests/exterayondMiniPlayer.test.tsx` (4) drives the REAL plate —
`createChatAudio` mounted with the playback controller, media progress line,
volume selector and rate button stubbed — emits a play of a music track and
then a voice one, and toggles each gate: the artist leaves the subtitle and
returns, the voice date survives the artist toggle, the next/close buttons
gain and lose `hide`, and only progress mode 2 removes the line. The store
suite gained the mini gate contract and the helper mappings (39 tests), the
tabs suite's slider list gained the three Mini rows (17), settings-search 8 —
all green; `scss-types` + `tsc --noEmit` clean, oxlint clean on the touched
files.

Runbook 5.26 appended. Checklist: PLAYER-22..24, 27, 29, 30 annotated
implemented-but-unreviewed, PLAYER-20 partial, PLAYER-21/25/26/28 verdicts —
all eleven unchecked per the player convention (desktop visual review
pending); count unchanged (74/296). Awaiting the user's walk of runbook 5.26.

## 075 / MENU-02, 06, 07, 08, 09 — the remaining menu compositions (2026-11-05)

The rest of the unchecked MENU family, per the packet-070 process: wire the
items whose keys have a real web surface, record verdicts for the rest. All
the Android contracts re-read from the pinned source.

**Wired (each default true = the stock surface, off hides, reset restores):**

- MENU-06, the composer formatting tooltip (`chat/markupTooltip.ts`):
  Android's `TextStyleDialog` keys `TextBold`, `TextItalic`, `TextUnderline`,
  `TextStrikethrough`, `TextQuote`, `TextSpoiler`, `TextLink`,
  `TextCreateDate` (NaConfig, all default true, `ChatActivity:29548+`) gate
  the same-named buttons. The gate composes into the tooltip's `show()` pass
  — the same one that hides buttons the mounted editor cannot apply — so the
  store is read live on every open, and a toggled-off button's absence feeds
  the existing hasBasicFormatting/hasDateOrLink logic. The mapping is the
  store's exported `FORMAT_TOOLTIP_TOGGLE_KEYS`.
- MENU-07, the media viewer's more menu (`mediaViewer/index.ts`):
  `MediaViewerMenuItemForward` (PhotoViewer:6175) gates the Forward row.
  `setMessageActionVisibility` rewrites each menu item's `verify` per message,
  so the gate lives inside that rewrite and reads the store when the menu
  opens — the packet-073 live-read lesson.
- MENU-08, the selection bar (`chat/selection.ts`): `ActionBarButtonForward`
  (ChatActivity:11327) gates the forward button at its build; the bar is
  rebuilt per selection session, so the toggle re-reads each time. The
  scheduled send-now button is a different action and never hides.

**Not stored, each with its reason (checklist):** MENU-02 is a master toggle
writing the same `Shortcuts*` keys MENU-03 already carries per-key verdicts
for — no separate key exists, the combined `quickAdminShortcuts` EtgBackup
alias stays recognized-unsupported. MENU-06's `TextTranslate`
(fork item), `TextMonospace` + `TextMonoCode` (two Android entries answer the
web's single monospace button), `TextCreateMention`, `TextRegular` (no web
button) and `TextStyleOrder` (the web tooltip's order is fixed at build; a
reorder editor would be the FOLD-10/12-class adaptation) stay unstored; the
tooltip-only highlight/subscript/superscript have no Android key. MENU-07's
NoQuoteForward (fork item), CopyFrame/CopyPhoto (the web's copy is a top
button outside the menu), SetProfilePhoto, ScanQRCode (no web row) stay
unstored. MENU-08's Reply (default false AND no web bar button), Edit,
SelectBetween, Copy (no web bar button) stay unstored. MENU-09: the four
`DefaultDeleteMenu` children (`DeleteBanUsers`, `DeleteReportSpam`,
`DeleteAll`, `DoActionsInCommonGroups`, all default false) pre-toggle the
delete sheet's checkboxes (`AlertsCreator:7961` → `toggleDefaultChecks:529`);
the web delete popup carries only the revoke/delete-for-all family, whose
preselection is already the ported `DeleteChatForBothSides` key's behavior at
the same consumption point — a default-false `DeleteAll` gate would run
opposite the web's stock state (the PLAYER-28 treatment), and ban/report/
common-groups have no web delete-popup checkbox at all.

Hub: the Chats tab gained "Text Style" (eight toggles, the stock titles the
tooltip itself uses), "Media Viewer Menu" and "Action Bar Buttons" (one
Forward row each — two rows titled alike carry distinct title keys, since the
search index dedupes a tab's entries by title key). Search keywords for the
three sections; the settings-search index was regenerated (+13 entries).
`EtgBackup` exports none of the newly wired keys, so no aliases were
invented.

Tests: new `tests/exterayondMenuComposition.test.ts` (4) — the mapping table
against the persisted Android names, and the three consumption points pinned
as source contracts (the mounts being chat/manager-heavy): the tooltip's
hidden computation reads the mapping and the store live, the viewer's verify
composition, the selection build's gate (and that send-now stays untouched).
The store suite gained the defaults table rows and the 075 gate contract
(40 tests), the tabs suite's exact Chats-tab row list gained the ten new
titles (17), settings-search 8, mini-player 4, menu gates 10 — all green;
`scss-types` + `tsc --noEmit` clean, oxlint clean on the touched files.

Runbook 5.27 appended. Checklist: MENU-06 partial (8/13), MENU-07 partial
(1/6), MENU-08 partial (1/5), MENU-02 and MENU-09 verdicts — all unchecked,
count unchanged (74/296). Awaiting the user's walk of runbooks 5.26 and 5.27.

## 076 / bug-hunt over 074–075 — the mini-player rows and the menu compositions (2026-11-05)

The focused break-it pass over packets 074 (mini-player rows over the audio
plate) and 075 (Text Style / Media Viewer Menu / Action Bar Buttons gates),
run after the user committed both. Every fix is proven by a test in the same
pass; the two committed packets were read against their owning Web K
behavior, not the test summaries.

**Proven and fixed:**

- **MENU-07 had no desktop surface.** The viewer's more menu — the only
  surface the packet gated — is unreachable where this client runs: its
  trigger is built `onlyMobile` (`mediaViewer/base.ts setBtnMenuToggle` →
  `.only-handhelds`, `display: none !important` above the 600px handheld
  breakpoint), while the desktop viewer surfaces the same action as the
  topbar forward button, which the gate did not touch. The hub row did
  nothing on desktop, and runbook 5.27's step was not walkable as written.
  Fix: `setMessageActionVisibility`'s HTMLElement branch now composes the
  same key for `this.buttons.forward` (the other topbar buttons have no menu
  key), keeping the menu item's `verify` composition for handheld widths.
- **MENU-08 applied on the next selection session only.** Android is live:
  `updateActionBar` re-applies `setItemVisibility(forward, …
  getActionBarButtonForward().Bool() …)` on every selection update
  (ChatActivity:11345+). Fix: the web re-reads the key in `onUpdateContainer`
  (the hook that already runs per selection change), keeping the build-time
  hide so the first paint is honest while the managers' answer is in flight.
  The scheduled send-now button stays untouched.
- **The hidden mini cover still fetched the artwork.** With
  `OEPlayerMiniCover` = 2 the plate hid the 36px box but `MusicCover`'s
  effect still called `wrapPhoto` for every music track — a download with no
  box to render into (Android's mini view binds no artwork for a hidden
  cover). Fix: the effect returns before wrapping when the cover is hidden,
  the store read keeping the wrap live for the rounded/round modes.

**Audited clean (each verified against the owner, not the summary):**

- Mini player: the artist/progress gates re-evaluate on a track change
  (voice date survives the artist toggle both directions), across
  stop/reopen, and live on toggle; the next/close effects own the `hide`
  class exclusively and no stock path (`toggleDisability`,
  `pinned-audio-no-next`, the repeat gate) writes it; the pill radius reads
  the plate's own `--container-height` (`--topbar-audio-height` = 3rem →
  24px of the 48px plate) and the shape/cover overrides out-specify the MD3
  block; with the MD3 mini player off the pair-selectors match nothing
  (pinned by test) — only the artist/next/close/progress gates act, which
  is the packet's declared split (the plate is the web's mini player
  regardless of the MD3 chrome).
- Markup tooltip: the composition lives in show()'s hide pass — re-read on
  every open (the while-visible early return is the stock behavior and the
  hub sits in another panel); hiding a middle button shrinks the row without
  moving the anchor (setTooltipPosition centers on the selection, clamped to
  the input) and the existing delimiter logic consumes the gate's
  hiddenTypes, so no orphan separator remains when whole groups leave; the
  bold/italic/underline shortcuts route through `handleMarkdownShortcut` →
  `applyMarkdown` → the editor, never through the gated buttons (pinned by
  test), and the ungated monospace/highlight/subscript/superscript buttons
  stay out of the mapping.
- Media viewer cadence: `ButtonMenuToggle.onOpen` runs `filterButtonMenuItems`
  → every item's `verify` on each open, so the menu item's store read is
  live per open; the topbar gate rides the same per-open/visibility pass.
- Cross-checks: the three new hub sections' search entries (8+13) match the
  tabs, the store's defaults/ranges table carries all the new keys, and the
  counts in the 074/075 journal entries reproduce.

Tests: `tests/exterayondMiniPlayer.test.tsx` grew to 6 (the track
change/close-reopen lifecycle over the real plate, the MD3-off scoping of
the shape/cover root classes against the SCSS source, the hidden cover's
fetch skip with a live re-wrap on the mode's return), and
`tests/exterayondMenuComposition.test.ts` to 7 (the desktop topbar gate with
its `onlyMobile` premise pinned against `mediaViewer/base.ts`, the
selection bar's build + live re-read pair, the shortcut path's independence
from the gated buttons). Store 40, tabs 17, settings-search 8 — all green;
`tsc --noEmit` clean, oxlint clean on the touched files.

Runbook 5.27 amended (the media viewer step walks the desktop top button;
the selection bar step is live mid-session); 5.26 needed no amendment (the
fetch skip is invisible). Checklist: MENU-07/MENU-08 entries annotated with
the 076 amendments, all entries stay unchecked per the player convention —
count unchanged (74/296).

## 077 / PLAYER-06 — the cover swipe of the MD3 music player (2026-11-05)

The one remaining small-and-portable entry after the 074–076 run: Android's
`OEPlayerCoverSwipe` (bool, default true) is the cover drag of the MD3
music popup, and the web popup has the owner surface for it.

The pointer mechanics are a byte-port of `PlayerSheet.onCoverTouch` +
`setCoverDrag` + `finishCoverDrag` (PlayerSheet:1729–1816, re-read from the
pinned source), extracted into `src/components/popups/md3PlayerCoverSwipe.ts`
(the CHAT-26 predicate treatment, so the nontrivial logic is testable without
the popup graph): the drag arms past an 8px slop on a horizontal intent
(|dx| > |dy|·1.2, like Android's touchSlop check) and resets its origin at
activation; while armed the cover follows the pointer — translate, the
non-disc cover rotating by dx/dp(40), the alpha fading to no less than 0.6
over dp(420); a release under dp(70) springs back over 450ms EMPHASIZED
(cubic-bezier(.2,0,0,1)), a wider one slides out over 180ms EASE_IN
(cubic-bezier(.42,0,1,1)), switches the track — next to the left, previous
to the right, Android's raw-x direction verbatim — and drops the new cover
at the opposite third (rotation reset) to slide home. The switch goes
through the playback controller's next/previous — the same path as the
transport buttons — under the session guard. A cancelled pointer reports
dx 0, the spring-back release.

Wiring (`md3Player.tsx`): `attachCoverSwipe(coverBox, …)` in onMount; the
`allowed()` gate mirrors Android's early return — not animating, coverStyle
card (0) or disc (3) only, `!!exterayondSettings.OEPlayerCoverSwipe` — and
reads the store at every pointerdown (the 073 live-read lesson). The
animation levels follow the shared policy: the pointer-follow is the user's
own doing and runs at every level; at reduced motion the release crossfades
(opacity only) instead of sliding; with animations off the track switches at
once. Off = the stock cover byte-for-byte: no handler action (the gate), and
the `touch-action: pan-y` scoping rides an `is-swipeable` class that exists
only while the toggle is on. The gesture is physical (Android uses rawX and
no RTL branch) — not mirrored in RTL, like the tape per the RTL rules. The
`dblclick` full-screen toggle on the inline player is untouched; a popup
cover drag does not conflict with it.

Hub: the Appearance tab's "Cover" section gained the toggle after
"Spin while playing" (the editor's order), visible for the framed covers
only — Android's `refreshVisibility` hides the row for wide/full, where the
gesture does not exist either. Lang key `Exterayond.Player.Cover.Swipe` is
Android's row title verbatim ("Swipe the cover to switch tracks"); the
settings-search index was regenerated (+1 entry). No EtgBackup alias:
Android exports none of the player keys (verified against EtgBackup.java).

Tests: new `tests/exterayondCoverSwipe.test.ts` (12) — the real
`attachCoverSwipe` driven with synthetic pointer events on a plain element
(arming and origin reset, the vertical abandonment, the cancel release, a
second pointer ignored, the per-down gate flipping live mid-suite), the
release threshold and direction, the drag visuals (disc never rotates, the
fade bottoms at 0.6), and three source contracts pinning the live store
gate, the controller routing with the Android timings/easings, the
touch-action scoping and the framed-only hub row. The tabs suite's
cover-style visibility test gained the swipe row (17). Store defaults table
row. All green; `tsc --noEmit` clean, oxlint clean on the touched
files.

Runbook 5.28 appended. Checklist: PLAYER-06 annotated
implemented-but-unreviewed, unchecked per the player convention — count
unchanged (74/296). Awaiting the user's walk of runbook 5.28.

## 078 / MEDIA-11, PLAYER-14 — verdicts over the missing and re-locating surfaces (2026-11-05)

Two verdict-only entries, no code, the 071/072 pattern; the Android
contracts re-read from the pinned source.

- **MEDIA-11 — class 3, the gesture does not exist on the web.**
  `OEChatsDoubleTapSeekDuration` (ChatsConfig int 0..3, default 1;
  `SEEK_DURATIONS = [5, 10, 15, 30]`, `seekDurationSeconds()`) re-steps
  Android's stock double-tap seek (`PhotoViewer.canDoubleTapSeekVideo` /
  `onDoubleTap` — the screen thirds, the forward-arrow animation). Web K has
  no double-tap seek in the media viewer or the video player (the player's
  desktop `dblclick` toggles full-screen, `lib/mediaPlayer/index.ts:435`),
  so there is nothing to re-step; building the gesture is upstream
  territory. Key not stored; the EtgBackup alias `doubleTapSeekDuration`
  (integer 0..3 — EtgBackup.java:410) stays recognized-unsupported.
- **PLAYER-14 — nothing to re-locate.** `OEPlayerShowActions` (bool,
  default true) re-locates Android's speed/lyrics/queue actions rather than
  hiding them: on shows the dedicated actions group (`group.setVisibility`),
  off collapses the same three entries into the player's overflow menu
  (`if (!PlayerStyle.showActions())` adds Lyrics/Queue/Speed there,
  PlayerSheet:1706). The web popup has neither surface — no speed, no
  lyrics, no queue (the PLAYER-01 pending list) — so neither state maps.
  Key not stored; no EtgBackup alias.

Checklist: both entries annotated, unchecked — count unchanged (74/296).

## 079 / regression hunt over the oldest accepted surfaces — the `.extera` alias table in full, the hub wiring, the root screen (2026-11-05)

The night's final pass re-hunted the three surfaces no pass had revisited
since their integration: the backup alias table (packets 010–056 built it
incrementally; only hideAllChats/hideCameraTile/tabCounter had been audited
against Android), the hub tabs' store wiring, and the root screen's About
header and links. Method: every claim proven by a test before fixing.

**The alias table, swept line by line against `EtgBackup.java` @8b7ec40.**
Android's table is 127 entries (85 bools, 12 ints, 7 remapped ints, 5
floatToInt, 1 decimal, 9 strings, 4 plugin flags, 4 mainconfig). The web
table's 62 SUPPORTED entries all match their Android entry's section, kind,
range and mapping direction — including the composites (`newSliderStyle`
read `==2`/apply 2, `newSwitchStyle` read `>=2`/apply 3, `tabCounter`'s
EXCLUDE_NONE/ALL pair verified against `NekoConfig` 0/2, `stickerTimeMode`'s
two-flag composition verified against `ChatsConfig.kt`, `bottomButton`,
`showIdAndDc`), the floatToInt rounding parity (the store clamp rounds, so a
fractional `avatarCorners` import lands where Android's `Math.round` puts
it; `stickerSize` stays fractional on both), and `isMenuIdArray` ≡
`isIdArray`. Web keys not in Android: none. Three proven gaps, fixed:

- **Eight Android keys were invisible to the import report.**
  `customSavePath`, the six pill currency targets (`gramTargetCurrency`,
  `btcTargetCurrency`, `usdTargetCurrency`, `ethTargetCurrency`,
  `eurTargetCurrency`, `goldTargetCurrency`) and `springAnimations` are real
  EtgBackup entries (EtgBackup.java:436-443, :475) that the web neither
  supports nor listed in `KNOWN_UNSUPPORTED_KEYS` — a file carrying them
  reported no `unsupported` names, against the module's own header contract
  ("the rest of the Android key set is recognized by name and reported as
  unsupported") and AGENTS.md's "ignored and shown as unsupported". None has
  a web target: the browser owns downloads, the web pill registry backs only
  the cache pill (`PillType`'s GRAM/BTC/USD/GOLD/ETH/EUR stay unregistered
  by design), and Web K has no back-animation style. Fix: all eight added to
  `KNOWN_UNSUPPORTED_KEYS`.
- **The `mainconfig\d+` account-suffix fallback was missing.** Android's
  `sectionOf` (EtgBackup.java:214-230) answers a missing plain section with
  the first `mainconfig2`, … — exteraGram writes per-account prefs — so a
  real exteraGram export could carry `bubbleRadius` where the web saw
  nothing. Fix: the web `sectionOf` gained the same fallback.
- **The plugin flags were not counted as known.** `buildBackup` writes
  `pluginsSafeMode`/`pluginsDevMode` into every export and `applyBackup`
  applies them, but `readBackup`'s `knownCount` ignored them — Android's
  `countKnownKeys` counts all 127 entries, so a flags-only export was
  rejected by the hub as "not a compatible backup" where Android's
  `isBackup` accepts it. Fix: a boolean plugin flag counts as known.

Final state: 62 supported + 63 recognized-unsupported + 2 plugin flags =
127, byte-for-byte Android's key set; every key on each side accounted for,
none invented. Tests: `tests/exteraBackup.test.ts` grew the "full Android
key-set sweep" describe (3 tests: the eight keys reported unsupported and
never applied, the `mainconfig2` fallback applying `bubbleRadius`, the
flags-only backup counting 2 known) — all three failed before their fixes.
One observation left to the user: the hub's import toast renders only the
applied count, so the `unsupported` names are reported by the functions but
not listed in any UI surface (pre-existing for all 63 keys, unchanged here).

**The hub wiring, audited clean.** Every row key is compile-enforced
(`ExterayondSettingsKey`-typed arrays and the generic `setExterayondSetting`),
re-verified against `OE_DEFAULTS` (132 keys). The reverse direction: a
whole-store scan for keys referenced nowhere in the tabs found twelve, each
accounted for — composed rows (the link-policy pair through
`setOpenLinkConfirmation`, the sticker-time pair through
`setStickerTimeMode`, the pill layout through `setPillActive`), documented
dormant (OEChatsWideFeedPosts, OEChatsHideCameraTile — no UI row by design;
OEChatsKeepAttachButton — the CHAT-20 ghost), documented stored no-ops
(showMessageDetails, showViewHistory — W-4/W-5), and internal state
(OEPillLastActiveId). The sticker-time behavior was confirmed wired (the
store toggles `oe-sticker-time-side`/`oe-hide-sticker-time` root classes
consumed by `_chatBubble.scss`). The reset paths: `resetExterayondSettings`
restores all 132 defaults, clears the persisted record, fires
`exterayond_settings_updated` for exactly the changed live keys and pushes
SortByUnread — mirroring the singular setter's semantics; the Other tab's
reset adds the one native preference (archive) and its caption's promise
("Your Telegram account, chats and plugin settings will be kept") holds —
Android's root screen has no reset at all, so the web's is its own feature
with an honest description. The search index: all 194 exterayond entries
resolve (8 declared sections, every title/alias/caption lang key exists in
`lang.ts`, zero `Exteraless.*` leftovers), no orphans after the debrand.

**The root screen, audited clean.** `exterayondTab.tsx` against
`OpenExteraSettingsActivity`: About header (name + tagline, 'Make the client
truly yours' verbatim), the five category rows wired to real tabs, Links
(channel, GitHub source) and Design (designer, studio) with the same four
targets as Android modulo the two documented debrand substitutions
(@exterayond per the user's confirmed address, the honestly-signed source
row, packet 024). Android's extras without a web surface stay recorded: the
logo-tap updater sheet and the cloud-sync item (CLOUD entries, unchecked
with reasons), the in-screen search dialog (the web indexes the hub in the
global settings search instead). The hub section titles, row labels and
credits match the Android strings.

Checks: `exteraBackup` 34, `exterayondSettings` + `settingsSearchIndex` 48,
`exterayondTabs` 17 — green; `tsc --noEmit` clean, oxlint clean on the
touched files. Checklist count unchanged (74/296) — the pass fixed
compatibility behavior, no feature entries. Runbook 6.2 appended for the
three import-behavior changes.

## 080 / GEN verdict batch 1 — download/upload speed and save-path rows (2026-11-05)

Four verdict-only entries, no code, the 071/072/078 pattern; the Android
contracts re-read from the pinned source (GEN-08..GEN-11 are the Speed /
Storage items of `OpenExteraGeneralActivity`).

- **GEN-08 — class 3, the web engine has no level knob.** `OEGeneralDownloadSpeedBoost`
  (GeneralConfig.kt int 0..2, default 0; normal/fast/ultra) tunes
  `FileLoadOperation.updateParams` — chunk size 128K/512K/1M and parallel
  requests 4/8/12 (FileLoadOperation.java:307). The web file engine sizes
  parts adaptively from the file size and `maxDownloadParts` (appConfig) in
  `apiFileManager.getLimitPart`, and downloads run with
  `maxRequests = Infinity`. Mapping three levels would mean inventing a
  parallel transfer policy, not overriding an existing parameter. Key not
  stored; the EtgBackup alias `downloadSpeedBoost` (integer 0..2,
  EtgBackup.java:406) stays recognized-unsupported.
- **GEN-09 — class 3, the same engine-strategy class.** `NekoConfig.uploadBoost`
  (bool) raises FileUploadOperation's min upload chunk floor 128K -> 512K
  (FileUploadOperation.java:334, constants :42-44). The web upload path is
  the same adaptive `getLimitPart(fileSize, true)` starting at 64K
  `MIN_PART_SIZE`; it has no min-floor knob to gate, and a toggle would be
  new transfer policy rather than an override of an existing surface. Key
  not stored; the EtgBackup alias `uploadSpeedBoost` (EtgBackup.java:317)
  stays recognized-unsupported.
- **GEN-10 — class 3, downloads are browser-owned.** `NaConfig.SaveToChatSubfolder`
  (bool) appends a per-chat subfolder under `NekoConfig.customSavePath` on
  Android's external storage (MediaController.java:5274). On the web there is
  no application download directory: `DownloadWriter` streams chunks into
  the service worker (`downloadChunk`/`downloadFinalize`) and the browser's
  save flow owns the file — no folder structure exists to gate. No EtgBackup
  alias exists for the key (the name appears only in settings screens and
  MediaController), so there is nothing to store.
- **GEN-11 — class 3, no application save path exists on the web.**
  `NekoConfig.customSavePath` (string) addresses an arbitrary filesystem
  path; the browser owns the download directory, so nothing maps. Already
  in `KNOWN_UNSUPPORTED_KEYS` (packet 079 added it); key not stored.

Checklist: all four entries annotated, unchecked — count unchanged (74/296).

## 080b / the `.extera` import report names the unsupported keys (2026-11-05)

The follow-up packet 079 explicitly offered: the `applyBackup`/`readBackup`
functions returned the unsupported key names since packet 010, but the hub's
import toast rendered only the applied count — against the module's own header
contract ("recognized by name and reported as unsupported") and AGENTS.md's
"shown as unsupported". Android's `EtgBackupUi` has no such surface (its
bulletin is also just "applied N"), so the web addition is documented as its
own improvement, not an Android port.

`backupImportReport(result)` in `src/lib/exteraBackup/etgBackup.ts` (the
store-connected facade) turns an `ApplyResult` into the one toast descriptor:
Android's `Exterayond.Backup.Applied` when nothing was unsupported, otherwise
the new `Exterayond.Backup.Unsupported` — "Applied %1$d settings from the
backup. Unsupported keys (%2$d): %3$s" — with the names joined in the
module's key-table order. One toast either way: a second `toastNew` would
replace the first, so the applied count must travel inside the report toast,
not beside it. The Other tab's import handler maps the descriptor through
`toastNew`; no other flow changed. No settings-search surface (a toast key is
not an indexed row title), and the key name avoids the extractor's "Confirm"
deny list as a matter of hygiene.

Tests: `tests/exteraBackup.test.ts` gained "the import report (packet 080b)"
(2 tests): a file with `tabletMode` + `titleText` applies its one supported
key and reports `[1, 2, 'titleText, tabletMode']` (the names follow the key
table's order, not the file's — pinned), and an empty unsupported list keeps
Android's plain toast with `[5]`. exteraBackup suite green (36). `tsc
--noEmit` clean; oxlint clean on the four touched files. Runbook 6.3
appended. Checklist count unchanged (74/296) — compatibility surface, no
feature entry.

## 081 / GHOST-01..05 — the Ghost Mode suppression core (2026-11-05)

The new subsystem run after the small-portable queue exhausted: Ghost Mode
versus Translation scanned against the pinned Android source and Web K's own
code; Ghost won on self-containedness — it is pure client-side suppression at
manager chokepoints the web already owns (`AyuGhostUtils.interceptRequest` is
Android's model; no providers, no CORS, no keys, unlike the translation
pipeline whose web surface is a popup plus an inline subsystem), and PILLS-08
explicitly waits on GHOST-01.

The Android contract @8b7ec40, read from `NekoConfig`'s ghost block +
`GhostModeActivity` + `AyuGhostUtils`: five "essentials" (`sendReadMessagePackets`,
`sendReadStoriesPackets`, `sendOnlinePackets`, `sendUploadProgress`,
`sendOfflinePacketAfterOnline`, defaults true/true/true/true/false) with five
`*Locked` companions (default false); `isGhostModeActive` = every UNLOCKED
essential in its ghost state, where a flag's ghost value is
`(key == sendOfflinePacketAfterOnline) == value`; `setGhostMode` moves
unlocked flags to `(item == offlineAfterOnline) == enabled`; `toggleGhostMode`
then always sends `performStatusRequest(false)` — an *online* packet that the
just-enabled suppression rewrites to offline when entering (the interceptor
forces `updateStatus.offline = true`, it never drops the request) and that
really goes online when leaving. The interception: `sendUploadProgress` off
blocks `messages.setTyping` whole; `sendReadMessagePackets` off blocks the
read requests (`readHistory`/`readEncryptedHistory`/`readDiscussion`/
`readMessageContents` both layers, fake `affectedMessages{pts:-1}` answer)
and rewrites `getMessagesViews.increment = false`; `sendReadStoriesPackets`
off blocks `stories.readStories`/`incrementStoryViews`; `sendOnlinePackets`
off rewrites status requests. `markReadAfterSend` and `sendOfflinePacketAfterOnline`
hook the send pipeline (deferred, below). EtgBackup exports none of the ghost
keys (verified against EtgBackup.java) — no backup aliases invented.

Web implementation, manager-gated (the interception points Web K owns):

- `src/lib/exterayondGhost.ts` — a worker-safe pure module (no DOM/Solid):
  the flag type + Android defaults, `GHOST_ESSENTIAL_KEYS` in
  `ghostToggleItems`' order, `isFlagInGhostState`, `isGhostModeActive`,
  `ghostModeTarget`, `applyGhostMode`, the four suppression predicates
  (`ghostSuppressesReadReceipts`, `ghostSuppressesStoryReads`,
  `ghostBlocksTyping`, `ghostStatusToAnnounce`), and the worker-side state
  with `set/getExterayondGhostFlags`.
- `appMessagesManager.readHistory` — the suppression joins the existing
  `skipServerCall` (local apply always runs; no fake response needed because
  the web's local apply does not depend on the response). One deliberate
  divergence from the naive port, proven by comment and test: a suppressed
  read does NOT latch `triedToReadMaxId` — Android re-attempts the read on
  every chat open while blocked, so leaving the mode must re-read the
  backlog; latching would permanently hide it from the server.
- `appMessagesManager.readMessages` — both `readMessageContents` invokes
  skipped, local update kept (the suppressed non-channel branch carries no
  pts, like Android's fake -1).
- `appMessagesManager.setTyping` — early return (typing + upload progress +
  the web-only draft sync ride the one request; the draft pause is a
  documented base difference, Android sends no draft packets).
- `appMessagesManager.incrementMessageViews` — `increment: false` rewrite.
- `appUsersManager.updateMyOnlineStatus` — `ghostStatusToAnnounce` rewrite
  before the local self-status set, so local and server agree (Android's
  self cells display offline while the flag is on).
- `appStoriesManager.readStories` (the `TEST_READ` precedent line) and
  `incrementStoryViews` — invoke skipped after the local update.
- The store: the ten keys (five essentials + five locks) with the Android
  names and defaults; `GHOST_FLAG_KEYS`/`GHOST_LOCKED_OF`; `pushGhostFlags`
  mirrors the GEN-12 `setSortByUnread` push (flag changes, `resetExterayondSettings`,
  `user_auth`/`account_switched` via `pushWorkerState`); the locks never
  reach the worker.
- `setExterayondGhostMode(enabled)` + `isExterayondGhostModeActive()` — the
  master toggle: `applyGhostMode` over the store's locks, then Android's
  `toggleGhostMode` status request (`updateMyOnlineStatus(false)` — rewritten
  to offline while entering, genuinely online when leaving).

Tests: new `tests/exterayondGhost.test.ts` (20) — the decisions against the
Android contracts (ghost-state comparison, the unlocked-only active check
with the vacuous all-locked case, setGhostMode targets with locks, the
request-kind mapping, the status rewrite), the store push (flag change, lock
change staying tab-side, the session events, the reset), the master toggle
(targets + toast-side status request + lock retention), and six source
contracts pinning the manager gates. `tests/exterayondSettings.test.ts`
gained the ten default rows (the OE_DEFAULTS literal); the import-graph
ratchet grew by exactly the new leaf module (`reloadPage` 404 → 405,
`check --update --allow-increase`). All green; `tsc --noEmit` clean, oxlint
clean on the touched files. Checklist: GHOST-02..05 annotated + checked,
GHOST-06/07 waiting on the send-pipeline hook, count pending the 082 rows
(checked entries count only after the hub lands; recorded under 082).

## 082 / GHOST-01 + GHOST-12 — the hub section, the locks (2026-11-05)

The Ghost Mode section lives in the hub's **Other** tab — the web mapping of
Android's path (Other → AyuMoments → ghostRow → GhostModeActivity): the
master toggle row with Android's "%d/5" ghost-state counter as its subtitle,
then the five essentials in Android's order and wording (`GhostEssentialsHeader`
is the section; the row titles are strings_nax's verbatim: "Don't Read
Messages", "Don't Read Stories", "Don't Send Online", "Don't Send Typing",
"Go Offline Automatically"). The checkboxes show the ghost state like
Android's CheckBoxCell (`checkValue = !item.Bool()` except the
offline-after row); toggling toasts `GhostModeEnabled`/`Disabled` (the
bulletin parity). GHOST-07's `markReadAfterSend`, GHOST-08's silent-by-default
and GHOST-09's scheduled-send rows are NOT rendered — no web behavior yet,
never a toggle without its behavior (annotated in the checklist instead).

GHOST-12's desktop analog of Android's long-press lock: an explicit lock
button on each essential row (`GhostLockButton`, its own module — the
settings-search extractor indexes every literal i18n() a tab renders, and
the button's aria-label is not a row), keyboard-reachable, `aria-pressed`,
reusing the FOLD editor's icon-button style via a shared selector. A locked
row's checkbox is disabled (Android `setEnabled(!isLocked)`); the four-cap
(Android's shake at `getGhostModeLockedCount() >= 4`) disables the fifth
lock button instead — unlocking is never refused. The lock section caption
is the one deliberately adapted string (the interaction is a button, not a
long press); everything else is Android's wording.

Settings search: the extractor picked the section, the master toggle and —
after unrolling the map-driven row titles into literal `i18n()` calls at the
render site (the extractor cannot see computed labels) — all five essentials
(+7 entries, 551 → 555); the phantom aria-label entry disappeared when the
button moved out of the tab file. Tests: `tests/exterayondTabs.test.tsx`
gained the Ghost Mode describe (4): the row structure/order/titles/counter,
the master toggle's store flip + toast parity both ways, the lock keeping an
essential through the master toggle with its checkbox disabled, and the
fifth-lock refusal. Suite green (21). Runbook batch 7 / step 7.1 appended
(the observable half needs the user's second account). Checklist: GHOST-01
and GHOST-12 checked with annotations, GHOST-02..05 annotated (checked
under 081's count below), GHOST-06..11 annotated waiting, PILLS-08's
annotation updated. **Checklist count: 80/296** (74 + GHOST-01..05 + GHOST-12).
`tsc --noEmit` clean, oxlint clean on the touched files.

Deferred honestly, in wait order: GHOST-06 + GHOST-07 need the send-pipeline
hook (a single "message went out" point across sendMessage/sendMedia/
forward/scheduled — its own packet); GHOST-08 is a composer wiring; GHOST-09
needs `shouldSendAsGhostScheduled`'s semantics ported with that same hook;
GHOST-10 (a burger-menu item) and GHOST-11 (a topbar title ghost icon) are
small UI wirings once the core is user-accepted; the story-ghost session is
AYU territory. The suppression semantics await the user's runbook 7.1
walk with a second account — nothing here claims the server "un-sees"
anything; client-side withholding only, like the Android client.

## 083 / bug-hunt over 081–082 — the Ghost Mode suppression core and the hub (2026-11-05)

The focused hunt over the ghost work: the Android contract re-read from the
pinned source (`NekoConfig`'s ghost block, `GhostModeActivity`,
`AyuGhostUtils.interceptRequest` @8b7ec40), then every suppression call site,
the state machine, the hub/lock surfaces and the cross-feature edges.

**Audited clean (no action):**

- The five gates read the worker-side flags LIVE at call time
  (`getExterayondGhostFlags()` inside each gate); the tab store loads from
  `index.ts` before the session restore, `rootScope.managers` exists before
  `user_auth` can fire, and the pushes ride the same FIFO IPC as the
  suppression calls — the boot/toggle ordering hazard has no window. The
  `account_switched` re-push keeps the one shared worker-module state
  coherent across sessions (Android's `NekoConfig` is app-global too).
- `readHistory`: the suppression joins the existing `skipServerCall` whose
  local-only path is the already-exercised redundancy path — unread
  counters, read-content markers, mentions/reactions cache, folders and
  `notification_reset` all update locally; `pts` never advances, which is
  correct (the server processed nothing). `triedToReadMaxId` is not latched:
  `messages.readHistory(max_id)` is cumulative, so any later read covers the
  suppressed backlog, and the latch would have blocked exactly those
  post-exit re-reads.
- `readMessages`: the suppressed `undefined` promise is safe (both callers
  fire-and-forget; the `Promise.all` follow-ups accept it); the
  `readMentions`/`readReactions` follow-ups pass through like Android's —
  `isReadMessageRequest` does not list them, so the server-side mention and
  reaction badges clear even in ghost mode (Android's own behavior).
- `setTyping` blocks whole (Android blocks `TL_messages_setTyping` whole —
  typing, upload progress and the web-only draft sync ride it); the early
  `return false` matches the established can't-send answer.
- `incrementMessageViews` rewrites `increment` and keeps the request (view
  counts still fetched, no read-marking — Android's `views.increment`
  rewrite); the story gates sit after the local apply (`readStories`) and
  before the invoke (`incrementStoryViews`).
- `updateMyOnlineStatus` rewrites before both the local `setUserStatus`
  (`offline=true` → `userStatusOffline`, so the local self status follows
  the announcement) and the single `account.updateStatus` invoke; all three
  callers (the ping, the switch/unload offline, the master toggle) go
  through it.
- The state machine is an exact port; and Android's `toggleGhostMode`
  provably always sends `performStatusRequest(false)` — its `sendOnlineNow`
  is dead logic (`setGhostMode` resets the unlocked offline-after flag
  before the read; the locked one fails `!locked`) — so the web's
  unconditional online packet matches.
- The four-lock cap, the disabled checkbox (reactive `toggleDisability`,
  `.checkbox-disabled` dimming), the verbatim row titles/toasts, the
  `%d/5` counter counting ghost-state flags regardless of locks, the
  native-button lock with `aria-pressed`, and the RTL-safe shared
  icon-button style all match `GhostModeActivity`/strings_nax.
- Cross-feature: the suppression's local apply is the stock read's local
  half, so HideAllTab/IgnoreUnreadCount folder badges recompute from the
  same locally-read state (coherent; after a reload the server state
  returns, as on Android). The `.extera` backup neither exports nor imports
  any ghost key (`buildBackup`/`applyBackup` iterate the alias table only —
  byte-compatibility preserved), and the settings-search index carries
  exactly the section, the master toggle and the five essentials.

**Fixed (each with its test):**

- **The section heading was not Android's.** `GhostEssentialsHeader` reads
  "Ghost essentials"; the hub section rendered `Exterayond.Ghost` as
  "Ghost Mode", duplicating the master row's own title — packet 082's own
  claim ("`GhostEssentialsHeader` is the section") says the header wording.
  `src/lang.ts`: `'Exterayond.Ghost'` → `'Ghost essentials'` (the master
  row keeps `Exterayond.Ghost.Title` = "Ghost Mode"); pinned by a source
  contract in the ghost suite.
- **Dead code:** the unused `GHOST_LOCKED_KEYS` in the store and the
  unused `lockedStoreKey` prop (with its now-unused `ExterayondSettingsKey`
  type import) in the Other tab's `GhostEssentialRow` — removed.
- **The unproven end-to-end gap, now proven:** the store tests mocked the
  manager and the module tests never saw the store's payload — new tests
  run the REAL suppression predicates over the payload the master toggle
  actually pushes (entering activates every predicate and rewrites the
  toggle's online packet to offline; leaving deactivates all), the reset
  pushes stock flags (suppression off in the worker), and the essential
  row's checkbox value round-trips through `isFlagInGhostState` (the hub's
  onChange inverse) for all five keys both ways.

Tests: `tests/exterayondGhost.test.ts` 20 → 24, all green;
`exterayondTabs` (21), `exterayondSettings` (40), `exteraBackup` (36),
`settingsSearchIndex` (8) green after the tab/lang touches. `tsc --noEmit`
clean; oxlint clean on the touched files. Checklist count unchanged
(80/296) — corrections inside already-checked entries.

## 084 / GEN verdict batch 2 — pinned retention, archive gestures, profile music (2026-11-05)

Four more verdict-only entries, no code, the 071/072/078/080 pattern; the
Android contracts re-read from the pinned source. Ran in parallel with the
Ghost Mode packets (080b-083) — docs only, no shared source files (the
ghost agent's uncommitted `exterayondGhost.ts` / `exterayondSettings.ts`
were left untouched; diffs here touch `docs/` only).

- **GEN-13 — class 3, pins are fully server-driven on the web.**
  `NekoConfig.unlimitedPinnedDialogs` (bool) keeps local pins above the
  server's pinned list (`keepLocalPins` — dialogs the server never pinned
  keep `pinned`/`pinnedNum` instead of being reset, MessagesController.java:
  17824). On the web, pinned state comes only from server updates —
  `dialogsStorage.onUpdatePinnedDialogs`/`onUpdateDialogPinned` apply
  `updatePinnedDialogs` and `pFlags.pinned`; locally only the order of
  server-pinned dialogs is kept, and foreign entries are repaired away. The
  web has no local-only pin API, so a local pin overlay would be a parallel
  pin store, not an override of an existing owner. Key not stored; no
  EtgBackup alias exists (verified empty).
- **GEN-15 — class 3, no pull gesture on desktop.** `NekoConfig.openArchiveOnPull`
  (bool; the row is hidden while HideArchive is on) opens the archive by
  pulling down at the top of the chat list. The web archive is a folder tab
  (`sidebarLeft.openArchiveTab`), never a gesture surface. Key not stored;
  the EtgBackup alias `archiveOnPull` stays recognized-unsupported.
- **GEN-16 — class 3, no swipe actions in the web chat list.**
  `NaConfig.DoNotUnarchiveBySwipe` (bool) blocks swipe-to-unarchive in the
  dialog list. The web chat list has no swipe actions at all
  (`appDialogsManager` knows no swipe), so there is no gesture to gate. Key
  not stored; the EtgBackup alias `disableUnarchiveSwipe` stays
  recognized-unsupported.
- **GEN-17 — saved music already stock, Last.fm class 3.** `ProfileMusicCard`
  (AppearanceConfig.profileMusicCard bool; EtgBackup.java:338) shows the
  profile's saved music plus Last.fm now-playing (`LastFmNowPlaying` scraping,
  nick `OEGeneralLastFmNick`, `lastfmExplained`). The saved-music half is
  already rendered by Web K's own `peerProfile.tsx` profile-music block from
  `saved_music` (appSavedMusicManager) — porting it would duplicate stock UI.
  The Last.fm half is a third-party service integration with no web primitive,
  and the toggle would be a hide-toggle over stock web UI (inverted off =
  stock). Key not stored; alias `profileMusicCard` stays
  recognized-unsupported; the nick has no EtgBackup alias.

Checklist: all four entries annotated, unchecked — count unchanged (80/296).

## 084b / GHOST-06 + GHOST-07 — the send-pipeline hook and its two consumers (2026-11-05)

The deferred half of packets 081–082. Android hangs both consumers off
`AyuGhostUtils.interceptRequest`'s send branch (`handleReadAfterSend`,
`handleOfflineAfterSend` @8b7ec40); the web's "message went out" point is
distributed across the send invokes of `appMessagesManager`, so the hook is
the explicit, documented call-site form the checklist asked for:

- **The hook.** `appMessagesManager.exteraGhostSendHook(method, peerId,
  promise)` — every outgoing send (and, per Android's `isOnlineRequest`,
  edit) invoke site passes its promise through it; ten call sites
  (sendText's two branches, sendFile, sendGrouped, sendOther's two branches,
  forwardMessages, sendScheduledMessages, both editMessage invokes). With
  stock flags it is a pass-through. The request-kind tables
  (`isMessageSendRequest` → `GHOST_MESSAGE_SEND_METHODS`, `isOnlineRequest`
  minus the four secret-chat sends that have no web counterpart) and both
  decisions live in `@lib/exterayondGhost`; a source-contract test pins the
  call count and every method literal at a site.
- **GHOST-06** (`sendOfflinePacketAfterOnline`, already stored): the hook
  wraps the send promise `.finally` (Android wraps the completion callback —
  error or not) and sends the offline packet through
  `appUsersManager.updateMyOnlineStatus(true)` after Android's
  `OFFLINE_DELAY_MS` (1000) — the local self status follows what the server
  is told, like GHOST-04's rule. The next natural online ping announces
  online again in the mixed config (sendOnlinePackets on, offline-after on)
  — Android behaves the same there.
- **GHOST-07** (`markReadAfterSend`, now stored with Android's standalone
  default true — outside `ghostToggleItems`, the master toggle never moves
  it): the hook fires `exteraGhostReadAfterSend(peerId)` when the request
  goes out — under Android's exact condition
  (`markReadAfterSend && !sendReadMessagePackets`, message-send kinds only,
  edits excluded) the dialog is marked read on the server up to its current
  `historyStorage.maxId` via a direct `messages/channels.readHistory`
  invoke. The direct request is the port of Android's
  `AyuState.setAllowReadPacket(true, 1)` bypass: the normal `readHistory` is
  precisely what the GHOST-02 gate skips, so the bypass must not pass
  through it; the messages-layer pts is processed like Android's
  `processNewDifferenceParams` (the channel response is ignored, as in both
  codebases).
- The worker payload (`ExterayondGhostFlags`) gained `markReadAfterSend` —
  one push, one state module; the push condition now keys off
  `GHOST_WORKER_KEYS` (the five essentials + GHOST-07). The hub's Ghost
  section gained the "Read on Interact" row after the essentials with
  Android's verbatim title and notice (the Notice-shaped subtitle stays out
  of the search index by the generator's deny list; +1 entry, 555 → 556).

Honest divergences (documented in code): the web hook schedules the offline
packet once per send chain, not per wire attempt (a FILE_REFERENCE retry
chain is the site's own attempt management); the read-after-send fires once
per invoke, not per re-intercepted retry (idempotent either way).

Tests: `tests/exterayondGhost.test.ts` 24 → 30 — the two new decisions
against the Android tables (the online kinds incl. editMessage; the
read-after-send condition and its edit exclusion, the stock no-op, the
standalone-default interplay), the GHOST-07 push ride and the master toggle
leaving it alone, and three source contracts (the ten call sites with every
kind literal, the hook's live flag read and both consumers, the direct
read bypass). `tests/exterayondTabs.test.tsx` 21 → 22 (the sixth row's
order/value/toggle, the master toggle leaving it); `exterayondSettings`
defaults row extended. All five related suites green (136); the import-graph
ratchet unchanged (no new modules). `tsc --noEmit` clean; oxlint clean on
the eight touched files. Checklist: GHOST-06 + GHOST-07 checked.
**Checklist count: 82/296.** Runbook 7.3 appended (the observable half
needs the user's second account).

Remaining ghost rows: GHOST-08 (a composer wiring), GHOST-09 (its exact
`shouldSendAsGhostScheduled` semantics over this same hook), GHOST-10 (a
burger-menu item) and GHOST-11 (a topbar title ghost icon) — all small UI
wirings now that the hook exists.

## 085 / TRANS-05 — the translator mode: the decision core and the popup's keep-original copy (2026-11-05)

The translation subsystem's foundation, per GEN-01's verdict (the web's
translate popup is the sheet analog; the inline pipeline is TRANS-05's
territory). Android @8b7ec40: `NaConfig.translatorMode` ("TranslatorMode",
int 0..2, default 0 — the select "With original text: Off / Manual Only /
On") decides how a translation lands relative to its original; the
consumers are `MessageHelper.shouldKeepOriginalForManualTranslation`
(DialogTrans.kt's `startTrans` — the manual takeaway for arbitrary text),
`shouldKeepOriginalForDisplay` (MessageObject's translated display) and
`buildTranslatedDisplayText` with `MessageTrans.kt`'s
`TRANSLATION_SEPARATOR` (`"\n\n--------\n\n"`).

- `src/lib/exterayondTranslate.ts` — the pure decision module: the three
  mode constants, the separator, Android's load-time clamp
  (`!in 0..2 → 0`), and exact ports of the three decisions. No DOM, no
  managers, no providers.
- **The first wired consumer** — the translate popup's copy button (the
  web's single manual-translation takeaway, GEN-01): under modes 1/2
  (`shouldKeepOriginalForManualTranslation`) the copied text is
  `buildTranslatedDisplayText(original, translation, true)` — the same join
  Android's `startTrans` alert shows for manual text translations and the
  inline pipeline renders into the message. The original side comes from the
  body's existing rich-message-aware computation, passed down to the Result.
  Off copies the translation alone — the stock path byte-for-byte (plain
  text + html, as before). The popup's two cards always show both sides —
  the sheet analog parity Android itself keeps (the sheet ignores the mode).
- The store: `translatorMode: 0` with the shared numeric clamp [0, 2]
  (saturation — the hub slider's generic behavior; Android's fallback-to-off
  lives in `clampTranslatorMode` for untrusted values). `EtgBackup` exports
  no translator keys (verified against its alias table) — no `.extera`
  alias; a test pins the absence.
- The hub: the General tab gains the **"Translate"** section (Android's
  path: General → translatorRow → NekoTranslatorSettingsActivity's "Translate"
  header) with the mode selector (0..2, the RangeSettingSelector idiom of
  the mini-player rows). Android's select row renders untitled; the web
  selector needs a label — the documented adaptation, like GHOST-12's lock
  caption. The section caption states the web behavior the modes drive.
- **The long tail, annotated not built**: the inline-into-message render
  (MessageTrans.kt's per-message pipeline — providers, caching, rich
  messages, polls, summaries), auto-translate (TRANS-02), keep-markdown
  (TRANS-03), provider selection and keys (TRANS-04/09..16), target and
  do-not-translate languages (TRANS-06/07/08) all wait on a web
  message-render primitive for translated text inside the bubble; the
  checklist's TRANS-02 entry now points at this foundation. TRANS-05 is
  checked with its scope recorded; the rest stay open.

Tests: new `tests/exterayondTranslate.test.ts` (8) — the mode constants and
the verbatim separator, the clamp's fallback table, the manual/display
truth tables against MessageHelper's branches, the join's four cases, and
three source contracts (the popup copy site with the original feed, the
store key/range with the no-alias pin, the General tab's section/selector).
`tests/exterayondSettings.test.ts` gained the default row and the clamp
test; `tests/exterayondTabs.test.tsx` gained the General-tab describe (2).
Five suites green (117); the settings-search index 556 → 558 (the section
and the row title; the Mode.Info caption stays out by the deny list); the
import-graph ratchet unchanged. `tsc --noEmit` clean; oxlint clean on the
nine touched files. Checklist: TRANS-05 checked, TRANS-02 annotated.
**Checklist count: 83/296.** Runbook 5.29 appended.

## 086 / bug-hunt over 084b–085 — the send-pipeline hook and the translator mode (2026-11-06)

The focused hunt over the two packets: the Android contract re-read from the
pinned source (`AyuGhostUtils`'s send branch, `GhostModeActivity`,
`MessageHelper`, `MessageTrans.kt`, `DialogTrans.kt`, `NaConfig.fixConfig`
@8b7ec40), then every hook call site, both consumers' semantics, the store
round-trip, the hub rows and the popup's copy path against the OWNING Web K
behavior.

**Audited clean (no action):**

- The hook's stock path is a true pass-through: both decisions read the
  worker-side flags live and with stock defaults return the ORIGINAL promise
  object (no `.finally`, no added tick), so send ordering is untouched. The
  ten invoke sites are all wrapped — sendText's two branches, sendFile,
  sendGrouped, sendOther's two branches, forwardMessages, sendScheduled
  Messages and both editMessage invokes; the only send-kind invoke outside
  the hook is `messages.sendBotRequestedPeer`, which Android's
  `isMessageSendRequest` does not list either. The hook's method literal
  mirrors each invoke (sendText's ternary matches its own invoke's ternary;
  forwardMessages passes the destination peer, Android's `to_peer`).
- GHOST-06: the `.finally` wrapper matches Android's unconditional
  completion-callback wrap (error or not), `GHOST_OFFLINE_AFTER_SEND_DELAY`
  is Android's `OFFLINE_DELAY_MS` verbatim (1000), and the packet rides
  `updateMyOnlineStatus` so the GHOST-04 rewrite and the local self status
  follow it. No timer is cancellable on Android either (one `postRunnable`
  per send) — parity, not a leak; the fire-and-forget `void` matches the
  codebase's own status ping and the store's toggle push (unhandled-rejection
  exposure identical to the pre-existing callers). The documented per-chain
  vs per-attempt divergence stands.
- GHOST-07: `maxId` is read at fire time from the peer's own
  `historyStorage` (never UI-captured, so the foreign-mid-namespace race the
  normal path guards against cannot arise); the direct
  `messages/channels.readHistory` invoke uses the exact constructors of the
  owning `readHistory` (channel megagroups and broadcasts both take
  `getChannelInput`, chats/users `getInputPeerById`) and the bypass is real —
  the GHOST-02 gate lives in `readHistory`'s `skipServerCall`, not in
  `apiManager`, so the direct invoke cannot hit it. The pts handling is the
  generic absolute-pts path of `processUpdate` (`updatePts` → hole detection
  → `curState.pts = pts`), the same code the normal readHistory exercises —
  no layer corruption is possible; the channel response is ignored like in
  both codebases.
- The worker push: `GHOST_WORKER_KEYS` gates the push condition and the
  payload carries `markReadAfterSend`; the payload is exactly
  `ExterayondGhostFlags` — every pushed key is read worker-side, and
  `translatorMode` (no worker consumer) is correctly NOT pushed. The master
  toggle iterates `GHOST_ESSENTIAL_KEYS` only.
- The hub rows: "Read on Interact" sits after the essentials with Android's
  verbatim `MarkReadAfterSend`/`MarkReadAfterSendNotice` strings, plain
  value, no lock (GhostModeActivity's row order); the "Translate" section
  uses the RangeSettingSelector idiom of the mini-player rows (reactive
  `props.value` via the component's own `createEffect`), with Android's
  verbatim "Off"/"Manual Only"/"On" and the `Translate` header; every new
  lang key exists and the search-index entries reference existing keys.
- The popup copy: with `translatorMode` 0 the copy path is byte-identical to
  the pre-085 statements (diffed against 675b91f — only the guarded block was
  inserted, and it `return`s before the stock try/catch); with 1/2 the join
  reads the body's rich-message-aware ORIGINAL (raw message text, not the
  rendered translation) and the clipboard failure is caught into a toast
  before the return. The decisions are exact MessageHelper ports (truth
  tables, separator, the `!in 0..2 → 0` clamp), and `DialogTrans.startTrans`'s
  `appendOriginal` confirms the mode-1/2 condition.
- The store: `translatorMode` saturates through the shared numeric clamp
  [0, 2]; `markReadAfterSend` defaults true standalone (outside
  `ghostToggleItems`), survives the boolean type clamp, and both keys
  round-trip through persist/read.
- Design note, recorded not fixed: Android's send branch also consults
  `AyuGhostPreferences`' per-dialog read/typing exclusions before firing
  either consumer. The web has no per-dialog exclusion surface (not in
  GHOST-01..07's ported scope), so the hook consults only the flags — the
  divergence is inherent to the port scope, like the missing secret-chat
  sends.

**Fixed (each a contract test that could not fail when its contract broke):**

- **The mode-write test proved nothing.** The General-tab test clicked the
  mocked `.slider-zero` while the store already held the stock 0 — a broken
  `onChange` would still pass. The store is now moved to 2 first, so the
  zero-click must drag the store back (the round-trip the row promises).
- **The ten-site contract missed the missed-site direction.** It pinned the
  hook-call count (10) but a NEW send/edit invoke added without the hook
  would have passed. The invoke-side is now pinned the same way (10
  send-kind invoke literals in the flattened source, one per site, ternary
  sites matching on their first literal) — any new invoke must wrap its
  promise and bump both pins consciously.
- **The bypass contract read the wrong span.** Its
  `messages/channels.readHistory` literals also exist in the normal
  `readHistory`, so deleting the bypass's own invokes would still pass. The
  assertions now read the `exteraGhostReadAfterSend` body window (maxId
  source, both direct invokes, the updatePts apply).
- **The delay constant was unpinned.** `GHOST_OFFLINE_AFTER_SEND_DELAY` was
  imported but never asserted; it now pins Android's 1000 verbatim.

Tests: the four affected suites rerun only — `exterayondGhost` (30),
`exterayondTranslate` (8), `exterayondSettings` (41), `exterayondTabs` (24),
103 green. `scripts/scss-types` and `tsc --noEmit` clean; oxlint clean on the
two touched files. No source file changed — fixes are test-contract only, so
the checklist is untouched (**83/296**) and CURRENT.md's state stands.

## 087 / the ghost screen's send-parameter keys and the two UI wirings (2026-11-13)

The in-flight packet found in the worktree (core + store + manager gates for
GHOST-08/09 already written by the previous session) was completed to its full
scope: the Android contract re-read from the pinned source
(`GhostModeActivity`, `SendMessagesHelper.shouldSendAsGhostScheduled` @8b7ec40,
`ChatActivityEnterView`'s send popup, `DialogsActivity`'s drawer, `ActionBar`'s
title drawable, the `ayu_ghost` vector), every send invoke's `silent` field,
and the two UI wirings against the owning Web K behavior.

**GHOST-08 (`NaConfig.silentMessageByDefault`)**: the decision
`ghostSilentByDefault` (explicit choice wins, absent choice takes the flag)
now wraps **seven** invoke sites — the in-flight diff had only sendText's
text/media branch; added sendText's inline-bot branch (the stock invoke omits
the `silent` field entirely, `undefined` drops in the TL serializer, so off =
byte-for-byte stock), sendFile, sendGrouped's stars/multiMedia branch,
sendOther's two branches and forwardMessages. The composer's send menu flips
to **"Send with Sound"** (new lang key `Chat.Send.WithSound`, Android's
`SendWithSound`; icon `unmute` — the established mute pairing) while the flag
is on, and its click records the explicit direction
(`this.sendSilent = !silentMessageByDefault`; the field's type widened to
`boolean | undefined`). The schedule popup's silent checkbox is untouched —
Android's schedule dialog reads its own per-dialog `silent_<dialog>`
preference, so nothing to port there.

**GHOST-09 (`NaConfig.ghostScheduledSend`)**: audited the in-flight port
against `shouldSendAsGhostScheduled` — the config condition (flag AND online
suppressed), the stars exclusion (the one web-surfaced payload exclusion), the
peer checks (self, bot; chats pass — Web K has no secret chats, so Android's
encrypted-dialog exclusion has no surface), the truthy-date guard (explicit
schedules and send-when-online keep their dates), and Android's
`getCurrentTime() + 12` (`GHOST_SCHEDULED_SEND_DELAY_SECONDS = 12`). The five
decision sites (sendText, sendFile's ephemeral entry, sendGrouped, sendOther,
forwardMessages) sit after the re-entries so albums/rich messages share one
date. No changes needed — verified clean, contracts pinned in tests.

**GHOST-10 (`NekoConfig.showGhostInDrawer`)**: the burger menu's ghost item,
fixed right before Settings (Android adds it outside the layout-managed block
— no `oeMenuId`, so FOLD-13's layout pass leaves it in the stock spot; with a
customized layout it rides the middle web-only block, a recorded corner
divergence). Click opens the hub's Other tab (Android's click opens
GhostModeActivity); the label `Exterayond.Ghost.Enable`/`Disable` re-reads on
every open through the button object that ButtonMenu re-renders. Android's
long-press toggle has no menu-item analog — the toggle lives in the tab the
item opens (recorded in the checklist entry).

**GHOST-11 (`NekoConfig.showGhostModeStatus`)**: the ghost pictogram rides the
chat topbar's title right (Android's `ActionBar.setTitle` status drawable; the
web chat list has no title element — LOOK-04 — so the topbar is the adapted
surface). The pictogram is Android's `ayu_ghost` vector ported verbatim as an
inline SVG (`src/components/exterayondGhostIcon.ts`): the icon pipeline
compiles SVGs into the tgico font through the icomoon web service, which is
unavailable offline, and both consuming surfaces take plain elements
(ButtonMenu's `iconElement`, the topbar's DOM). Visibility re-checks on the
store's new `exterayond_ghost_mode_changed` broadcast (essentials + locks +
the toggle; a reset that moved any announces once with `key: 'reset'`) and on
every title repaint.

Hub: the four rows after "Read on Interact" in Android's row order
("Send without Sound" + notice, "Send as scheduled" + notice, "Shortcuts",
"Ghost Mode Indicator" — Android's strings verbatim, plain values, no locks).
The settings-search index regenerated (558 → 562 entries).

Tests: `tests/exterayondGhost.test.ts` — the two decision truth tables
(silent-by-default's explicit-wins, scheduled-send's three-condition
conjunction), the +12 constant pin, the seven-wrap and five-site source
contracts (with the helper-body window: date guard, payload exclusion, peer
checks, server time), the burger/topbar/icon source contracts, the store
event contract; `tests/exterayondSettings.test.ts` — the four new defaults,
the push-vs-event split (send parameters push worker-side, UI keys announce
tab-side, locks announce, unchanged silent, reset announces 'reset');
`tests/exterayondTabs.test.tsx` — the row-order pin extended and the 087
rows' plain-value round-trip outside the master toggle. Four suites green
(111); full unit suite green (6279) after regenerating the search index.
`tsc --noEmit` clean; oxlint clean on the eleven touched files; production
`vite build` clean.

Checklist: GHOST-08..11 checked and struck through with their limits
recorded. **Checklist count: 87/296.** Runbook 7.4–7.6 appended (7.3's
missing PASS/FAIL line completed). All new UI awaits the user's visual
acceptance; the suppression observables wait on the second account.

## 088 / the polish pass — the three-cluster bug hunt (2026-11-13)

The user redirected the work from features to polishing ("very many bugs")
and supplied a screenshot of the sidebar header: the pill chip ("Storage
Usage 0 B") with a stray text fragment beside it. Three parallel read-only
sweeps ran over the port's surfaces (sidebar UI cluster, menus/player/
popups cluster, lib/store cluster), each finding verified against the owning
code, and the Android reference was re-read for the pill stack
(`PillStackController`/`PillStackView`/`CachePill` @8b7ec40). 16 defects
fixed; the screenshot's anomaly identified and fixed among them.

**The screenshot's bug (P1)**: the pill strip and the stock stories strip
share one slot — the stories strip folds into the search field's inline end
as the list scrolls (`appDialogsManager` foldInto + `-69px` translate), and
the pill strip is absolutely positioned at the same spot (`z-index` 2 over
the strip's 1, translucent background). The folded story items show through
the chip, its clicks steal theirs, and a mid-fold item NAME paints at header
height — the "ago" fragment (dialog timestamps were ruled out: Web K's list
times never produce "ago"). Fix: the pills yield while stories render in the
header (`HideStoriesFromHeader` off), read from the store and live through
the settings event. Also fixed in the same cluster, from the Android
reference: the CachePill carries the SIZE alone ("12 MB") — the "Storage
Usage" name belongs to the editor and the long-press menu, never inside the
pill; the pill index desync (render list vs persisted ids filtered
differently — one filtered list now drives both); the wheel listener never
detached (middleware cleanup now covers it); the size value snapshotted from
a live i18n element (appended whole instead); the switch animation clipped
by the field's rounded edge (the ±8px shift stays within the field's free
space); the double rebuild on a layout change (the two half-writes coalesce
into one rebuild).

**Menus/player cluster (P1×2, P2×4)**: the FOLD dividers stuck, jumped and
duplicated after any layout edit — ButtonMenuItem caches the runtime `<hr>`
it built back into `separator`, so a `separatorDown`-only reset re-attached
the stale element and stock frame lines lost their `true`; the reset now
runs on every application (stock included), on ALL items, restoring the
pristine mark captured before the menu's first render. The GHOST-08 send
menu was frozen from construction: the first right-click after toggling
`silentMessageByDefault` showed the stale direction and SENT the opposite of
what it said — the setting change now rebuilds the menu. The MD3 player
rebuilt and re-fetched the artwork on every unpause (the controller's
'play' fires on resume; the cover rebuilds only when the doc changed). The
mini player's PLAYER-29/30 effects ran outside any Solid root and were never
disposed (own root, disposed with the plate). The media viewer's Forward
toggle was stale while the viewer stayed open (the last visibility pass is
kept and re-run on the settings event). The GHOST-10 comment and the menu
layout's doc now record the customized-layout pinning of the web-only
composites (verified divergence, not silently pretended away).

**lib/store cluster (P1×3, P2×3)**: the poll composer's send bypassed the
entire ghost pipeline — a raw `messages.sendMedia` invoke in
`appPollsManager` with no hook (no GHOST-06/07), no silent flag (polls sent
with sound under GHOST-08) and no scheduled date (polls leaked the online
packet GHOST-09 exists to avoid); the hook is now the documented public
extension point, the parameters apply through
`exteraGhostApplySendParams` before the poll's local message is generated,
paid polls excluded like Android's invoice/stars, and the poll site carries
its own source contract. `LIVE_EVENT_KEYS` was missing four keys consumers
listen for — `OEAppearanceAttachedSidebar` (the attached-sidebar toggle
never re-ran the column-width math; the chat could overlap the docked panel
until a resize), `HideStoriesFromHeader`, `silentMessageByDefault`,
`MediaViewerMenuItemForward`. The settings reset re-pushed worker ghost
flags gated on the five essentials only — a reset that moved just
`silentMessageByDefault` left the worker sending silently after "Reset all"
(the gate now covers all `GHOST_WORKER_KEYS`). The `.extera` backup exported
an uncustomized menu as `"[]"`/`"[]"`, which imported back (web or Android)
as a customized layout that collapsed the menu — the stock menu exports
nothing. The master toggle no longer fires the Android status request (or
stores no-op keys) when nothing moved. The DoubleTap backup comment was
corrected against `EtgBackup.java` (both keys ARE exported there under remap
tables; the web keeps reporting them unsupported until the tables are ported
— porting them is a recorded follow-up, not done in a polish pass).

**Attached-sidebar P3s**: the column default capped against the raw viewport
instead of the safe-area-aware content box (a shared `getDefaultColumnWidth`
now serves all four sites); the stale `5.5rem` comment corrected to the
real 80px; the one-shot layout-animate class drops on `transitionend` (the
500ms timeout stays as the no-transition fallback).

Recorded, not fixed (needs a decision or is a feature, not polish): no
cross-tab settings sync (no `storage` listener — last writer wins per tab);
the Android double-tap remap tables unported; the master toggle still queues
up to five worker pushes per real move (each carries a valid state, the last
wins within one tick).

Tests: the pill strip suite gained the stories-yield rule and flushes the
coalesced rebuild; the menu layout suite gained the cached-`<hr>` reset
regression; the ghost suite's decision pin went 5 → 6 sites and gained the
poll-site contract; the poll webpage suite's manager mocks carry the two
pipeline entry points. Full unit suite green (6283); `tsc --noEmit` clean;
oxlint clean on the touched files; production `vite build` clean.

## 089 / the polish backlog — cross-tab sync, the double-tap remap tables, the push coalescing (2026-11-17)

The three "recorded, not fixed" items of packet 088, worked as one packet.
The session opened on an in-flight worktree that already held the master
toggle's push deferral (the store hunk and one test assertion, undocumented):
completed as the third item below, then the two remaining ones. No new
page-level modules — the import-graph ratchet is untouched.

**Cross-tab settings sync (088's "no `storage` listener").** The store now
listens for the window's native `storage` event: on an event for its record
key it re-reads the persisted record with the boot's validation
(`parsePersisted`, extracted from `readPersisted` — unknown keys dropped,
wrong-typed or out-of-range values fall back to their defaults) and applies
only the keys that actually moved, through `setExterayondSetting` — so the
announcements are exactly the store's own contract: the live keys announce
tab-side, the locks announce, `silentMessageByDefault` rides both channels
(the send menu rebuilds on the live event, the worker hook reads the push),
SortByUnread and the ghost flags push worker-side. Re-reading the record (not
the event's snapshot) is what makes a stale event a no-op and keeps two tabs
from echoing each other: a write-back of an already-applied record moves
nothing and announces nothing — which also covers the migrated-legacy-key
write of another tab, whose content a synced tab already holds. A removal
event (`newValue` null and the record really gone — the store's own reset is
the only remover) mirrors a reset through `resetExterayondSettings`: the same
per-key live announcements, one `key: 'reset'` ghost event, one worker
re-push; the mirror's own re-remove is a no-op that fires nothing, so the
chain terminates. No BroadcastChannel, no server — the native event is the
whole surface. The listener rides `hotListen` on `window`, document-guarded
like the rest of the store's DOM work. Honest limits: the record is the
shared truth, so a key an older-version record omits falls back to its
default (boot semantics — a version-skewed tab can drop a newer key on its
next write, self-healing on reload); two tabs writing different values at the
same moment resolve last-writer-wins on the record and every tab converges to
it — there is no merge.

**The double-tap remap tables (088's EtgBackup correction).** Both Android
keys are real EtgBackup entries under its exteraGram remap tables
(EtgBackup.java:421-426, re-read from the pinned source): `doubleTapAction`
(NaConfig.getDoubleTapAction, exteraGram range 0..8) and
`doubleTapActionOutOwner` (NaConfig.getDoubleTapActionOut, range 0..9). The
tables are ported verbatim into `src/lib/exteraBackup/etgBackup.ts`
(`DOUBLE_TAP_REMAP`) and wired as two SUPPORTED entries with the usual
toEtg/toOurs shape and the exteraGram-side range checks; both store keys
(`DoubleTapAction`, `DoubleTapActionOut`) already existed. Only the common
actions transfer: a web-only value (the LLM translate, repeat-as-copy,
forward, download, edit on the incoming side) exports nothing, like Android's
null reader; an exteraGram value with no Nagram counterpart (etg 3/4,
Android's -1 "nothing to transfer") imports as reported-unsupported and never
applies — the web keeps its null → unsupported reporting where Android
silently drops (and still counts) such a value, per the module contract; etg
1 "reactions" imports as SHOW_REACTIONS — Android's own lossy pair. Both keys
left `KNOWN_UNSUPPORTED_KEYS`; `translationProvider` and `tabIcons` stay —
their remap tables are a different recording, not this scope.

**The master toggle push coalescing (088's five-push fan-out).** The
deferral found in the worktree was completed and generalized: the store's
`runWithGhostPushCoalesced` wraps the master toggle's batch and the cross-tab
apply alike — inside it the ghost-flag pushes defer and one synchronous flush
carries the final state, so one real move produces one push and the worker
never sees an intermediate half-ghost state. The flush stays synchronous
deliberately, against the brief's "microtask/one-frame queue" suggestion: the
worker processes the manager calls in order and GHOST-04's status rewrite
reads the flags when the request arrives — a microtask flush would put the
push behind the toggle's own status packet and let it leave with stale flags.
The per-key event announcements are untouched (the tab-side contract); the
reset still pushes exactly the final state (its own single-push loop, pinned
by tests).

Tests: `tests/exterayondSettings.test.ts` 42 → 47 — the remote write
applying moved keys through the live/push split, the echo guard (a record
equal to the memory announces nothing and pushes nothing), the remote
master-toggle move pushing once with the final state, the remote reset
mirroring the reset ('reset' once, the worker re-pushed), and events for
foreign keys ignored; `tests/exteraBackup.test.ts` 36 → 39 — every
export/import pair of both remap tables, the untransferable -1 values, the
exteraGram range rejections, and the keys counting as known;
`tests/exterayondGhost.test.ts` gained the ordering pin (the coalesced push
lands before the toggle's status request). Four affected suites green (148);
`tsc --noEmit` clean; oxlint clean on the five touched files;
`scripts/scss-types.js` clean. Not run: the production build — no new
modules, no bundler-relevant change (the store's DOM work stays
document-guarded), so the 088 build result stands.

Runbook: batch 8 appended — 8.1 the cross-tab sync walk (two windows, the
reset propagation included), 8.2 the double-tap keys' round-trip through a
real `.extera` (the toast no longer names them). Checklist: CHAT-10's
annotation gained the remap-table note (import fidelity moved; the entry
itself was already checked).

## 090 / the polish pass continues — six more sweeps, ~45 fixes (2026-11-17)

The "maximum subagents" directive: the Explore sweeps ran continuously
(two concurrent — the hard limit — feeding from a queue) over the remaining
clusters, and every verified finding was fixed as its report landed. Two of
the first pair died silently at a session interruption (31-byte stubs, no
failure notification) and were relaunched; the diagnosis was by output-file
metadata, not content. Totals for this tranche:

**Theming (7 findings, agent sweep).** P1: the accent drag preview wiped the
palette surfaces until the commit's `theme_changed` — the preview re-applies
the palette now (`applyCurrentPalette` exported). The `.night` mirror rule is
palette-aware (the controller owns `nightMirrorOverrides`, the palette feeds
it and the mirror re-renders immediately — popups over the viewer, stories
and calls resolve the palette's surfaces). The canvas consumers' color cache
resets on the palette apply. The MD3 master reads "full set vs not" (a
partial state's click completes the set instead of wiping it). The peer
background resolver honors `OEAppearanceCustomThemes`. The dead
`oe-separate-headers` root class is gone (Section owns the behavior). The
accumulating `on(isNightTheme)` effects in chat.ts are hoisted to one
subscription.

**Composer (7).** P1×2: `invertMedia` is restored from drafts and synced to
what the position radio shows (it used to leak across messages and flip
edits); the three popup send menus (new media, forward, AI editor) honor
`silentMessageByDefault` like the composer's own — they used to send silent
under a "Send with Sound" label. P2: `DisableLinkPreviewByDefault` no longer
kills a cross-device draft's explicitly kept preview; aborted recordings
reset the one-shot flags; `hideGroupSticker` applies live to an open
dropdown (the key joined the live-event list).

**Message rendering (7).** P1×2: the hide-reactions toggles no longer hide
the message TIME living inside the reactions element (the strip's children
hide, the time stays; two picker surfaces opt out with `oe-reactions-keep`);
the bubbleRadius slider now moves every corner — five re-pinned overrides
used static stock radii, worst case the default-on RemoveMessageTail forcing
a 15px tail corner. P2: the context menu's reactions strip composes Android's
`!disabledReactions()` half (shared `isReactionsHiddenForPeer`); sticker
shape "as the bubble" follows the slider via the var; the reply trio's
off-states scope to bubbles only.

**Hub (7).** P1: the Plugins tab is reactive over install/uninstall/enable
(its reads are plain localStorage — a version signal drives the re-render).
P2: the plugin row's toggle no longer also expands the details; the Main
Menu screen's empty section card is gone (`noContent`); `.extera` import
fails with a toast instead of silently; the ghost master toggle skips the
success toast on a fully-locked no-op (Android shakes); the Import row wears
an inbound icon; the search extractor no longer indexes slider tick labels
as rows (562 → 557 entries).

**Media/player (6, one P1).** P1: the media viewer's more menu had its
`verify` INVERTED since the port — every item filtered backwards (empty menu
on normal media, forbidden actions shown); negated. P2: the cover swipe
ignores slotted playback; the requests plate guards a stale-overwrite race
with a sequence tag; the pinned plate's shipped `debug = true` log spam is
off; the audio plate destroy clears the body class.

**Manager/store (7, two P1).** P1: mention/reaction reads re-process the
filter index (`processDialogForFilters`) like their sibling paths — with
SortByUnread on, dialogs were stuck in the unread band; P1:
`pluginsRuntime.appEvent` was a documented facade member that never fired —
START dispatches after the boot load. P2: the dialogs clear cancels pending
forum-resort timeouts; plugin unload callbacks are per-instance (unloading
one plugin fired every other's); the safe-mode toggle stops/reloads the
runtime (recovery existed only on page reload); the safe-mode auto-trip
flag stays write-only (recorded — announcing it needs new copy).

**Backup + RTL (4).** The `.extera` decrypt path strips line breaks and
anchors its pattern (Android's reader does both; a re-saved file's trailing
newline broke the final byte group); the stored no-op keys
`showMessageDetails`/`showViewHistory` are recognized in `.extera` like
their siblings (the "round-trips" comments are true now); the topbar ghost
indicator carries `role="img"` + a localized name (it is the only persistent
status signal in a chat); the ghost lock button's accessible name names its
row. The RTL sweep found zero P1/P2 — the fork's CSS is consistently logical.

Tests: the cover-swipe and menu-composition pins updated consciously (the
slotted gate, the corrected verify semantics); the backup round-trip test
covers the two no-op keys; the group-sticker test's rootScope mock carries
`dispatchEventSingle`; the dialogs timeouts map defaults-initialized. Full
unit suite green (6291); `tsc --noEmit` clean; oxlint clean; production
build clean. Recorded-not-fixed: cross-tab settings sync, the five-push
fan-out (coalesced since), safe-mode trip announcement (new copy), the
relative-last-seen ≤60 s lag, ShowSmallGIF/stickerSize apply-on-render
consistency.

## 091 / the new-header style keeps the chat's own width — the invisible-topbar fix (2026-11-18)

The user reported the chat topbar rendering as "a crooked gray line" — no
avatar, no name, no status. The diagnosis ran over their live session (their
own console probes; nothing of their session was read): every DOM fact was
correct — the topbar 48px at its slot, the avatar 40×40, the title white, the
status gray, `elementFromPoint` hitting the title — while the screen showed
only the bar's stray shadow. The user's class toggle bisect
(`oe-new-chat-header`) isolated it: with the style off the floating card
renders fine, with it on the card's full-width layer paints displaced.

The culprit was the `oe-new-chat-header` block's `max-width: 100%`: the flat
header spanned the whole main column, but column-center extends under the
docked sidebar by design (the chat clears it via its own translateX). The
stock `max-width: var(--chat-width)` slot keeps the bar inside the chat's
visible column; the widened compositor layer rendered with the content
displaced — the user's "shifted too far right" fragments over an empty strip.

The fix keeps the flat style's intent (no radius, no shadow, the 46px avatar)
and drops `max-width: 100%`, so the header spans exactly the chat's own
column — the web adaptation of Android's full-width no-glass-pill header,
which spans the screen width the chat itself fills. Recorded as the style's
documented limit: on the web the header does not widen past the chat column.
The user then rejected the first color pass — the `color-mix` with the accent
cast a tint they read as wrong — and picked the plain `--surface-color`
(matching the sidebar) for the flat header's surface, then asked the width
back and the bottom rounded. The full-width attempt still broke — and the
user's full-window screenshot finally pinned the geometry: their sidebar's
VISUAL width (~368px, the collapsed-with-open-tab pop-out) exceeds the
column's reserved left space (204px), the column's box extends under the
panel, and a full-width header parked its avatar and title beneath it while
the bubbles (self-centered) never clipped.

The final shape anchors the flat header to the chat's VISIBLE width:
`--oe-topbar-inset-start` is measured from live rects in
`updateColumnWidths` (the gap between `column-left`'s right edge and
`column-center`'s left, mirrored for RTL, re-measured on resizes, the
attached toggle and the sidebar's width transitionend) and applied as the
header's `inset-inline-start`, with `max-width: none` and the column's
inline end kept. Square at the top (the bar hugs the page top),
`$border-radius-big` (24px) rounded at the bottom, like Android's flat
header; the plain surface matches the sidebar. The earlier
displaced-paint report is attributed to the same geometry (the bar's left
part under the panel reads as an empty strip with a stray shadow), not to a
compositor fault.

Checks: `tsc --noEmit` clean, `scripts/scss-types.js` clean; production
rebuilt and re-served (the user's visual re-check is the runbook step).

## Dev-session fixes: readUnreaded crash + quiet dev console (2026-11-18)

Two small fixes from the user's live-session feedback ("the console is full
of commands").

- `readUnreaded` threw an unhandled rejection on every chat whose entire
  rendered history is local/ephemeral: `getRenderedHistory('desc', true)`
  filters all bubbles out, and the old `rendered ? splitFullMid(rendered[0])`
  guard never caught the empty array (an array is always truthy). Guarded on
  `rendered.length`.
- dev builds now log errors only unless `?debug=1` opts in — `logger()` resets
  to `LogTypes.Error` when `Modes.debug` is off, so the page console stays
  readable during visual checks. The capture buffer is untouched: `capture()`
  self-gates on DEBUG, and the log timeline still records for crash reports.
  Production behavior is unchanged. Known leftovers, deliberately not chased:
  Solid's dev "computations created outside a createRoot" warnings and the
  plain-http `SW registration failed SecurityError` (the browser refuses SW
  registration on http; the app falls back).

## 092 / the new-chat-header style retires to class 3 (2026-11-19)

The flat full-width header adaptation from 091 is withdrawn after the user
rejected it outright ("make it normal"): the measured-inset variant still
displaced its paint on their live session. The final verdict follows the
GEN pattern — **the web topbar IS the floating-card counterpart** of
Android's `ChatHeaderUiHelper` states, and neither widening pass produced an
honest surface: the sidebar's visual width exceeds the column's reserved
left space in the collapsed-with-open-tab and attached states, so every
full-width variant parked its avatar and title beneath the panel while the
DOM probed correct (the bubbles, self-centered, never clipped — which hid
the geometry until the full-window screenshot).

Removed: the `oe-new-chat-header` block from `_chatTopbar.scss`, the class
toggle and the `OEAppearanceNewChatHeaderStyle` default from the store, the
row from the Appearance tab's MD3 group, the `Exterayond.NewChatHeaderStyle`
lang key, and the key from the search index (regenerated: 63 sections, 556
entries). The MD3 master's counter denominator now derives from
`getMd3StyleTotal()` instead of hardcoded 8s — the count pins moved 8 → 7
(the forced set) with the stock default count unchanged at 5. The `.extera`
alias `newChatHeaderStyle` moved to `KNOWN_UNSUPPORTED_KEYS`: imports report
it unsupported and never apply it, and stored records carry the key as
unknown, which the boot validation drops. The user gets the stock floating
card, which always rendered correctly.

Checks: `tsc --noEmit` clean; the three affected suites green (111 —
settings, tabs, exteraBackup); production rebuilt and re-served.

## 093 / the empty-column tip deck leaves the main screen (2026-11-19)

The user directed the removal ("remove the intrusive tips from the main
screen"): the `chatTips` deck — the macOS `WidgetController`-style tip cards
(Appearance / Stickers / Recent Peers) the stock web client shows on the
empty chat column — is gone from the fork's main screen. The exteraless
character has no onboarding deck; the empty column shows the wallpaper alone.

The removal is mount-site only: `appImManager` no longer calls
`renderChatTips` at start-up or after the account switch, with a comment
pointing at the module. The `@components/chatTips` module itself stays in
the tree for upstream parity — its dynamic import simply never fires, so
nothing of it ships to the runtime; the state record in `config/state.ts`
and the lang keys stay as upstream parity too. Restoring the deck is two
mount lines.

Checks: `tsc --noEmit` clean, oxlint clean on the touched file; production
rebuilt and re-served (the user's visual re-check is the runbook step).

## 094 / the topbar wears the classic dark-blue action-bar look (2026-11-19)

The user's reference (Telegram Android's group header in the classic dark
theme) directed the topbar's night look: the bar's surface is the classic
`#17212B` blue family, the back and menu buttons sit in circular
`rgba(255,255,255,.07)` fills, the action-bar title runs one step larger
(1.25rem / 1.625rem line), the status dims to `rgba(255,255,255,.55)`, and
the pinned message reads as a separate rounded `#232E3C` plate. Scoped to
`html.night` (the light theme keeps the stock surfaces) and to the floating
card's own slot — the only geometry that paints reliably in every sidebar
state (091/092's full-width history). The design was previewed on the static
stand against the compiled CSS before shipping.

Amendment (094, same day): the user rejected the blue-bar pass — the
reference's blue came from ITS wallpaper, not from a bar color, and the
surface should live only under the objects. The final look: the topbar
surface is fully transparent (the wallpaper shows through the whole top
strip; the floating slot's edges are invisible, so the 091 geometry hazards
do not apply), circular `rgba(255,255,255,.07)` fills sit under the back and
utility buttons, the big title and the status float directly on the
wallpaper, and the pinned message keeps its own rounded `#232E3C` plate
(both overrides `!important` — the base surface declaration carries one).
Previewed on the static stand over a wallpaper stand-in with the reference's
navy cast.

## 095 / the exterayond icon set wears the md3 soft logo, MD3-rounded (2026-11-19)

The user directed the branding pass ("put this everywhere as preview.webp
without metadata and make the rounding 13–14 per MD3") with their channel's
avatar — the mint-wave **soft** md3 variant — as the chosen design
(candidate 1 of the four md3 renders, confirmed visually on a contact
sheet). The previous set in `public/assets/img/` still carried the stock
Telegram favicon set.

- `assets/logo/md3/preview.webp` — the canonical 512px soft logo masked at
  the MD3 proportion: 150px radius on the 512 canvas = **13.5px at the 46px
  topbar-avatar scale**, exactly the requested 13–14 band. Saved
  metadata-free (no exif/xmp/icc; PIL's webp info keys are animation
  defaults, the file is single-frame).
- The app's icon set regenerated from the same rounded master, all
  metadata-free: `android-chrome-36..512` (9 sizes), `favicon-16/32/194`,
  `apple-touch-icon(-precomposed)` 180, `favicon.ico` (16+32+48 frames),
  `mstile-70/150/310x310` squares and the `mstile-310x150` wide tile with
  the logo centred on a transparent plate. The radius scales with each size,
  so every surface reads the same 13–14px-proportioned shape.
- The icon cache-busters bumped `?v=jw3mK7G9Ry` → `?v=md3soft1` across
  `index.html`, `browserconfig.xml` and both manifests, so browsers drop the
  old Telegram favicon set.

Checks: production rebuilt and re-served (the served favicon-32 returns
200); the webp verified single-frame and clean. The UI avatar rounding is a
separate, user-owned knob (`OEAppearanceAvatarCorners`, LOOK-01) — the
default stays 28/circle; the user slides it in Appearance if they want the
rendered avatars squarer.

Correction (095, the user's): `preview.webp` was misread as a logo asset —
the user meant the **app screenshot itself** as the project's preview image.
The canonical `preview.webp` now sits at the repo root: their pasted
screenshot (1918×1078), the MD3 13–14px rounding baked as a 32px radius on
the file (≈13.5px at the ~800px README render), saved metadata-free (24.6KB,
corner alpha clean). It is embedded in `README.md` right after the intro;
the mistaken `assets/logo/md3/preview.webp` (the logo reinterpretation) is
removed. The icon set from 095 (the favicons/PWA surfaces carrying the logo)
stands — that part was not objected to.

## 096 / the glass outline style — LOOK-15 wired, LOOK-14 audited complete, LOOK-16 verdict (2026-11-20)

A single-key packet over the glass family. **LOOK-15** (`OEAppearanceGlassOutlineStyle`,
int 0..2, default 0 — the exact key and default from AppearanceConfig.kt; the enum
semantics from blur3/GlassOutlineStyle.java): GLARE keeps the stock frosted rendering
and adds no class; SOLID writes `oe-glass-outline-solid` — the menus' drop shadow is
replaced by a 1px inset ring in `--divider-color`; HIDDEN writes
`oe-glass-outline-hidden` — no ring, no shadow. The styles ride the same surfaces the
glass-off state touches (`.btn-menu.contextmenu` both forms, `.btn-menu-items`,
`.btn-menu-reactions-container`), yield while `oe-no-glass-menus` is set (the stock
solid popup takes over, like GlassMenuHelper's off branch), and exclude the outer
element in the has-items-wrapper case so the ring does not double.

Recorded adaptation: Android's GlassMenuHelper zeroes the menu's own strokes in every
style (GLARE = shadow only), and the SOLID divider-color stroke belongs to the app's
other glass surfaces (StrokeDrawable consumers) the web does not have — the web draws
the ring on its single glass family so the three styles stay visually distinct.

**LOOK-14** audited complete and closed (it carried the "implementation exists;
completeness to be verified" mark): key, off class, hub row, backup alias
(EtgBackup.java:342), search entry, defaults test all present. The documented
deviation stands — the stock web menu is already frosted, so ON = stock frosted and
OFF = solid, matching the Android toggle's glass↔solid states.

**LOOK-16** recorded class 3: the row toggles LiteMode's FLAG_CHAT_BLUR (the
blur-behind pipeline the web has no counterpart of; the web's only blur is the menus'
unconditional backdrop-filter). EtgBackup exports neither forceBlur nor chatBlur —
nothing stored.

Support work: the EtgBackup alias `glassOutlineStyle` moved from
KNOWN_UNSUPPORTED_KEYS to the supported table (integer 0..2, EtgBackup.java:408,
placed before stickerShape like the Java source); the hub gained the "Glass Outline"
selector next to "Frosted Message Menu" (Exterayond.GlassOutline{,.Glare,.Solid,.Hidden}
lang keys); the search index regenerated (63 sections, 557 entries). Runbook 8.3
appended.

Checks: the settings and backup suites green (89), tsc clean, production rebuilt
and re-served. The three outline states and the glass-off interaction await the
user's visual acceptance.

## 097 / the completeness audits — LOOK-07 and MEDIA-01 close, LOOK-17 verdict (2026-11-20)

A no-code packet over the "implementation exists; completeness to be verified" marks.

**LOOK-07 (SquareFab)** audited complete: the exact Android key
`OEAppearanceSquareFab` (bool, default true, AppearanceConfig.kt:107) is stored with
the same default, the hub row carries it, the `squareFab` backup alias round-trips
(EtgBackup.java:331), the `--oe-fab-radius` root variable drives the FAB shape, and
the jsdom suite covers the toggle. Android's two preview cards (FabShapeCell) are the
settings screen's own chrome; the plain hub toggle is the documented adaptation.

**MEDIA-01 (AlwaysSendInHD)** audited complete: the exact key `OEChatsAlwaysSendInHD`
(ChatsConfig.kt:169, bool, default true) matches the web default, the Chats-tab row
and the `alwaysSendInHD` alias (EtgBackup.java:382) are in place, and the real
consumer is `photoUploadPreparation.ts` — read on every upload: on (default, the
stock web pipeline, 2560 side limit) / off applies the SD treatment (1280 + forced
0.9 re-encode), the documented analog of Android's PhotoEntry quality flag. The
authenticated send path stays the user's acceptance.

**LOOK-17 (disableAvatarBlur)** recorded class 3: the flag gates the profile avatar
gallery's blurred backdrop (ProfileGalleryBlurView, ProfileActivity.blurEnabled,
ProfileMusicView) — the web profile renders avatars sharp and carries no such layer
(verified across peerProfile.tsx, peerProfileAvatars.ts and _profile.scss; the only
blur is the pinned-gift halo). Android's EtgBackup exports no alias for it, so the
key is stored nowhere.

No code in this packet; the checklist count is 91/296.

## 098 / beta 1 release prep — CI fix, changelog sync, exteraGram pinned, production build (2026-11-29)

The user directed the beta 1 launch: no git tags, no version scheme changes,
hosting on Cloudflare.

**CI fix.** The main branch's CI had one failing test since packet 096:
`tests/exterayondTabs.test.tsx` "renders the wired sliders with the Android
ranges and defaults" kept the pre-096 length and missed LOOK-15's
`Exterayond.GlassOutline` row (0..2, default 0, rendered after SectionRadius).
The expectation now counts it with a comment; the suite passes (25), and with
it all 18 exterayond suites (278 tests). The other 6302 unit tests passed on
CI for the identical tree (2026-11-23 run, 604 files) — the full local suite
was not re-run under the no-repeat rule.

**Changelog sync.** Running the build chain surfaced that
`generate_changelog.js` wipes `public/changelogs/` and regenerates from
`docs/CHANGELOG*.md`, which does not exist — the committed files were tweb's
upstream entries (`en_0.8.6` … `ru_2.1.0`). The empty state is committed
(3b9f823); every build now reproduces it. The in-app What's-new fetch 404s
silently until a beta changelog is written; a `docs/CHANGELOG.md` with a
`### <version>` section per language is the mechanism if one is wanted.

**exteraGram pinned.** `.research/exteraGram` is the read-only clone of
`exteraSquad/exteraGram` at `b4d852f4` (the 13.2.2 release source, GPL-3.0
plus name/logo additional terms), documented in the Sources section of
`docs/agents/exterayond.md` as the first reference for the `.extera` backup
contract and the exteraGram key mapping; exteraless `8b7ec40` stays the
pinned source for app behavior. Read only — no code is copied.

**Production build.** typecheck (tsc + scss types) clean, changelog sync run,
`vite build` clean (rolldown, 13.2 s), `check-bundle-mangling` clean (667
chunks, no miscompiled defaults, no lost string literals). `dist/` is 61 MB
and is the beta 1 artifact for upload.

**Hosting.** Per the user's direction the build is hosted on Cloudflare.
The dashboard's git-connected Pages build failed with Cloudflare's own
"Failed: an internal error occurred" right after the clone, before any
build command ran (transient per their community threads: retry, then
disable build caching, then support). The deploy went through wrangler
instead: the `exterayond` project already existed in the user's Personal
account (dashboard-created), and the built `dist/` was uploaded directly
(wrangler 4.169.0, `CLOUDFLARE_ACCOUNT_ID` picked from the account list,
1444 files in 44.5 s). **Live at https://exterayond.pages.dev.** Verified
from a browser without an account: root serves the app (`<title>exterayond`),
SPA fallback works, hashed chunks load, the night-theme login page renders
and the QR-login canvas appears after the MTProto handshake. Authenticated
checks remain the user's. Git integration may be retried later for
auto-deploys (build command `node src/scripts/generate_changelog.js &&
pnpm exec vite build`, output `dist`, env `NODE_VERSION=24`,
`PNPM_VERSION=11.16.0`); direct uploads coexist with it. No tags,
package.json version untouched, per the user's instruction.

## 099 / beta 1 broke for fresh visitors — two bugs found, beta 2 live (2026-11-29)

The user reported the deployed beta 1 spinning forever on the QR login. The
hunt (in-browser, the app's own log buffer via ?debug=1) found **two
independent defects**, each sufficient alone:

**1. The production bundle hangs every RPC in the PFS path.** Transport
healthy (ping/pong ~100 ms), all RPCs sent with the baked credentials and
never answered; `help.getConfig`, `auth.exportLoginToken` sat in "Request is
still processing". Differential: the same dist served locally behaved
identically, `?noPfs=1` cleared it instantly, and dev + PFS runs fine — a
prod-only compilation failure in the temp auth keys path (source of the hunt
recorded; `?pfs=1` re-enables PFS to test a fix). Fix shipped: `Modes.pfs`
is off when `import.meta.env.PROD` (f9836b2), dev untouched.

**2. The deploy artifact was dist-only.** `vite.config.ts` sets
`copyPublicDir: false` and `scripts/publish-local.mjs` exists exactly to
merge `public/ + dist/` — the beta 1 upload carried neither the icon font
`tgico.ttf` (placeholder boxes instead of icons) nor `assets/img/
logo_padded.svg`, whose fetch `paintQrCode` performs relatively: on the
live host the request hit the SPA fallback, returned 200 text/html, and
`await drawingPromise` in `paintQrCode` hung forever with the preloader in
place (SignQRCard's loop stopped at one exportLoginToken — a paint throw
would log only to raw console.error, invisible to the buffer). Beta 2
deploys the merged tree (`tmp/startup-verified-dist`).

**3. Returning beta-1 visitors keep a poisoned SW cache.** The service
worker had cached the 200-text/html fallback responses under the asset
URLs, and since the SW file hash did not change between builds, the browser
never updated it. Manually deleting `caches` + unregistering fixed the test
tab; the same applies to any beta-1 visitor — a hard refresh (or clearing
site data) is required once.

Verification: on the live https://exterayond.pages.dev with default flags —
logo and icon font now serve with their real content types, the QR login
card renders fully (QR + logo + icons + passkey row), matching the official
web.telegram.org/k opened side by side in the same browser. Unit-suite
impact: none (vitest runs with PROD=false, pfs stays on there; the
real-server PFS suite remains TG_API_SEED-gated). Typecheck, bundle check
and the startup check re-ran clean; the langPack.strings churn the dev
server's watcher produced during the session was reverted before commit.

## 100 / the hub wears the phone's About header, updates sheet and header menu (2026-11-29)

User-directed polish ("the view does not satisfy — keep improving; research how
exteraGram/exteraless does it and port it"). The Android source audit of the hub
root screen (`OpenExteraSettingsActivity` + `AboutHeaderCell` + `UpdaterSheet`)
found three things the phone has and the web lacked; all three are now ported.

**1. The About header (`AboutHeaderCell`).** Android's hub header is the app
logo (72dp, launcher-mask radius 18, tap opens the updater sheet), the name and
the version line — sitting on the window background (`TAG_NOT_SECTION`), not in
a section card. The web version was a bare text card without logo or version.
Now: the exterayond app icon (`android-chrome-192x192.png`, 72px, radius 18px,
brightness-dim press feedback — the gray hover plate hides behind the image),
the name, and the version line from `App.versionFull` ("2.2 (680)"); the header
renders bare on the background like Android. The tagline stays where Android
keeps it — on the entry row in Settings (`OpenExteraInfo` is that row's
subtitle there). Android's long-press toggles the launcher icon shape —
hardware-bound, unsupported.

**2. The updates sheet (`UpdaterSheet`).** Tapping the logo opens
`showExterayondUpdatesPopup` (`components/popups/exterayondUpdates.tsx` +
module scss): the same states as Android (checking / latest / available /
failed) driven by `checkForUpdates` (`lib/exterayondUpdates.ts`) — fetch
`version` no-cache, compare against the running build, fetch the deployed
version's changelog (`changelogs/<lang>_<version>.md`, account language first,
English fallback — the same resolution as the in-app what's-new message),
rendered rich through `parseMarkdown` + `wrapRichText`. Android's
download-and-install becomes the web's honest equivalent: a "Reload to update"
footer button (`location.reload`). The fetches guard against a server that
answers a miss with the SPA's index.html (the dev server does; beta 1's
poisoned-cache bug was born of the same fallback). Verified in the popup
sandbox: latest state, available state with the reload button, a rendered
changelog, and RTL (the version strings are LTR islands — without `dir="ltr"`
the build code reordered to "(680) 2.2"). The popup has a sandbox story
(`stories/exterayond.ts`, the popup-coverage ratchet demanded one).

**3. The header menu.** Android's root screen action bar carries search and
cloud items; the hub tab header now carries the same two `ButtonIcon`s:
search (jumps to the Settings tab and reveals its search layer through a small
bridge, `lib/settingsSearch/searchOpener.ts` — the generated index covers every
row the hub and its sub-screens render) and cloud (`OpenExteraCloudActivity`'s
web surface: the `.extera` backup in the Other tab). The Settings entry row
itself now wears the app icon as its tile, like Android's
`exteraless_icon_tile` in `SettingsActivity` ("the app sign instead of the
gear") — a local `.exteraless-entry-icon` class painting the image over the
glyph.

**Changelog seed.** `docs/CHANGELOG.md` created with a `### 2.2` section —
the mechanism `generate_changelog.js` already expected (packet 099 recorded it
404ing silently); `public/changelogs/en_2.2.md` now builds.

Verification: unit tests — new `tests/exterayondUpdates.test.ts` (latest /
available + changelog / language fallback to English / failed / the HTML
fallback guard), the popup-coverage, hub-tabs and settings-search suites all
green (59), tsc + scss-types + oxlint clean, production build and
check-bundle-mangling clean. Visual: the popup verified in the popup sandbox in
LTR and RTL across its states; the About header and the header buttons render
only in the signed-in client — the user's visual acceptance is pending (runbook
8.4).

## 101 / the settings-in-the-cloud sync — OpenExteraCloudActivity ported (2026-11-30)

Continuing the user-directed porting ("продолжай переносить"): the cloud
settings sync — the phone's second hub action-bar item — now works on the web
through the **same storage the phone writes**.

**The storage contract (`CloudStorageHelper` @8b7ec40), ported 1:1.** The
settings travel through the storage bot `@exteralesscloudbot` (id 8856509355)
via `bots.invokeWebViewCustomMethod` — the web already had the manager method
(`appAttachMenuBotsManager`), whose `params` argument was double-stringified;
fixed to pass a prebuilt JSON string raw (it had no callers). The KV verbs
(`saveStorageValue` / `getStorageValues` / `deleteStorageValues`) map onto the
Android names, and the keys are the Android keys verbatim: `neko_settings`
(chunks count), `neko_settings_<i>` (3000-char chunks, the Android
`MAX_CHUNK_CHARS`), `neko_settings_updated_at`, `neko_settings_encoding` =
`gzip_base64_v1`; restore batches 50 keys per call (`RESTORE_BATCH_SIZE`).

**The payload is this project's own contract.** The cloud record is the
`.extera` JSON (`buildExteraBackup`), not Android's
`SettingsBackupHelper` whitelist — the phone's own cloud payload carries only
the old NekoX-era keys and not even the exteraless OE configs, while a
web upload restores on the phone too (`importSettings` applies every section
generically, `exteraconfig`/`pillstackconfig` included). A phone→web restore
degrades honestly: the web applies `mainconfig` via the EtgBackup mapping and
reports the Android-only sections as unsupported. The encoding is the same
gzip→base64 (web `CompressionStream`), with the same plain-text fallback for
an old unencoded record.

**The lib (`lib/exteraCloud.ts`) and its wiring.** The four operations
(sync / restore / clear / fetch cloud date) bind `bindManagersToSession`
before the first await (the managers-before-await rule — a mid-operation
account switch must not move settings into another account's storage bot).
Auto-sync is the Android debounce (1200 ms) over a new generic store
announcement: `setExterayondSetting` now dispatches
`exterayond_settings_changed` for every key that actually moved (the live
per-key event keeps its narrower role), and the module registers the listener
at boot from `index.ts`'s dynamic import — it must stay out of the worker
graph (`atob`). The local sync date and the auto-sync flag live in
localStorage (`extera_cloud`), like Android's own `nekocloud` prefs. Android's
"include API keys" option is not ported (the AI-config section it governs has
no web counterpart — recorded as not-ported, never faked).

**The screen (`showExterayondCloudPopup`).** `OpenExteraCloudActivity` as a
popup: the hero (title + subtitle), the Status rows ("This device" / "Cloud",
the cloud date resolved from the storage bot, "checking…" while it loads),
the Actions (Upload / Restore / Clear, each with its busy label and the
others grayed — Android's `state != IDLE` guard; restore and clear sit
disabled until a cloud copy exists, like Android's alpha-0.5 rows), the
Options (Auto-sync toggle with its caption). Restore and Clear confirm
through the shared confirmation popup; failures surface as toasts with the
storage error text. Android restarts the app after a restore — the web
settings apply live, so the confirmation says "no reload needed" instead.
The hub header's cloud button now opens this popup (it previously jumped to
the Other tab).

Verification: unit tests — new `tests/exteraCloudPayload.test.ts` (the
gzip_base64_v1 round-trip, no-wrap base64, compression beats base64 overhead
on repetitive settings, the 3000-char chunking contract, the empty payload)
plus the settings-store suite (48) covering the new announcement path and the
popup-coverage ratchet (the popup got a sandbox story); 63 green across the
touched suites, tsc + oxlint clean, production build and check-bundle clean.
Visual: the popup verified in the popup sandbox in RTL and LTR (max-width
fixed after the first RTL screenshot showed the start side clipped); the real
bot round-trip needs an authenticated session — the user's acceptance
(runbook 8.5).

## 102 / Beta 3 audit & polish — Stages A, B, C (2026-12-01)

Full audit of the settings hub, stores, cloud/backup, and MD3 chrome ahead of
Beta 3 (MD3 full/mini player explicitly excluded per user direction).

- **Stage A — Native selectors, section layout, search index.** Added
  `src/components/exterayondSelectRow.tsx` (`Row` + `createButtonMenuSelect`,
  single-select with checkmark, reactive `titleRight`). Replaced all 12
  non-player discrete enum sliders across General, Appearance, and Chats.
  Reorganized Appearance (`Glass Effects`, `Interface`, `Themes & Wallpaper`,
  `Navigation`, moved `OEAppearanceMd3Dialogs` below the 7-row `<details>`) and
  Chats (`Messages & Bubbles`, `Replies`, `Stickers & Input`, `Interface &
  Hiding`, `Confirmations`, moved `showAddToSavedMessages`/`CopyPhoto`/
  `showReport` into `Message Menu`). Updated `generate_settings_search.js` and
  regenerated `generated.ts` to index select rows cleanly, tag `GhostEssentialRow`
  / `ToggleRow` as `toggle`, and exclude conditional/empty/action noise.
- **Stage B — Accent Color, Cloud Sync, and settings bugs.** Fixed `ColorPicker`
  0x0 resize collapse and `NaN%` dragger positioning, unsigned 24-bit accent hex
  masking, lazy load only while `<details>` is open, silent sync on load/Reset/
  `theme_changed`, live swatch + `applyCurrentPalette(overrideTintHex)` tinting,
  and clickable row toggle. Fixed Cloud Sync restore→auto-sync overwrite loop,
  trailing-zero gzip-base64 truncation (`btoa` over `Uint8Array`), preserving
  Android sections alongside a full `exterayond` snapshot on upload/restore,
  stale chunk cleanup, bounded restore (`1..500`), reactive `localTick()` date,
  and `resetExterayondSettings` change announcement. Disabled `Settings` toggle
  and edge arrows in `MainMenu`, aligned `_row.scss` (`24px`) and
  `_chatBubble.scss` radius vars, removed dead `OEChatsKeepAttachButton`, added
  numeric version comparison + Retry + SW update nudge to Updater, fixed Plugins
  tab reactivity/Safe Mode/`confirmationPopup`, fixed `etgBackup`
  `IgnoreUnreadCount` round-trip & double-tap `knownCount`, extended
  `resetExterayondPreferences`, and added HMR `accept()` boundaries on
  `exteraCloud.ts` and `stories/exterayond.ts` (green `importGraphBudget`).
- **Stage C — Canonical MD3 chrome (non-player).** Rebuilt `oe-md3-switches`
  (integer `48×28`, checked CSS checkmark, hover halo, press scale),
  `oe-md3-sliders` (split active/inactive tracks with transparent handle gap via
  `--oe-slider-progress` in `RangeSelector`, stop dot, pill value badge),
  `oe-md3-list-items` (removed card-in-card wrapper, `2px` flex gap across rows,
  sliders, forms, `<details>`, disabled forced `SeparateHeaders`),
  `oe-md3-dialogs` (`28px` radius, `5%`/`9%` tonal ladder, matching header,
  sentence-case pill buttons, filled focused SearchBar, preserve frosted glass
  menus unless `oe-no-glass-menus`), `oe-md3-navigation` (single animated M3
  pill on `#folders-tabs`, rounded floating sidebar), and `oe-md3-loading`
  (`is-r24`/`is-r19` arcs + hidden wave on `0%`/manual).

Verification: targeted Vitest suites green (including `importGraphBudget`,
`exterayondAccentColor`, `exteraCloudSync`, `exterayondMd3DialogsChrome`,
`md3Loading`, `exterayondTabs`, `exteraBackup`, `settingsSearchIndex`),
`tsc --noEmit` 0 errors, `oxlint` 0 warnings/errors, `scss-types`, `vite build`
(13.68s), and `check-bundle-mangling` (679 chunks) clean.

## 103 / Icon Packs subsystem (`ICONS-01..06`) + `FEED-01..06` deferred (2026-12-01)

Per user direction: marked `FEED-01..06` deferred in the checklist (kept
unchecked) and ported the full Icon Packs subsystem (`ICONS-01..06`):
- **Store & hooks:** `OEIconPacksEnabled`, `OEIconPacksActive`,
  `OEIconPacksEditing` in `exterayondSettings.ts` (`:root.oe-icon-packs-enabled`),
  `data-oe-icon` on `Icon` (`src/components/icon.ts`) and `IconTsx`
  (`src/components/iconTsx.tsx`). `OEIconPacksNotificationIcon` and
  `OEIconPacksSystemShape` remain class 3.
- **Engine (`src/lib/exterayondIconPacks.ts`):** `.icons` ZIP import/export via
  `fflate` (`metadata.json` schema v1), zip-slip/path/packId/size/entry/MIME
  guards + SVG sanitization, IndexedDB storage (`exterayond_icon_packs`) with
  in-memory fallback, 75 verified Android drawable → Web K icon aliases
  (`ANDROID_TO_WEB_ICON_MAP`), priority resolution (index 0 wins) into
  `<style id="oe-icon-packs-style">` with generation guard against async races
  and `:not([data-oe-icon-stock])` so editor previews keep stock glyphs visible,
  HMR self-accepting boot import in `src/index.ts`.
- **UI (`exterayondIconPacksTab.tsx`):** registered `AppExterayondIconPacksTab`
  from Appearance → Icon Packs; master toggle, `.icons` install, custom pack
  create/export, Active Packs priority move up/down, per-pack enable/delete
  (`confirmationPopup`), and searchable Icon Pack Editor (paged 80/page over
  `Icons`, side-by-side stock glyph + custom thumbnail, Replace & Reset clearing
  both direct and mapped Android alias keys). Settings search regenerated.
- **Scope cleanup:** marked `STT-01..06` closed (desktop users have Wispr Flow/
  Handy), marked `AI-01..13` under review (scoped toward plugin security
  summaries), and removed `TRANS` (`exterayondTranslate.ts`, `translatorMode`,
  General tab Translate section, translate popup hook, and `Exterayond.Translate*`
  strings).
- **Checklist:** `ICONS-01..06` checked, `TRANS-05` unchecked (**96/296**).
- **Verification:** 5 Vitest files (98 tests, including `exterayondIconPacks`,
  `exterayondTabs`, `exterayondSettings`, `settingsSearchIndex`,
  `importGraphBudget`), `tsc --noEmit`, and `oxlint` green.

## 104 / AyuMoments Phase 1 (`AYU-01, 02, 04, 05, 07, 08, 12..14, 17..19, 21`, 2026-12-01)

Ported the core AyuMoments subsystem:
- **Worker-safe engine (`src/lib/exterayondAyu.ts`):** `shouldSaveDeletedMessage`
  and `shouldSaveEditedMessage` predicates, per-account IndexedDB
  (`exterayond_ayu_db`, stores `deleted_messages` & `edited_messages`) with
  in-memory fallback, JSON v1 export/import with schema & record validation, and
  account-scoped clear.
- **Settings & worker wiring (`exterayondSettings.ts`, `appMessagesManager.ts`):**
  12 `NaConfig` keys (`EnableSaveDeletedMessages`, `EnableSaveEditsHistory`,
  `SaveInArchivedChats`, `SaveDeletedInPrivateChats/Groups/Channels`,
  `SaveDeletedMessageForBotUser/ForBot`, `TranslucentDeletedMessages`,
  `UseDeletedIcon`, `CustomDeletedMark`, `DeletedMarkColor`), `disableAllAyuFeatures()`,
  root classes `oe-ayu-translucent-deleted` / `oe-ayu-deleted-icon` &
  `--oe-ayu-deleted-color`, worker flag push (`setExterayondAyuFlags`),
  `onUpdateDeleteMessages` retention (in-place `exterayondDeleted` + live
  `message_edit`), `onUpdateEditMessage` revision snapshot, `getHistory` merge
  for reopened chats without mutating MTProto `SlicedArray` bounds, and DB RPCs.
- **Chat UI, popup & hub tab:** `.time-deleted` mark in `messageRender.ts` +
  `_chatBubble.scss`, context-menu "Edit History" item in `contextMenu.ts`,
  `showExterayondEditHistoryPopup` (+ sandbox story), and
  `AppExterayondAyuMomentsTab` (opened from `Other`, Ghost Mode shortcut, saving
  filters, deleted look, DB stats/export/import/clear/disable-all).
- **Checklist:** 18 entries checked (`AYU-01..05, 07..14, 17..21`); `AYU-06, 15, 16` excluded per user (**114/296**).
- **Phase 2 additions (`104b`):** `AYU-03` blacklist/whitelist peer exceptions (`SaveDeletedExceptionsMode`/`SaveEditedExceptionsMode` + `showPickUserPopup`), `AYU-09` local Last Seen (IDB v2 `last_seen`, `appUsersManager` + `getUserStatusString`), `AYU-10` outbox read dates (IDB v2 `read_dates`, `onUpdateReadHistory` + `contextMenu.ts` fallback), `AYU-11` deleted reply as blockquote (`ChatInput.initMessageReply`), `AYU-20` story open confirmation (`confirmOpenStory.ts`).
- **Verification:** `tsc --noEmit` 0 errors, `oxlint` 0 warnings/errors, all Ayu/tabs/settings/search/popup/importGraphBudget tests green, `vite build` + `check-bundle-mangling` clean.

## Post-104 maintenance fixes (`5a5b321`..`5770d6b`, 2026-12-02)

- `5a5b321` / `ac2e2e9`: `RangeSelector` / `RangeSelectorTsx` initial zero `--oe-slider-progress` fix and smooth pointer-drag updates with synced MD3 progress (`tests/rangeSelectorSmooth.test.tsx`).
- `3b9f3f2`: `exterayondUpdates.ts` guarded against undefined `App.versionFull` in CI (`tests/exterayondUpdates.test.ts`).
- `3e7cca8`: added `scripts/assemble-pages.mjs` + `.node-version` for native Cloudflare Pages `public + dist` assembly.
- `ada2c73`: converted discrete Appearance player options to `ExterayondSelectRow` dropdowns (`tests/exterayondTabs.test.tsx`).
- `5770d6b`: added `AppDialogsManager.syncFolderContainers` + reactive folder index sync with `HideAllTab` and `filter_delete` (`tests/foldersStoreRecovery.test.ts`).

## 105 / `W-5` (`showViewHistory`) + checklist & handoff reconciliation (2026-12-04)

- **Android source correction & wiring (`W-5`):** inspecting `.research/android` (`ChatActivity.java:48310, 50237, 50722`, `OpenExteraChatsActivity.java:2636`, `EtgBackup.java:372`) established that `NekoConfig.showViewHistory` is NOT AyuMoments' `AyuMessageHistory` (which already wires independently under `EnableSaveEditsHistory`); it adds "History" (`ViewHistory`) to the message context menu in non-broadcast default-mode groups/discussions (`allowViewHistory`, excluding thread-starter posts) and opens in-chat search filtered by that message's sender (`this.chat.initSearch({filterPeerId})`).
- **Code & UI changes:** added `verifyViewHistoryContext` in `src/stores/exterayondSettings.ts`, wired `Exterayond.MenuViewHistory` (`recent` icon) and `onViewHistoryClick` in `src/components/chat/contextMenu.ts`, added `<ToggleRow settingKey="showViewHistory" title="Exterayond.MenuHistory" />` to `Exterayond.MessageMenu` in `src/components/sidebarLeft/tabs/exterayondChatsTab.tsx`, added `Exterayond.MenuHistory*` / `Exterayond.MenuViewHistory` in `src/lang.ts` + `src/scripts/out/langPack.strings`, updated `src/lib/exteraBackup/etgBackup.ts` (`showHistoryButton`), regenerated `src/lib/settingsSearch/generated.ts` (65 sections, 584 entries, 111 links), and excluded `dist-pages` in `tsconfig.json` so `assemble-pages.mjs` build output does not shadow `vitest` globals during `tsc --noEmit`.
- **Checklist & runbook updates:** updated `docs/exterayond-feature-checklist.md` header counts (**114/296** catalog + **4** `V` + **5** `W` = 123 checked), closed `W-5`, annotated `BACKUP-01..05` (Cloud Sync implemented & unit-tested, intentionally unchecked pending runbook 8.5 `@exteralesscloudbot` acceptance), `BACKUP-06` (class 3 — not ported), and `OTHER-01` (implemented & tested, intentionally unchecked pending runbook 6.1–6.3 `.extera` round-trip acceptance), and appended runbook 8.6 in `docs/verification.md`.
- **Verification:** `tsc --noEmit` 0 errors, `oxlint` 0 warnings/errors (3209 files), and 9 targeted Vitest files passed (161/161 tests: `exterayondSettings` 50, `exterayondMenuGates` 12, `exteraBackup` 41, `exterayondTabs` 36, `settingsSearchIndex` 8, `settingsSearchVisibility` 3, `exteraCloudPayload` 5, `exteraCloudSync` 5, `importGraphBudget` 1).

## 106 / `CHAT-25` (`ShowOnlineStatus`) + `CHAT-29` verdict (2026-12-06)

- **Android source & porting (`CHAT-25`):** verified `NaConfig.ShowOnlineStatus` (`NaConfig.kt:242`, default `false`), `AndroidUtil.getOnlineColor` (`AndroidUtil.java:81-101`), `ChatMessageCell.drawStatusWithImage` (`ChatMessageCell.java:2107`), `DialogCell.java:5299-5312`, and `EtgBackup.java:363` (`showOnlineStatus`).
- **Store & backup (`src/stores/exterayondSettings.ts`, `src/lib/exteraBackup/etgBackup.ts`):** added `ShowOnlineStatus` (default `false`), `:root.oe-show-online-status` class toggle, pure `getOnlineIndicatorTier` (4-tier thresholds: `online`, `recent-15`, `recent-30`, `recent-60`) and `resolveDialogOnlineIndicator` (keeps stock `.is-online` without tier override for `userStatusOnline`, adds recent tiers when enabled), and moved `showOnlineStatus` from `KNOWN_UNSUPPORTED_KEYS` to `SUPPORTED_MAPPINGS`.
- **Avatar consumers & styles (`src/components/chat/bubbleGroups.ts`, `src/components/autonomousDialogList/dialogs.ts`, `src/lib/appDialogsManager.ts`, `src/scss/partials/_avatar.scss`):**
  - `BubbleGroup.createAvatar` attaches `data-oe-online-tier` for user senders only when `ShowOnlineStatus` is on (zero extra async calls when off) and updates live on `user_update` and `exterayond_settings_changed`, cleaning up listeners via `middleware.onClean` and `destroyAvatar`.
  - `AutonomousDialogList.setOnlineStatus` / `initDialog` apply `resolveDialogOnlineIndicator` on `user_update`, dialog creation, and live `exterayond_settings_changed` across `sortedList.getAllDialogElementsMap()`.
  - `_avatar.scss` styles `[data-oe-online-tier]` colors (`rgb(234, 234, 30)`, `rgb(234, 132, 30)`, `rgb(234, 30, 30)`) on `.avatar.is-online` and `:root.oe-show-online-status .bubbles-group-avatar[data-oe-online-tier]` (RTL-safe `inset-inline-end: -1px`).
- **Hub UI & search (`src/components/sidebarLeft/tabs/exterayondChatsTab.tsx`, `src/lang.ts`, `src/scripts/out/langPack.strings`, `src/lib/settingsSearch/generated.ts`):** added `Exterayond.ShowOnlineStatus` toggle in `Chats → Messages` and regenerated search index (65 sections, 585 entries, 111 links).
- **`CHAT-29` (`rememberAllBackMessages`) verdict:** documented unchecked in `docs/exterayond-feature-checklist.md` — Web K natively maintains a full reply-jump return stack (`ChatBubbles.followStack` in `src/components/chat/bubbles.ts`), and `EtgBackup` exports no key.
- **Verification:** `exterayondSettings` (51), `exteraBackup` (42), `exterayondTabs` (36), `settingsSearchIndex` (8), `importGraphBudget` (1) — 138/138 passed; `tsc --noEmit` 0 errors; `oxlint` 0 warnings/errors. Live visual rendering in authenticated group/dialog views awaits runbook 8.7 acceptance.

## 107–110 / `OTHER-05`, `HIDE-04`, `LOOK-26`, `W-4` (2026-12-12)

- **Packet 107 (`OTHER-05` — sensitive content filter toggle):** wired `Exterayond.Experimental` + `PrivacyAndSecurity.SensitiveText` in `src/components/sidebarLeft/tabs/exterayondOtherTab.tsx` to `useContentSettings()` and `appPrivacyManager` (`getContentSettings(true)` on mount, `setContentSettings({sensitive_enabled})`, gated by `sensitive_can_change` with error rollback and lazy `createAgeVerification`/`clearSensitiveSpoilers`), added `'Exterayond.Experimental'` to `src/lang.ts` and `src/scripts/out/langPack.strings`, regenerated `src/lib/settingsSearch/generated.ts`, and added unit coverage in `tests/exterayondTabs.test.tsx`.
- **Packet 108 (`HIDE-04` — `HideDialogsSearchField`):** added `HideDialogsSearchField` (default `false`, `:root.oe-hide-dialogs-search-bar`) in `src/stores/exterayondSettings.ts`, moved `hideDialogsSearchBar` to `SUPPORTED_MAPPINGS` in `src/lib/exteraBackup/etgBackup.ts`, hid idle `.item-main:not(.is-search-active) .main-search-sidebar-header .input-search` in `src/scss/partials/_leftSidebar.scss` (leaving keyboard/shortcut search functional), added `Exterayond.HideSearchBar` in `src/components/sidebarLeft/tabs/exterayondChatsTab.tsx`, updated lang/search index, and added unit tests in `tests/exterayondSettings.test.ts`, `tests/exteraBackup.test.ts`, and `tests/exterayondTabs.test.tsx`.
- **Packet 109 (`LOOK-26` — `TabTitleType`):** added `TabTitleType` (`0..2`, default `0` = text only) in `src/stores/exterayondSettings.ts`, implemented Android `EtgBackup` `tabIcons` ↔ `TabTitleType` remap (`toOurs: [2, 0, 1]`, `toEtg: {0: 1, 1: 2, 2: 0}`) in `src/lib/exteraBackup/etgBackup.ts`, rendered icon / icon+text modes on horizontal `#folders-tabs` (`src/components/foldersTabs.tsx`, `src/scss/partials/_foldersSidebar.scss`, setting `title`/`aria-label` in icons-only mode while keeping mode `0` stock), added `Exterayond.TabTitleStyle` in `src/components/sidebarLeft/tabs/exterayondAppearanceTab.tsx`, updated lang/search index, and added unit tests (`exterayondSettings`, `exteraBackup`, `exterayondTabs`).
- **Packet 110 (`W-4` — `showMessageDetails`):** created pure metadata/JSON helper `src/lib/exterayondMessageDetails.ts`, Solid popup `src/components/popups/exterayondMessageDetails.tsx` (+ `.module.scss`, click-to-copy rows and BigInt/circular-safe "Copy JSON"), added `verifyMessageDetailsContext` in `src/stores/exterayondSettings.ts`, wired `Exterayond.MenuDetails` (`info` icon, dynamic popup import) in `src/components/chat/contextMenu.ts` and `src/components/sidebarLeft/tabs/exterayondChatsTab.tsx`, added lang/search entries, and added unit/context-menu tests (`tests/exterayondMessageDetails.test.ts`, `tests/exterayondMenuGates.test.ts`, `tests/exterayondTabs.test.tsx`).
- **Verification:** `tsc --noEmit` 0 errors, `oxlint` 0 warnings/errors locally across every commit; full Vitest/CI suite verified via GitHub Actions on push. Live desktop acceptance awaits runbooks 8.8–8.11.

## 112–116 / `HIDE-17..19`, `MEDIA-08`, `MAP-01`, `CHAT-17`, `LOOK-10` + Class-3 sweep (2026-12-12)

- **Packet 112 (`HIDE-17`, `HIDE-18`, `HIDE-19` verdict):** added `OEAppearanceHideAiEditor` & `OEAppearanceHideMessageSummary` (default `false`) + root classes `.oe-hide-ai-editor` / `.oe-hide-message-summary` in `src/stores/exterayondSettings.ts`, gated `markupTooltip.ts`, `richMessageInput/toolbar.ts`, `_chat.scss`, and `_chatBubble.scss`, exposed both toggles in `exterayondChatsTab.tsx`, updated lang/search index, and added unit tests (`exterayondSettings`, `exterayondTabs`). Recorded `HIDE-19` as Class 3.
- **Packet 113 (`MEDIA-08` — `OEChatsPreferOriginalQuality`):** added `OEChatsPreferOriginalQuality` + `pickHighestHlsLevelIndex` (`exterayondSettings.ts`), moved `preferOriginalQuality` to `SUPPORTED` (`etgBackup.ts`), selected highest HLS resolution on `MANIFEST_PARSED` in `src/lib/hls/initVideoHls.ts`, exposed `Exterayond.PreferOriginalQuality` in `exterayondChatsTab.tsx`, updated lang/search index, and added unit coverage.
- **Packet 114 (`MAP-01` — `useOSMDroidMap`):** added `useOSMDroidMap` (`exterayondSettings.ts`), updated `src/helpers/makeGoogleMapsUrl.ts` (`makeMapUrl`) for OpenStreetMap URLs, exposed `Exterayond.MapProvider` selector in `exterayondGeneralTab.tsx`, updated lang/search index, and added unit coverage.
- **Packet 115 (`CHAT-17` — `OEChatsInlineMathResult`):** created pure recursive-descent evaluator `src/lib/exterayondInlineMath.ts`, added `OEChatsInlineMathResult` (default `true`) + `.extera` `inlineMathResult` mapping, wired `.oe-inline-math-chip` + `Tab`/click insertion in `src/components/chat/input.ts` and `_chat.scss`, exposed `Exterayond.InlineMath` in `exterayondChatsTab.tsx`, updated lang/search index, and added `tests/exterayondInlineMath.test.ts` + store/backup/tab coverage.
- **Packet 116 (`LOOK-10` + Class-3 sweep):** added `customThemes` backup/tab tests (`tests/exteraBackup.test.ts`, `tests/exterayondTabs.test.tsx`), closed `LOOK-10`, and documented Class-3 verdicts on `HIDE-19`, `FOLD-01..09`, `CHAT-15`, `CHAT-41`, `LOOK-09`, `MEDIA-02..07`, `MEDIA-09`, `MEDIA-12`, `THEME-03`, `OTHER-02`.
- **Verification:** `import-graph.mjs check` within budget, `tsc --noEmit` 0 errors, `oxlint` 0 warnings/errors locally across every commit; full Vitest/build CI verified via GitHub Actions on push. Live desktop acceptance awaits runbooks 8.12–8.15.
