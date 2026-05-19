import { BaseDirectory } from '@tauri-apps/api/path'
import { writeTextFile, readTextFile, exists, mkdir } from '@tauri-apps/plugin-fs'

export async function readJSON<T>(filename: string, fallback: T): Promise<T> {
  try {
    const pathExists = await exists(filename, { baseDir: BaseDirectory.AppData })
    if (pathExists) {
      const content = await readTextFile(filename, { baseDir: BaseDirectory.AppData })
      return JSON.parse(content)
    }
  } catch (e) {
    console.error(`读取 ${filename} 失败:`, e)
  }
  return fallback
}

export async function writeJSON<T>(filename: string, data: T): Promise<void> {
  try {
    // Ensure AppData directory exists
    await mkdir('.', { baseDir: BaseDirectory.AppData, recursive: true }).catch(() => {})
    await writeTextFile(filename, JSON.stringify(data, null, 2), { baseDir: BaseDirectory.AppData })
  } catch (e) {
    console.error(`写入 ${filename} 失败:`, e)
  }
}
