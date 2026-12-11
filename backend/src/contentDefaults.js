export const CONTACTS_DEFAULT = {
  title: "Контакты",
  intro:
    "⚡ Мы работаем онлайн, поэтому быстрее всего связаться с нами через почту или Telegram",
  telegramLabel: "Telegram",
  telegramHandle: "@tacticode",
  telegramUrl: "https://t.me/tacticode",
  emailLabel: "Email",
  email: "support@tacticode.ru",
  helpText: "Если у вас есть вопросы или нужна помощь — пишите нам 👇",
};

export const SUBSCRIPTION_DEFAULT = {
  title: "Оформить подписку",
  sports: [
    { id: "football", name: "Футбол ⚽", locked: false },
    { id: "basketball", name: "Баскетбол 🏀", locked: true },
    { id: "hockey", name: "Хоккей 🏒", locked: true },
    { id: "tennis", name: "Теннис 🎾", locked: true },
    { id: "volleyball", name: "Волейбол 🏐", locked: true },
    { id: "waterball", name: "Водное поло 🤽", locked: true },
  ],
  howToStart: {
    title: "Как начать работу",
    steps: [
      {
        text: "1. Зарегистрируйтесь в личном кабинете на сайте",
        btn: "Зарегистрироваться",
        action: "login",
      },
      {
        text: "2. Оформите подписку — без неё доступ к приложению будет закрыт",
        btn: "Оформить подписку",
        action: "subscription",
      },
      {
        text: "3. Скачайте приложение для вашего компьютера",
        btn: "Скачать приложение",
        action: "download",
      },
      {
        text: "4. Установите его и войдите в аккаунт, используя данные из личного кабинета",
        btn: "",
        action: "none",
      },
    ],
    helpText: "Если у вас есть вопросы или нужна помощь — пишите нам 👇",
    telegramUrl: "https://t.me/tacticode",
    telegramHandle: "@tacticode",
    email: "support@tacticode.ru",
  },
};

export const DOWNLOAD_DEFAULT = {
  title: "Скачать Tacticode",
  description:
    "Удобно стройте тактику, стратегию, готовьтесь к играм и тренировкам вместе с Tacticode",
  subtitle: "Скачать для",
  buttons: [
    {
      id: "win7",
      label: "Windows 7",
      group: "primary",
      fileUrl: "",
      fileName: "",
    },
    {
      id: "win10",
      label: "Windows 10",
      group: "primary",
      fileUrl: "",
      fileName: "",
    },
    {
      id: "win11",
      label: "Windows 11",
      group: "primary",
      fileUrl: "",
      fileName: "",
    },
    {
      id: "macos",
      label: "Mac OS",
      group: "secondary",
      fileUrl: "",
      fileName: "",
    },
  ],
};

/**
 * Настройки планов:
 * - enabled: показывать ли план пользователям
 * - demoMinutes: личный тест супер-админа (только если demoEnabled=true и покупает админ)
 * Обычные пользователи всегда получают календарный месяц/год.
 */
export const SUBSCRIPTION_DURATIONS_DEFAULT = {
  demoEnabled: false,
  month: { enabled: true, demoMinutes: 7 },
  year: { enabled: true, demoMinutes: 60 },
};

export const PAGE_DEFAULTS = {
  contacts: CONTACTS_DEFAULT,
  subscription: SUBSCRIPTION_DEFAULT,
  download: DOWNLOAD_DEFAULT,
  subscription_durations: SUBSCRIPTION_DURATIONS_DEFAULT,
};

export function getDefaultPageContent(pageKey) {
  return PAGE_DEFAULTS[pageKey] ? structuredClone(PAGE_DEFAULTS[pageKey]) : null;
}
