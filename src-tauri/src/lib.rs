// Общая точка входа (desktop + mobile).
// Меню приложения (Файл / Правка / Вид / Помощь): никаких горячих клавиш,
// только кликабельные пункты.
#[cfg(desktop)]
use tauri::Emitter;

#[cfg(desktop)]
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .setup(|_app| {
            #[cfg(desktop)]
            {
                let app = _app;
                // События меню уходят во фронтенд как `menu-event` с payload = id пункта.
                // API меню есть только на десктопе, поэтому регистрация живёт здесь.
                app.on_menu_event(|app, event| {
                    let _ = app.emit("menu-event", event.id().as_ref());
                });

                let export_i =
                    MenuItemBuilder::with_id("export", "Экспорт базы (JSON)…").build(app)?;
                let import_i =
                    MenuItemBuilder::with_id("import", "Импорт базы (JSON)…").build(app)?;
                let new_note = MenuItemBuilder::with_id("new-note", "Новая заметка").build(app)?;
                let new_task = MenuItemBuilder::with_id("new-task", "Новая задача").build(app)?;
                let new_file = MenuItemBuilder::with_id("new-file", "Добавить файл…").build(app)?;
                let new_drawing = MenuItemBuilder::with_id("new-drawing", "Новый рисунок").build(app)?;
                let quit_i = PredefinedMenuItem::quit(app, Some("Выход"))?;
                let file_m = SubmenuBuilder::new(app, "Файл")
                    .item(&new_note)
                    .item(&new_task)
                    .item(&new_file)
                    .item(&new_drawing)
                    .separator()
                    .item(&export_i)
                    .item(&import_i)
                    .separator()
                    .item(&quit_i)
                    .build()?;

                let undo_i = MenuItemBuilder::with_id("undo", "Отменить").build(app)?;
                let redo_i = MenuItemBuilder::with_id("redo", "Повторить").build(app)?;
                let edit_m = SubmenuBuilder::new(app, "Правка")
                    .item(&undo_i)
                    .item(&redo_i)
                    .build()?;

                let fit_i = MenuItemBuilder::with_id("fit", "Уместить на экране").build(app)?;
                let view_m = SubmenuBuilder::new(app, "Вид").item(&fit_i).build()?;

                let about_i = MenuItemBuilder::with_id("about", "О приложении").build(app)?;
                let help_m = SubmenuBuilder::new(app, "Помощь").item(&about_i).build()?;

                let menu = MenuBuilder::new(app)
                    .items(&[&file_m, &edit_m, &view_m, &help_m])
                    .build()?;
                app.set_menu(menu)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("ошибка запуска приложения");
}
