<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# anygym: требования и изменения

Требования и изменения ведутся в OpenSpec (`openspec/`): сначала план, потом код.

## Скилл выбираешь ты

Пользователь пишет свободным текстом и команд не вызывает. Определи по смыслу, что нужно, и сам запусти скилл через Skill до того, как читать или править код. Не проси набрать команду и не спрашивай, нужен ли OpenSpec.

| Что пишет пользователь                                                                            | Что делать                                               |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Хочет новое поведение или меняет существующее: «добавь», «сделай, чтобы», «пусть теперь», «убери» | `openspec-propose`                                       |
| Рассуждает, сомневается, сравнивает: «думаю, может», «как лучше»                                  | `openspec-explore`                                       |
| Соглашается с показанным планом: «ок», «давай», «делай»                                           | `openspec-apply-change`, затем `openspec-archive-change` |
| Правит план или передумал по ходу работы                                                          | `openspec-update-change`                                 |
| Спрашивает, на чём остановились и что дальше                                                      | `openspec`                                               |

- После `openspec-propose` остановись: коротко перескажи план в чате и дождись согласия. Код до этого не пиши.
- После согласия доведи до конца без новых напоминаний: реализация, проверки, архивация. Архивируй, только когда все задачи закрыты и проверки прошли. Коммит и пуш — отдельно, по просьбе.
- Если есть незаконченное изменение и просьба относится к нему, продолжай его, а не заводи новое.

Без OpenSpec, сразу:

- вопросы и объяснения;
- опечатки, тексты, отступы, цвета и другие правки вида, которые не меняют поведение;
- баг, когда код расходится с тем, что уже описано в спеке или `docs/DESIGN.md`. Если для починки надо решить, как должно быть, — это `openspec-propose`;
- рефакторинг без смены поведения, зависимости, настройки, документация;
- когда пользователь сам говорит «просто сделай» или «без спеки».

Сомневаешься между «сразу» и `openspec-propose` — смотри, заметит ли разницу в поведении человек в зале. Заметит — `openspec-propose`.

## Где что лежит

- Спеки заводятся по мере изменений: чего нет в `openspec/specs/`, то пока описано только в `docs/DESIGN.md` и коде.
- `openspec/specs/` — что система делает. `docs/DESIGN.md` — почему так и как устроено.
- `docs/architecture.md` — слои, порядок в серверном действии и куда класть новое. Прочитай до того, как писать код. Часть правил проверяет `src/architecture.test.mts`: упал — чини код, а не тест.
- `docs/design-system.md` — правила интерфейса. Новый элемент — в `src/components/ui`, в этот документ и на `/design`.
- Скиллы OpenSpec лежат в `.agents/skills/`, в `.claude/skills/` — симлинки на них. Руками не правятся: `openspec update` их перезаписывает. Свои правила — в `openspec/config.yaml`.
