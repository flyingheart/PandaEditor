// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{fs, io::{Read, Seek, SeekFrom}, path::Path};
use serde::Serialize;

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
// Strategy: use the raw byte buffer to find \\n (0x0A) positions for exact
// line-start byte offsets. Then scan the decoded text for chapter headings.
// This is accurate for UTF-8 and GBK (both use 0x0A for newlines).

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

    // Find exact \\n byte positions in raw buffer (works for UTF-8 & GBK)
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
    let file_path = std::path::Path::new(&path);
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {}", e))?;
    }
    fs::write(file_path, "").map_err(|e| format!("创建文件失败: {}", e))?;
    Ok(())
}

// ── Create directory ──

#[tauri::command]
async fn create_dir(path: String) -> Result<(), String> {
    fs::create_dir_all(std::path::Path::new(&path)).map_err(|e| format!("创建目录失败: {}", e))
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
        .invoke_handler(tauri::generate_handler![
            copy_file,
            read_file_preview,
            parse_chapters,
            create_file,
            create_dir,            read_chapter,
        ])
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
