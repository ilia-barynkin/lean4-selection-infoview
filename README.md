# Lean Selection Infoview

Самостоятельное расширение для VS Code устанавливается рядом с официальным **Lean 4**. Выделите несколько строк в Lean-файле, чтобы увидеть результат каждой из них во вкладке **Lean Selection Infoview**. Она использует уже запущенный сервер Lean.

Для установки откройте **Extensions: Install from VSIX…** и выберите `lean-selection-infoview-0.1.0.vsix` из корня репозитория. Подробности есть в [руководстве дополнения](companion/README.md).

## Предыдущий прототип в штатной вкладке

Эта ветка добавляет построчный просмотр в штатный Lean Infoview. Выделите блок в файле Lean или поставьте курсоры на нескольких строках. Панель покажет состояние в конце каждой выбранной строки в порядке исходного кода. В доказательстве видны оставшиеся цели, а у команд `#eval` и `#check` — сообщения Lean. Обычный щелчок вернёт панель к текущей позиции. Карточки, которые вы закрепили вручную, останутся сверху.

Следующая команда из корня репозитория откроет пример в отдельном окне VS Code с собранным прототипом.

```sh
code --new-window --extensionDevelopmentPath="$PWD/vscode-lean4" "$PWD/examples/Selection.lean"
```

Выделите две строки с `#eval` в примере. В первой карточке появится `42`, во второй — `[3, 2, 1]`. Затем выделите три строки от `intro hp` до `exact hp`, чтобы увидеть, как меняется цель доказательства. Если панель закрыта, откройте её командой `Lean 4: InfoView: Toggle InfoView` из палитры команд.

При большом выделении Infoview сначала откроет 32 карточки. Кнопка **Show more lines** покажет следующие строки.

Для сборки из чистого клона нужны Node.js 24 и npm. Выполните `npm ci`, затем `npm run build`. Основа прототипа — версия `v0.0.242` расширения `leanprover/vscode-lean4`.

## Upstream extension

This extension provides VS Code support for the Lean 4 theorem prover and programming language.

## Installing Lean 4

After installing this extension, a 'Welcome' page with a setup guide should open automatically. The setup guide provides platform-specific information on the following topics:
- Books and documentation resources
- Installing Lean 4
- Setting up a Lean 4 project
- Troubleshooting issues

If the setup guide does not open automatically, you can still open it manually by opening an empty file, clicking on the ∀-symbol in the top right and selecting 'Documentation…' > 'Show Setup Guide'.

  ![Setup guide with instructions for how to re-open the setup guide manually](https://github.com/leanprover/vscode-lean4/raw/HEAD/vscode-lean4/images/setup_guide.png)

## Using this extension

The [Lean 4 VS Code extension manual](https://github.com/leanprover/vscode-lean4/blob/master/vscode-lean4/manual/manual.md) provides a complete and detailed overview over all features provided by this VS Code extension. If you are new to Lean, you may find the first five subsections of the 'Interacting with Lean files' section in the manual to be very helpful.


## Developing the Lean 4 VS Code extension

See [Development](docs/dev.md).
