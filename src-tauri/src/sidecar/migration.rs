//! Publish each file only after a complete, synced copy. The primary database
//! is the commit point. Rollback never recursively removes a destination tree.
use super::{are_paths_mutually_nested, generate_hex_token, normalize_path_for_comparison};
use std::fs::{self, File, Metadata};
use std::io::{self, Read};
use std::path::{Path, PathBuf};

pub(super) fn metadata(path: &Path) -> Result<Option<Metadata>, String> {
    let meta = match fs::symlink_metadata(path) {
        Ok(m) => m,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("读取文件属性失败 {}: {e}", path.display())),
    };
    #[cfg(windows)]
    let reparse = {
        use std::os::windows::fs::MetadataExt;
        meta.file_attributes()
            & windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT
            != 0
    };
    #[cfg(not(windows))]
    let reparse = false;
    if reparse || meta.is_symlink() || !(meta.is_file() || meta.is_dir()) {
        return Err(format!("不支持链接或特殊文件 {}", path.display()));
    }
    Ok(Some(meta))
}

fn same_content(a: &Path, b: &Path) -> io::Result<bool> {
    let mut a = File::open(a)?;
    let mut b = File::open(b)?;
    let (mut left, mut right) = ([0u8; 16384], [0u8; 16384]);
    loop {
        let n = a.read(&mut left)?;
        if n == 0 {
            return Ok(b.read(&mut right[..1])? == 0);
        }
        b.read_exact(&mut right[..n])?;
        if left[..n] != right[..n] {
            return Ok(false);
        }
    }
}

#[cfg(windows)]
fn publish(temp: &Path, dst: &Path) -> io::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::MoveFileW;
    let wide = |p: &Path| p.as_os_str().encode_wide().chain([0]).collect::<Vec<_>>();
    let (from, to) = (wide(temp), wide(dst));
    // SAFETY: both NUL-terminated buffers live through this call. Unlike
    // std::fs::rename, MoveFileW never replaces an existing destination.
    if unsafe { MoveFileW(from.as_ptr(), to.as_ptr()) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

#[cfg(not(windows))]
fn publish(temp: &Path, dst: &Path) -> io::Result<()> {
    fs::hard_link(temp, dst)
}

#[must_use = "commit after both startup and preference save, or roll back after shutdown"]
#[derive(Default, Debug)]
pub(crate) struct Migration {
    files: Vec<PathBuf>,
    dirs: Vec<PathBuf>,
}

type Copier = dyn Fn(&Path, &mut File) -> io::Result<u64>;

impl Migration {
    fn copy(
        &mut self,
        src: &Path,
        dst: &Path,
        copy: &Copier,
        database: bool,
    ) -> Result<(), String> {
        let Some(meta) = metadata(src)? else {
            return Err(format!("迁移时源文件已消失 {}", src.display()));
        };
        let existing = metadata(dst)?;
        if meta.is_dir() && !database {
            match existing {
                None => {
                    fs::create_dir(dst)
                        .map_err(|e| format!("创建目录失败 {}: {e}", dst.display()))?;
                    self.dirs.push(dst.to_owned());
                }
                Some(m) if m.is_dir() => {}
                _ => return Err(format!("目标目录冲突 {}", dst.display())),
            }
            for entry in
                fs::read_dir(src).map_err(|e| format!("读取源目录失败 {}: {e}", src.display()))?
            {
                let entry = entry.map_err(|e| format!("读取源目录项失败: {e}"))?;
                self.copy(&entry.path(), &dst.join(entry.file_name()), copy, false)?;
            }
            return Ok(());
        }
        if !meta.is_file() {
            return Err(format!("无效的数据库文件 {}", src.display()));
        }
        if let Some(m) = existing {
            if !database
                && m.is_file()
                && meta.len() == m.len()
                && same_content(src, dst).map_err(|e| format!("核对已有文件失败: {e}"))?
            {
                return Ok(());
            }
            return Err(format!("目标已有冲突文件，未覆盖 {}", dst.display()));
        }
        let tmp = dst.with_file_name(format!(".kn-migrate-{}.tmp", generate_hex_token()));
        let mut out = File::create_new(&tmp).map_err(|e| format!("创建迁移暂存文件失败: {e}"))?;
        self.files.push(tmp.clone());
        let n = copy(src, &mut out).map_err(|e| format!("复制失败 {}: {e}", src.display()))?;
        out.sync_all().map_err(|e| format!("写入磁盘失败: {e}"))?;
        if n != meta.len() || out.metadata().map_err(|e| e.to_string())?.len() != n {
            return Err(format!("复制长度不匹配 {}", src.display()));
        }
        drop(out);
        publish(&tmp, dst).map_err(|e| format!("发布迁移文件失败 {}: {e}", dst.display()))?;
        self.files.push(dst.to_owned());
        #[cfg(not(windows))]
        fs::remove_file(&tmp).map_err(|e| format!("清理暂存文件失败: {e}"))?;
        Ok(())
    }

    pub(crate) fn commit(self) -> bool {
        !self.files.is_empty()
    }

    pub(crate) fn rollback(self, mut error: String) -> String {
        for file in self.files.iter().rev() {
            if let Err(e) = fs::remove_file(file) {
                if e.kind() != io::ErrorKind::NotFound {
                    error.push_str(&format!("；未清理 {}: {e}", file.display()));
                }
            }
        }
        for dir in self.dirs.iter().rev() {
            if let Err(e) = fs::remove_dir(dir) {
                error.push_str(&format!("；未清理 {}: {e}", dir.display()));
            }
        }
        error
    }
}

pub(crate) fn migrate_data_dir_non_destructive(
    old: &Path,
    new: &Path,
) -> Result<Migration, String> {
    migrate(old, new, &|src, dst| io::copy(&mut File::open(src)?, dst))
}

fn migrate(old: &Path, new: &Path, copy: &Copier) -> Result<Migration, String> {
    if normalize_path_for_comparison(old) == normalize_path_for_comparison(new) {
        return Ok(Migration::default());
    }
    if are_paths_mutually_nested(old, new) {
        return Err("目标数据目录不能与当前数据目录相互嵌套".into());
    }
    metadata(old)?;
    metadata(new)?;
    if let Some(m) = metadata(&new.join("learning_agent.db"))? {
        return if m.is_file() && m.len() > 0 {
            Ok(Migration::default())
        } else {
            Err("目标数据库无效".into())
        };
    }
    if !metadata(&old.join("learning_agent.db"))?.is_some_and(|m| m.is_file() && m.len() > 0) {
        return Err("源数据库缺失或为空，已取消迁移".into());
    }
    fs::create_dir_all(new).map_err(|e| format!("创建目标目录失败: {e}"))?;
    let mut txn = Migration::default();
    let result = (|| {
        for name in ["source_objects", "note_attachments", "secrets"] {
            let src = old.join(name);
            if let Some(m) = metadata(&src)? {
                if !m.is_dir() {
                    return Err(format!("原件目录无效 {}", src.display()));
                }
                txn.copy(&src, &new.join(name), copy, false)?;
            }
        }
        for name in [
            "learning_agent.db-wal",
            "learning_agent.db-shm",
            "learning_agent.db",
        ] {
            if metadata(&new.join(name))?.is_some() {
                return Err(format!("目标目录已有 {name}，已停止迁移"));
            }
            let src = old.join(name);
            if metadata(&src)?.is_some() || name == "learning_agent.db" {
                txn.copy(&src, &new.join(name), copy, true)?;
            }
        }
        Ok(())
    })();
    if let Err(err) = result {
        return Err(txn.rollback(err));
    }
    // These two paths were absent before migration. A trial Sidecar startup
    // may create them even when the offline source had no WAL.
    for name in ["learning_agent.db-wal", "learning_agent.db-shm"] {
        let path = new.join(name);
        if !txn.files.contains(&path) {
            txn.files.push(path);
        }
    }
    Ok(txn)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn copy_faults_never_publish_partial_db_or_remove_existing_assets() {
        for failing in [
            "payload",
            "learning_agent.db-wal",
            "learning_agent.db",
            "short-copy",
        ] {
            let root = std::env::temp_dir().join(generate_hex_token());
            let (old, new) = (root.join("source"), root.join("target"));
            for dir in [&old, &new] {
                fs::create_dir_all(dir.join("source_objects")).unwrap();
                fs::write(dir.join("source_objects/original"), b"preserve").unwrap();
            }
            fs::write(new.join("source_objects/other"), b"unrelated").unwrap();
            fs::write(old.join("source_objects/payload"), b"document").unwrap();
            fs::write(old.join("learning_agent.db-wal"), b"wal").unwrap();
            fs::write(old.join("learning_agent.db"), b"complete-db").unwrap();
            let error = migrate(&old, &new, &move |src, out| {
                if src.ends_with(failing)
                    || (failing == "short-copy" && src.ends_with("learning_agent.db"))
                {
                    out.write_all(b"x")?;
                    if failing == "short-copy" {
                        return Ok(1);
                    }
                    return Err(io::Error::other("simulated disk full"));
                }
                io::copy(&mut File::open(src)?, out)
            })
            .unwrap_err();
            assert!(error.contains("disk full") || error.contains("长度不匹配"));
            assert_eq!(fs::read_dir(&new).unwrap().count(), 1);
            assert_eq!(fs::read_dir(new.join("source_objects")).unwrap().count(), 2);
            assert_eq!(
                fs::read(new.join("source_objects/original")).unwrap(),
                b"preserve"
            );
            assert_eq!(
                fs::read(new.join("source_objects/other")).unwrap(),
                b"unrelated"
            );
            assert!(migrate_data_dir_non_destructive(&old, &new)
                .unwrap()
                .commit());
            assert_eq!(
                fs::read(new.join("learning_agent.db")).unwrap(),
                b"complete-db"
            );
            fs::remove_dir_all(root).unwrap();
        }
    }

    #[test]
    fn failed_trial_start_or_preferences_save_rolls_back_before_retry() {
        let root = std::env::temp_dir().join(generate_hex_token());
        let (old, new) = (root.join("source"), root.join("target"));
        fs::create_dir_all(&old).unwrap();
        fs::create_dir_all(&new).unwrap();
        fs::write(new.join("user-file"), b"keep").unwrap();
        for failure in ["start", "save preferences"] {
            fs::write(old.join("learning_agent.db"), failure).unwrap();
            let migration = migrate_data_dir_non_destructive(&old, &new).unwrap();
            assert_eq!(
                fs::read(new.join("learning_agent.db")).unwrap(),
                failure.as_bytes()
            );
            fs::write(new.join("learning_agent.db-wal"), b"trial").unwrap();
            fs::write(new.join("learning_agent.db-shm"), b"trial").unwrap();
            assert_eq!(migration.rollback(failure.into()), failure);
            assert_eq!(fs::read_dir(&new).unwrap().count(), 1);
            assert_eq!(fs::read(new.join("user-file")).unwrap(), b"keep");
        }
        fs::write(old.join("learning_agent.db"), b"latest").unwrap();
        assert!(migrate_data_dir_non_destructive(&old, &new)
            .unwrap()
            .commit());
        assert_eq!(fs::read(new.join("learning_agent.db")).unwrap(), b"latest");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn conflicting_keys_and_abandoned_wal_are_not_overwritten() {
        let root = std::env::temp_dir().join(generate_hex_token());
        let (old, new) = (root.join("source"), root.join("target"));
        for dir in [&old, &new] {
            fs::create_dir_all(dir.join("secrets")).unwrap();
        }
        fs::write(old.join("learning_agent.db"), b"database").unwrap();
        fs::write(old.join("secrets/vault.key"), b"abc").unwrap();
        fs::write(new.join("secrets/vault.key"), b"xyz").unwrap();
        assert!(migrate_data_dir_non_destructive(&old, &new).is_err());
        assert_eq!(fs::read(new.join("secrets/vault.key")).unwrap(), b"xyz");
        fs::write(new.join("secrets/vault.key"), b"abc").unwrap();
        fs::write(new.join("learning_agent.db-wal"), b"other-db").unwrap();
        assert!(migrate_data_dir_non_destructive(&old, &new).is_err());
        assert_eq!(
            fs::read(new.join("learning_agent.db-wal")).unwrap(),
            b"other-db"
        );
        assert!(!new.join("learning_agent.db").exists());
        fs::remove_dir_all(root).unwrap();
    }
}
