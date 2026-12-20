# Nintendo 3DS — последняя локальная версия

[Версия 1 от 20 декабря 2026 года](v1-2026-12-20/) — автономная копия [опубликованной страницы](https://agent7799.tilda.ws/3ds). Содержит шесть панелей онлайн-сервисов, стили наведения и нажатия, иллюстрации, шрифты и 3D-модель.

Запуск из корня репозитория с Python 3.8 или новее

```sh
python3 -m http.server 8538 --bind 127.0.0.1 --directory tilda/v1-2026-12-20
```

[Открыть локальную страницу](http://127.0.0.1:8538/). Остановка — Ctrl+C. Для переноса достаточно скопировать папку версии целиком. Используйте HTTP, так как браузеры ограничивают модули при открытии файла напрямую.

Это снимок опубликованной страницы без редактора Tilda и счётчика посещений. Ресурсы загружаются локально. Внешние ссылки требуют интернета. Сохранены исходные размеры, включая выход меню за границы узких экранов. Для просмотра рекомендуется ширина окна 1920 пикселей.

## Более ранние материалы

# Tilda page checkpoint

- The 1920 px source page is page `448400309`; the separately published 1200 px copy is page `451533709` at https://agent7799.tilda.ws/3ds-1200.
- `current-model-element.html` records the HTML element placed in the technical section. The user confirmed that the model works on the source page. Its file and library are loaded from external URLs.
- `copy-1200-head.html` records the copy's page-specific scaling, centering and navigation code. It applies at viewport widths of at least 1200 px and takes effect on publication. Centering was visually inspected at a 1280 px viewport; the entire page and 3D interaction after scaling were not fully verified.
- The missing image in «Наследие» was restored in the existing shape in both pages from the image inside `3DS.fig`. The copy was published; the source page's change was saved in the editor but not republished. The image is not stored here.

These files are a checkpoint of selected custom code, not an export or backup of the Tilda pages, their editor state, or their images. Tilda edits do not automatically synchronize with this repository. Verify the current page before reusing this code; page and record identifiers are specific to this project.
