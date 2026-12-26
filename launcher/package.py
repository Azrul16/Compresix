from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def package():
    output = Path("results")
    output.mkdir(exist_ok=True)
    with ZipFile(output / "compresix-chromium.zip", "w", ZIP_DEFLATED) as bundle:
        for entry in [
            "content.js",
            "worker.js",
            "ui.js",
            "index.html",
            "manifest.json",
            "NOTICE.txt",
            *(
                path.relative_to("dist")
                for path in sorted(Path("dist/icons").glob("*.png"))
            ),
        ]:
            bundle.write(Path("dist") / entry, entry)
    with ZipFile(output / "compresix-firefox.zip", "w", ZIP_DEFLATED) as bundle:
        root = output / "firefox"
        for path in sorted(root.rglob("*")):
            if path.is_file():
                bundle.write(path, path.relative_to(root))
    with ZipFile(output / "compresix-engine.zip", "w", ZIP_DEFLATED) as bundle:
        for name in [
            "requirements.txt",
            "LICENSE",
            "README.md",
            "PROGRESS.md",
            "pyproject.toml",
        ]:
            bundle.write(name)
        for folder in ["engine", "server", "launcher"]:
            for file in sorted(Path(folder).glob("*.py")):
                bundle.write(file)


if __name__ == "__main__":
    package()
