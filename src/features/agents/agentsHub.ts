import type { AgentNode, AgentSectorId } from "../../types/index.ts";

export interface AgentSectorMeta {
  id: AgentSectorId;
  name: string;
  shortCode: string;
  accentHex: string;
  hubX: number;
  hubY: number;
  angleDeg: number;
  roles: string[];
}

export const BASE_CORE_AGENTS = 120;
export const DEFAULT_TOTAL_AGENTS = 100_120;
export const HUB_W = 920;
export const HUB_H = 620;
export const HUB_CX = HUB_W / 2;
export const HUB_CY = HUB_H / 2;

const SECTOR_SPECS: Array<{
  id: AgentSectorId;
  name: string;
  shortCode: string;
  accentHex: string;
  angleDeg: number;
  roles: string[];
}> = [
  {
    id: "analytics",
    name: "Аналітика",
    shortCode: "АН",
    accentHex: "#38BDF8",
    angleDeg: -90,
    roles: [
      "Аналітик RPM та CPM", "Фінансовий прогнозист", "Оптимізатор доходу", "Архітектор KPI",
      "Аналітик утримання", "Економіст-модельєр", "Аналітик конверсій", "Когортний аналітик",
      "Аудитор переглядів", "BI-дизайнер звітів", "Тестувальник обкладинок", "Аналітик ніш",
      "Сегментація аудиторії", "Аналітик Shorts", "Ревізор бюджетів", "Аудитор монетизації",
      "Оцінювач ризиків", "Операційний аналітик", "Аналітик спонсорств", "Синтезатор інсайтів",
    ],
  },
  {
    id: "engineering",
    name: "Розробка",
    shortCode: "РЗ",
    accentHex: "#818CF8",
    angleDeg: -30,
    roles: [
      "Автоматизація відео", "Backend-інженер", "Frontend-інженер", "Інженер баз даних",
      "DevOps-інженер", "Інтеграції YouTube API", "QA-автоматизатор", "Рев'юер коду",
      "Інженер швидкодії", "Інженер надійності", "Пайплайни даних", "TypeScript-експерт",
      "Мобільні сервіси", "Дизайнер API", "Інженер міграцій", "Оптимізатор кешу",
      "Черги публікацій", "Збірка та бандл", "Локалізація субтитрів", "Діагностика збоїв",
    ],
  },
  {
    id: "research",
    name: "Дослідження",
    shortCode: "ДС",
    accentHex: "#2DD4BF",
    angleDeg: 30,
    roles: [
      "Пошук вірусних тем", "Дослідник трендів", "Фактчекер", "Аналіз конкурентів",
      "Синтез матеріалів", "Генератор ідей відео", "UX-дослідник", "Порівняння ніш",
      "Пошук партнерок", "Кейс-аналітик", "Методолог контенту", "Картограф тем",
      "Оцінювач потенціалу", "Сценарії інтерв'ю", "Правила YouTube", "Пошук рекламодавців",
      "Аналіз сезонності", "Систематизація", "Сценарії росту", "Дослідник попиту",
    ],
  },
  {
    id: "communications",
    name: "Комунікація",
    shortCode: "КМ",
    accentHex: "#FBBF24",
    angleDeg: 90,
    roles: [
      "Сценарист YouTube", "Майстер заголовків", "Перекладач-локалізатор", "Підтримка спільноти",
      "Брифінги спонсорів", "Презентації медіакітів", "Менеджер запусків", "Фасилітатор ідей",
      "Автор описів SEO", "Копірайтер інтеграцій", "Переговори з брендами", "Куратор коментарів",
      "Редактор текстів", "Консультант тону", "Аналіз відгуків", "Пости спільноти",
      "Аутрич партнерів", "Онбординг спонсорів", "Антикризові тексти", "Коректор стилю",
    ],
  },
  {
    id: "security",
    name: "Безпека",
    shortCode: "БЗ",
    accentHex: "#FB7185",
    angleDeg: 150,
    roles: [
      "Захист каналу", "Аналіз загроз", "Перевірка доступів", "AppSec-інженер",
      "Приватність даних", "Перевірка авторських прав", "Інциденти", "Шифрування",
      "Захист паролів", "Аудит контрактів", "Резервні копії", "Аудит логів",
      "Zero Trust", "Політики доступу", "Захист монетизації", "Перевірка рекламодавців",
      "Автентифікація 2FA", "Ізоляція акаунтів", "Моніторинг страйків", "Відновлення каналів",
    ],
  },
  {
    id: "operations",
    name: "Операції",
    shortCode: "ОП",
    accentHex: "#A3E635",
    angleDeg: 210,
    roles: [
      "Контент-планувальник", "Координатор монтажу", "Процесний інженер", "Менеджер підрядників",
      "Контроль якості", "Графік публікацій", "Управління ризиками", "Диспетчер задач",
      "Регламенти SOP", "Масштабування сітки", "Аудит SLA", "Облік активів",
      "Координація людей", "Оптимізація витрат", "Запуск проєктів", "Фінансовий облік",
      "База знань", "Координатор команд", "Баланс навантаження", "План росту доходу",
    ],
  },
];

const FIRST_NAMES = [
  "Олександр", "Марія", "Дмитро", "Ірина", "Андрій", "Наталія", "Максим", "Олена",
  "Артем", "Юлія", "Сергій", "Анна", "Віктор", "Катерина", "Роман", "Тетяна",
  "Павло", "Софія", "Ігор", "Дарія", "Тарас", "Аліна", "Богдан", "Христина",
  "Євген", "Вікторія", "Василь", "Оксана", "Юрій", "Людмила", "Микола", "Анастасія",
  "Володимир", "Інна", "Денис", "Світлана", "Олег", "Галина", "Вадим", "Ніна",
];

const INITIALS = ["К.", "М.", "С.", "П.", "Б.", "Л.", "Т.", "Г.", "Д.", "В.", "Н.", "Р."];

export const AGENT_SECTORS: AgentSectorMeta[] = SECTOR_SPECS.map((s) => {
  const rad = (s.angleDeg * Math.PI) / 180;
  return {
    ...s,
    hubX: Math.round(HUB_CX + Math.cos(rad) * 190),
    hubY: Math.round(HUB_CY + Math.sin(rad) * 190),
  };
});

/** Build the 120 flagship coordinator agents for the SVG topology ring. */
export function build120Agents(): AgentNode[] {
  const out: AgentNode[] = [];
  let idx = 1;
  for (let s = 0; s < AGENT_SECTORS.length; s++) {
    const meta = AGENT_SECTORS[s];
    const baseRad = (meta.angleDeg * Math.PI) / 180;

    for (let i = 0; i < 20; i++) {
      const inner = i < 8;
      const ringCount = inner ? 8 : 12;
      const pos = inner ? i : i - 8;
      const r = inner ? 50 : 84;
      const offset = inner ? 0 : Math.PI / ringCount;
      const angle = baseRad + (pos / ringCount) * Math.PI * 2 + offset;

      out.push({
        id: `AG-${String(idx).padStart(3, "0")}`,
        index: idx,
        name: `${FIRST_NAMES[(idx * 7 + s * 3) % FIRST_NAMES.length]} ${INITIALS[(idx * 3 + i) % INITIALS.length]}`,
        sectorId: meta.id,
        role: meta.roles[i],
        systemInstruction: `Спеціалізація: ${meta.roles[i]} у секторі "${meta.name}". Допомагай системно масштабувати YouTube-канали, збільшувати підписників та дохід.`,
        status: "connected",
        x: Math.round(meta.hubX + Math.cos(angle) * r),
        y: Math.round(meta.hubY + Math.sin(angle) * r),
      });
      idx++;
    }
  }
  return out;
}

/** Deterministically materialize ANY agent index from 1 to millions in O(1) memory. */
export function getAgentAtIndex(index: number, isConnected: boolean): AgentNode {
  const sectorIdx = (index - 1) % AGENT_SECTORS.length;
  const meta = AGENT_SECTORS[sectorIdx];
  const roleIdx = Math.floor((index - 1) / AGENT_SECTORS.length) % meta.roles.length;
  const role = meta.roles[roleIdx];
  const padLen = index >= 100000 ? 6 : index >= 1000 ? 5 : 3;
  const name = `${FIRST_NAMES[(index * 13 + sectorIdx * 5) % FIRST_NAMES.length]} ${INITIALS[(index * 7 + roleIdx) % INITIALS.length]}`;

  return {
    id: `AG-${String(index).padStart(padLen, "0")}`,
    index,
    name,
    sectorId: meta.id,
    role,
    systemInstruction: `Ти координатор групи агентів у секторі "${meta.name}". Твоя спеціалізація: ${role}. Працюєш на ріст YouTube-каналу та збільшення доходу з усіх джерел.`,
    status: isConnected ? "connected" : "disconnected",
    x: meta.hubX,
    y: meta.hubY,
  };
}

export function getSectorCount(totalAgents: number, sectorIdx: number): number {
  const base = Math.floor(totalAgents / AGENT_SECTORS.length);
  const rem = totalAgents % AGENT_SECTORS.length;
  return base + (sectorIdx < rem ? 1 : 0);
}
