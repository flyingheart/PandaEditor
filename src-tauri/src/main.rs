
// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{fs, io::{Read, Seek, SeekFrom}, path::Path, sync::atomic::{AtomicBool, Ordering}};
use serde::Serialize;
use tauri::Manager;

static CLOSE_BEHAVIOR: AtomicBool = AtomicBool::new(false); // false=退出, true=最小化

// ── Chapter types ──

#[derive(Serialize, Clone)]
struct ChapterEntry {
    title: String,
    offset: u64,
    length: u64,
}

// ── Encoding detection ──

struct EncodingInfo {
    bom_len: usize,
    decode: fn(&[u8]) -> String,
}

fn detect_encoding(buffer: &[u8]) -> EncodingInfo {
    if buffer.starts_with(&[0xEF, 0xBB, 0xBF]) {
        EncodingInfo { bom_len: 3, decode: |b| String::from_utf8_lossy(b).to_string() }
    } else if buffer.starts_with(&[0xFF, 0xFE]) {
        EncodingInfo { bom_len: 2, decode: |b| encoding_rs::UTF_16LE.decode(b).0.to_string() }
    } else if buffer.starts_with(&[0xFE, 0xFF]) {
        EncodingInfo { bom_len: 2, decode: |b| encoding_rs::UTF_16BE.decode(b).0.to_string() }
    } else {
        let (_decoded, _, had_errors) = encoding_rs::UTF_8.decode(buffer);
        if had_errors {
            EncodingInfo { bom_len: 0, decode: |b| encoding_rs::GBK.decode(b).0.to_string() }
        } else {
            EncodingInfo { bom_len: 0, decode: |b| String::from_utf8_lossy(b).to_string() }
        }
    }
}

fn is_cjk_number(c: char) -> bool {
    matches!(c, '零' | '一' | '二' | '三' | '四' | '五' | '六' | '七' | '八' | '九' | '十' | '百' | '千' | '万' | '亿')
}

fn is_chapter_heading(line: &str) -> bool {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return false;
    }
    // Match "第X章", "第X回", "第X节", "第X卷", "第X部分", "第X篇"
    if trimmed.starts_with("第") {
        for kw in &["章", "回", "节", "卷", "部分", "篇"] {
            if let Some(pos) = trimmed[3..].find(kw) {
                let num_part = &trimmed[3..3+pos];
                if !num_part.is_empty() && num_part.chars().all(|c| c.is_numeric() || is_cjk_number(c)) {
                    return true;
                }
            }
        }
    }
    // Match "Chapter X", "CHAPTER X", "chapter X"
    for prefix in &["Chapter ", "CHAPTER ", "chapter ", "Chapitre ", "CHAPITRE "] {
        if trimmed.starts_with(prefix) {
            let rest = &trimmed[prefix.len()..];
            if rest.chars().next().map_or(false, |c| c.is_numeric()) {
                return true;
            }
        }
    }
    // Match "Volume X", "Book X", "Part X"
    for prefix in &["Volume ", "VOLUME ", "Book ", "BOOK ", "Part ", "PART "] {
        if trimmed.starts_with(prefix) {
            let rest = &trimmed[prefix.len()..];
            if rest.chars().next().map_or(false, |c| c.is_numeric()) {
                return true;
            }
        }
    }
    false
}

// ── Chapter scanning ──
// Strategy: use the raw byte buffer to find \n (0x0A) positions for exact
// line-start byte offsets. Then scan the decoded text for chapter headings.

#[tauri::command]
async fn parse_chapters(path: String) -> Result<Vec<ChapterEntry>, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在: {}", path));
    }

    let metadata = fs::metadata(p).map_err(|e| format!("读取文件信息失败: {}", e))?;
    let file_size = metadata.len();

    let mut file = fs::File::open(p).map_err(|e| format!("打开文件失败: {}", e))?;
    let mut buffer = Vec::with_capacity(file_size as usize);
    file.read_to_end(&mut buffer).map_err(|e| format!("读取文件失败: {}", e))?;

    let enc = detect_encoding(&buffer);
    let text = (enc.decode)(&buffer[enc.bom_len..]);
    let byte_offset_base = enc.bom_len as u64;

    // Find exact \n byte positions in raw buffer (works for UTF-8 & GBK)
    let content_buf = &buffer[enc.bom_len..];
    let mut line_starts: Vec<u64> = vec![0u64];
    for (i, &b) in content_buf.iter().enumerate() {
        if b == 0x0A {
            line_starts.push((i + 1) as u64);
        }
    }

    let mut chapters: Vec<ChapterEntry> = Vec::new();
    let mut line_idx: usize = 0;

    for line in text.lines() {
        if line_idx >= line_starts.len() {
            break;
        }
        if is_chapter_heading(line) {
            let raw_off = line_starts[line_idx] + byte_offset_base;
            chapters.push(ChapterEntry {
                title: line.trim().to_string(),
                offset: raw_off.min(file_size),
                length: 0,
            });
        }
        line_idx += 1;
    }

    // Fallback: if no chapters found, treat whole file as a single virtual chapter
    if chapters.is_empty() {
        let content_len = file_size.saturating_sub(byte_offset_base);
        chapters.push(ChapterEntry {
            title: "全文".to_string(),
            offset: byte_offset_base,
            length: content_len,
        });
        return Ok(chapters);
    }

    // Fill in lengths from this chapter's offset to the next chapter's offset
    for i in 0..chapters.len() {
        let end = if i + 1 < chapters.len() {
            chapters[i + 1].offset.min(file_size)
        } else {
            file_size
        };
        chapters[i].length = end.saturating_sub(chapters[i].offset);
    }

    Ok(chapters)
}

// ── Read chapter content ──

#[tauri::command]
async fn read_chapter(path: String, offset: u64, length: u64) -> Result<String, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在: {}", path));
    }

    let metadata = fs::metadata(p).map_err(|e| format!("读取文件信息失败: {}", e))?;
    let file_size = metadata.len();

    // Clamp offset and length to file bounds
    let offset = offset.min(file_size);
    let length = length.min(file_size.saturating_sub(offset));

    if length == 0 {
        return Ok(String::new());
    }

    let mut file = fs::File::open(p).map_err(|e| format!("打开文件失败: {}", e))?;
    file.seek(SeekFrom::Start(offset)).map_err(|e| format!("定位文件失败: {}", e))?;

    let mut buffer = vec![0u8; length as usize];
    let bytes_read = file.read(&mut buffer).map_err(|e| format!("读取文件失败: {}", e))?;
    buffer.truncate(bytes_read);

    if buffer.is_empty() {
        return Ok(String::new());
    }

    let enc = detect_encoding(&buffer);
    let text = (enc.decode)(&buffer);
    Ok(text)
}

// ── Create Sticker Window ──

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize)]
struct StickerData {
    id: String,
    title: String,
    content: String,
    x: f64,
    y: f64,
}

#[tauri::command]
async fn open_folder(path: String) -> Result<(), String> {
    #[cfg(debug_assertions)]
    println!("[打开文件夹] 路径: {}", path);
    
    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        let status = Command::new("open")
            .arg(&path)
            .status()
            .map_err(|e| format!("执行 open 命令失败: {}", e))?;
        
        if !status.success() {
            return Err(format!("open 命令执行失败，退出代码: {:?}", status.code()));
        }
    }
    
    Ok(())
}

#[tauri::command]
async fn create_sticker_window(app_handle: tauri::AppHandle, data: StickerData) -> Result<(), String> {
    println!("正在创建便签窗口: {:?}", data);
    
    let window_label = format!("sticker-{}", data.id);
    
    // 检查窗口是否已存在
    if let Some(_) = app_handle.get_webview_window(&window_label) {
        return Err(format!("便签窗口已存在: {}", window_label));
    }
    
    // 获取主窗口位置，计算便签窗口在主窗口中间位置
    let (pos_x, pos_y) = if let Some(main_window) = app_handle.get_webview_window("main") {
        if let Ok(main_pos) = main_window.outer_position() {
            if let Ok(main_size) = main_window.outer_size() {
                if let Ok(scale_factor) = main_window.scale_factor() {
                    // 计算便签窗口在主窗口中间的位置
                    let sticker_width = 300.0;
                    let sticker_height = 350.0;
                    let main_x = main_pos.x as f64 / scale_factor;
                    let main_y = main_pos.y as f64 / scale_factor;
                    let main_width = main_size.width as f64 / scale_factor;
                    let main_height = main_size.height as f64 / scale_factor;
                    let x = main_x + (main_width - sticker_width) / 2.0;
                    let y = main_y + (main_height - sticker_height) / 2.0;
                    (x, y)
                } else {
                    (100.0, 100.0)
                }
            } else {
                (100.0, 100.0)
            }
        } else {
            (100.0, 100.0)
        }
    } else {
        (100.0, 100.0)
    };
    
    // 构建带参数的 URL
    let encoded_title = urlencoding::encode(&data.title);
    let encoded_content = urlencoding::encode(&data.content);
    let url = format!("sticker.html?id={}&title={}&content={}", 
                     data.id, encoded_title, encoded_content);
    
    // 创建便签窗口 - 用系统标题栏确保可靠
    let window_builder = tauri::WebviewWindowBuilder::new(
        &app_handle,
        &window_label,
        tauri::WebviewUrl::App(url.into())
    )
    .title(&data.title)
    .inner_size(300.0, 350.0)
    .position(pos_x, pos_y)
    .decorations(true)
    .always_on_top(true)
    .resizable(false)
    .title_bar_style(tauri::TitleBarStyle::Transparent)
    .skip_taskbar(true)
    .minimizable(false);
    
    // macOS 特定：设置窗口为辅助窗口（不在程序坞显示）
    #[cfg(target_os = "macos")]
    let window_builder = window_builder
        .visible_on_all_workspaces(true)
        .focused(false);
    
    let _window = window_builder
        .build()
        .map_err(|e| {
            println!("创建窗口失败: {:?}", e);
            format!("创建便签窗口失败: {}", e)
        })?;

    println!("便签窗口创建成功!");
    Ok(())
}

#[tauri::command]
async fn set_close_behavior(minimize: bool) -> Result<(), String> {
    CLOSE_BEHAVIOR.store(minimize, Ordering::Relaxed);
    #[cfg(debug_assertions)]
    println!("[设置] 关闭行为: {}", if minimize { "最小化" } else { "退出" });
    Ok(())
}

#[tauri::command]
async fn close_sticker_window(app_handle: tauri::AppHandle, id: String) -> Result<(), String> {
    let window_label = format!("sticker-{}", id);
    if let Some(window) = app_handle.get_webview_window(&window_label) {
        window.close().map_err(|e| format!("关闭便签窗口失败: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
async fn close_all_sticker_windows(app_handle: tauri::AppHandle) -> Result<(), String> {
    #[cfg(debug_assertions)]
    println!("[关闭] 关闭所有便签窗口");
    for i in 1..=100 {
        let label = format!("sticker-{}", i);
        if let Some(sticker) = app_handle.get_webview_window(&label) {
            let _ = sticker.close();
        }
    }
    Ok(())
}

// ── Copy file (existing) ──

#[tauri::command]
async fn copy_file(src: String, dest: String) -> Result<u64, String> {
    let src_path = Path::new(&src);
    let dest_path = Path::new(&dest);

    if !src_path.exists() {
        return Err(format!("源文件不存在: {}", src));
    }

    if let Some(parent) = dest_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {}", e))?;
    }

    fs::copy(src_path, dest_path).map_err(|e| format!("复制文件失败: {}", e))
}

// ── Create file ──

#[tauri::command]
async fn create_file(path: String) -> Result<(), String> {
    println!("[create_file] 收到请求, path: {}", path);
    let file_path = std::path::Path::new(&path);
    println!("[create_file] 文件路径: {:?}", file_path);
    
    if let Some(parent) = file_path.parent() {
        println!("[create_file] 父目录: {:?}", parent);
        fs::create_dir_all(parent).map_err(|e| {
            println!("[create_file] 创建父目录失败: {}", e);
            format!("创建目录失败: {}", e)
        })?;
    }
    
    fs::write(file_path, "").map_err(|e| {
        println!("[create_file] 写入文件失败: {}", e);
        format!("创建文件失败: {}", e)
    })?;
    
    println!("[create_file] 文件创建成功");
    Ok(())
}

// ── Create directory ──

#[tauri::command]
async fn create_dir(path: String) -> Result<(), String> {
    println!("[create_dir] 收到请求, path: {}", path);
    let dir_path = std::path::Path::new(&path);
    println!("[create_dir] 目录路径: {:?}", dir_path);
    
    fs::create_dir_all(dir_path).map_err(|e| {
        println!("[create_dir] 创建目录失败: {}", e);
        format!("创建目录失败: {}", e)
    })?;
    
    println!("[create_dir] 目录创建成功");
    Ok(())
}

// ── Read file preview (existing) ──

#[tauri::command]
async fn read_file_preview(path: String, max_bytes: Option<u32>) -> Result<String, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在: {}", path));
    }

    let limit = max_bytes.unwrap_or(1024 * 1024) as u64;
    let metadata = fs::metadata(p).map_err(|e| format!("读取文件信息失败: {}", e))?;
    let file_size = metadata.len();
    let read_size = file_size.min(limit);

    let mut file = fs::File::open(p).map_err(|e| format!("打开文件失败: {}", e))?;
    let mut buffer = vec![0u8; read_size as usize];
    file.read_exact(&mut buffer).map_err(|e| format!("读取文件失败: {}", e))?;

    let (text, _encoding) = if buffer.starts_with(&[0xEF, 0xBB, 0xBF]) {
        (String::from_utf8_lossy(&buffer[3..]).to_string(), "UTF-8")
    } else if buffer.starts_with(&[0xFF, 0xFE]) {
        let (decoded, _, _) = encoding_rs::UTF_16LE.decode(&buffer[2..]);
        (decoded.to_string(), "UTF-16LE")
    } else if buffer.starts_with(&[0xFE, 0xFF]) {
        let (decoded, _, _) = encoding_rs::UTF_16BE.decode(&buffer[2..]);
        (decoded.to_string(), "UTF-16BE")
    } else {
        let (decoded, _, had_errors) = encoding_rs::UTF_8.decode(&buffer);
        if had_errors {
            let (decoded, _, _) = encoding_rs::GBK.decode(&buffer);
            (decoded.to_string(), "GBK")
        } else {
            (decoded.to_string(), "UTF-8")
        }
    };

    Ok(text)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // 1. 初始化 AppData 目录
            let app_data_dir = app.path().app_data_dir()?;
            
            #[cfg(debug_assertions)]
            println!("[初始化] AppData 目录: {:?}", app_data_dir);
            
            if !app_data_dir.exists() {
                #[cfg(debug_assertions)]
                println!("[初始化] 正在创建 AppData 目录...");
                
                fs::create_dir_all(&app_data_dir)?;
                
                #[cfg(debug_assertions)]
                println!("[初始化] AppData 目录创建成功!");
            } else {
                #[cfg(debug_assertions)]
                println!("[初始化] AppData 目录已存在");
            }
            
            // 2. 初始化 Documents/PandaEditor 目录
            let home_dir = app.path().home_dir()?;
            let panda_editor_dir = home_dir.join("Documents").join("PandaEditor");
            
            #[cfg(debug_assertions)]
            println!("[初始化] PandaEditor 目录: {:?}", panda_editor_dir);
            
            if !panda_editor_dir.exists() {
                #[cfg(debug_assertions)]
                println!("[初始化] 正在创建 PandaEditor 目录...");
                
                fs::create_dir_all(&panda_editor_dir)?;
                
                #[cfg(debug_assertions)]
                println!("[初始化] PandaEditor 目录创建成功!");
            } else {
                #[cfg(debug_assertions)]
                println!("[初始化] PandaEditor 目录已存在");
            }
            
            // 3. 初始化 workspace 子目录
            let workspace_dir = panda_editor_dir.join("workspace");
            if !workspace_dir.exists() {
                #[cfg(debug_assertions)]
                println!("[初始化] 正在创建 workspace 目录...");
                fs::create_dir_all(&workspace_dir)?;
                #[cfg(debug_assertions)]
                println!("[初始化] workspace 目录创建成功!");
            } else {
                #[cfg(debug_assertions)]
                println!("[初始化] workspace 目录已存在");
            }
            
            // 4. 初始化 shelf 子目录
            let shelf_dir = panda_editor_dir.join("shelf");
            if !shelf_dir.exists() {
                #[cfg(debug_assertions)]
                println!("[初始化] 正在创建 shelf 目录...");
                fs::create_dir_all(&shelf_dir)?;
                #[cfg(debug_assertions)]
                println!("[初始化] shelf 目录创建成功!");
            } else {
                #[cfg(debug_assertions)]
                println!("[初始化] shelf 目录已存在");
            }
            
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if CLOSE_BEHAVIOR.load(Ordering::Relaxed) {
                    // 最小化模式
                    #[cfg(debug_assertions)]
                    println!("[窗口事件] 最小化到程序坞");
                    api.prevent_close();
                    let _ = window.minimize();
                } else {
                    // 退出模式：关便签 → 退进程
                    #[cfg(debug_assertions)]
                    println!("[窗口事件] 退出程序");
                    let app_handle = window.app_handle();
                    for i in 1..=100 {
                        let label = format!("sticker-{}", i);
                        if let Some(sticker) = app_handle.get_webview_window(&label) {
                            let _ = sticker.close();
                        }
                    }
                    // 显式退出应用（macOS 关闭窗口不等同于退出）
                    app_handle.exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            copy_file,
            read_file_preview,
            parse_chapters,
            create_file,
            create_dir,
            read_chapter,
            create_sticker_window,
            close_sticker_window,
            close_all_sticker_windows,
            set_close_behavior,
            open_folder,
        ])
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            match event {
                tauri::RunEvent::Ready => {
                    #[cfg(debug_assertions)]
                    println!("[应用事件] 应用已就绪");
                }
                tauri::RunEvent::ExitRequested { .. } => {
                    #[cfg(debug_assertions)]
                    println!("[应用事件] 退出请求");
                }
                #[cfg(target_os = "macos")]
                tauri::RunEvent::Reopen { .. } => {
                    #[cfg(debug_assertions)]
                    println!("[应用事件] 重新打开应用");
                    if let Some(window) = app.get_webview_window("main") {
                        // 无论是否有其他可见窗口，都尝试取消主窗口的最小化并聚焦
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                _ => {}
            }
        });
}
