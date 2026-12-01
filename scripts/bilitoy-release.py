"""Build a static game bundle for the bilibili Toy uploader."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile


def release():
    root = Path(__file__).resolve().parents[1]
    output = root / "artifacts" / "bilitoy"
    output.mkdir(parents=True, exist_ok=True)
    archive = output / "yingzhou-zhagang-mahjong-bilitoy.zip"

    with tempfile.TemporaryDirectory(prefix="release-", dir=output) as tmp:
        stage = Path(tmp)
        web = stage / "web"
        subprocess.run([
            shutil.which("pnpm") or "pnpm", "run", "build:web",
            "--mode", "bilitoy", "--outDir", str(web),
        ], cwd=root, check=True)

        if not (web / "index.html").is_file():
            raise RuntimeError("Toy build did not produce index.html")

        staged_archive = stage / archive.name
        weather_mesh_dir = Path("effects/yaotong-weather")
        with zipfile.ZipFile(staged_archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
            for file in sorted(web.rglob("*")):
                relative = file.relative_to(web)
                if relative.parent == weather_mesh_dir and relative.suffix == ".obj":
                    continue  # Toy already receives these meshes in the weather mesh JS chunk.
                if file.is_file():
                    bundle.write(file, relative.as_posix())
        staged_archive.replace(archive)

    print(f"Toy ZIP: {archive} ({archive.stat().st_size / 1_000_000:.1f} MB)")


if __name__ == "__main__":
    release()
