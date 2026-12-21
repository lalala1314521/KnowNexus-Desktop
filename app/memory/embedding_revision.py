"""Content revisions for self-contained local SentenceTransformer encoders."""

import hashlib
import json
import os
import stat
from pathlib import Path

_WEIGHTS = {"model.safetensors", "pytorch_model.bin"}
_TOKENIZERS = {"tokenizer.json", "vocab.txt", "vocab.json", "spiece.model", "tokenizer.model",
               "sentencepiece.bpe.model"}
_MODULES = {"Transformer", "Pooling", "Dense", "Normalize"}


def _local_directory(name: str) -> Path | None:
    """Resolve a local directory or a cached Hub snapshot. Never follow a floating
    model alias again between fingerprinting and loading.
    """
    if not name:
        return None
    path = Path(name)
    if path.is_dir():
        return path.resolve(strict=True)
    if path.is_absolute() or name.count("/") > 1:
        return None
    from huggingface_hub import try_to_load_from_cache

    repo = name if "/" in name else f"sentence-transformers/{name}"
    cached = try_to_load_from_cache(
        repo, "config.json", cache_dir=os.environ.get("SENTENCE_TRANSFORMERS_HOME"),
    )
    # Resolve the directory, not the config symlink into the shared blob store.
    return Path(cached).parent.resolve(strict=True) if isinstance(cached, str) else None


def _assets(root: Path) -> dict[str, tuple]:
    """Only accept a complete torch encoder and known, local module directories."""
    directories = [root]
    modules_file = root / "modules.json"
    if modules_file.is_file():
        modules = json.loads(modules_file.read_bytes())
        if not isinstance(modules, list) or not modules:
            return {}
        for index, module in enumerate(modules):
            if not isinstance(module, dict):
                return {}
            # The import path of built-in modules can change between package
            # versions. Custom modules may refer to assets outside this snapshot.
            module_type = module.get("type")
            if not isinstance(module_type, str) or not module_type.startswith("sentence_transformers."):
                return {}
            kind = module_type.rsplit(".", 1)[-1]
            name = module.get("path")
            if kind not in _MODULES or not isinstance(name, str):
                return {}
            if index == 0 and (name != "" or kind != "Transformer"):
                return {}
            if name:
                directory = root / name
                if Path(name).name != name or not directory.resolve().is_relative_to(root):
                    return {}
                if kind == "Normalize" and not directory.exists():
                    # Normalize has no parameters, so its empty folder is absent on the Hub.
                    continue
                directories.append(directory)

    files = {}
    for directory in directories:
        for path in directory.iterdir():
            # Backends other than torch live in separate subdirectories. Hugging
            # Face snapshots may symlink individual assets to content blobs.
            if path.suffix.lower() not in {
                ".json", ".bin", ".safetensors", ".model", ".txt", ".vocab", ".tiktoken", ".spm", ".bpe",
            }:
                continue
            info = path.stat()
            if not stat.S_ISREG(info.st_mode) or not info.st_size:
                return {}
            key = path.relative_to(root).as_posix()
            files[key] = (info.st_size, info.st_mtime_ns, info.st_ctime_ns, info.st_dev, info.st_ino)
    if ("config.json" not in files or not _WEIGHTS.intersection(files)
            or not _TOKENIZERS.intersection(files) or "adapter_config.json" in files
            or any(name.endswith(".index.json") for name in files)):
        # External base models and sharded/custom layouts need their own verifier.
        return {}
    return files


def _digest(root: Path, assets: dict[str, tuple]) -> str:
    digest = hashlib.sha256(b"knownexus-local-encoder-v1")
    for name in sorted(assets):
        with (root / name).open("rb") as stream:
            content = hashlib.file_digest(stream, "sha256").digest()
        encoded = name.encode("utf-8")
        digest.update(len(encoded).to_bytes(4, "big"))
        digest.update(encoded)
        digest.update(content)
    return "sha256:" + digest.hexdigest()


def load_local_encoder(factory, name: str) -> tuple[object, str | None]:
    """Bind a revision to one load, falling back to a runtime identity on uncertainty."""
    try:
        directory = _local_directory(name)
        assets = _assets(directory) if directory else {}
    except (ImportError, OSError, ValueError, TypeError, RuntimeError):
        assets = {}
    model = factory(str(directory) if assets else name, local_files_only=True)
    if assets:
        try:
            tokenizer = getattr(model, "tokenizer", None)
            tokenizer_path = getattr(tokenizer, "name_or_path", None)
            if isinstance(tokenizer_path, str) and tokenizer_path and Path(tokenizer_path).resolve() != directory:
                # A separate tokenizer can change without touching the model folder.
                return model, None
            revision = _digest(directory, assets)
            # Stat metadata guards against concurrent changes. It never establishes
            # identity or permits reusing a hash from a previous model load.
            if _assets(directory) == assets:
                return model, revision
        except (OSError, ValueError, TypeError, RuntimeError):
            pass
    return model, None
