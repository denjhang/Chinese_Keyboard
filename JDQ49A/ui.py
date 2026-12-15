from pathlib import Path
import os,subprocess
os.chdir(Path(__file__).resolve().parent)
deps=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
os.environ['NODE_PATH']=os.pathsep.join(map(str,[deps]+[d/'node_modules' for d in (deps/'.pnpm').glob('playwright-core@*')]))
os.environ['EXE']=str(next((Path(os.environ['LOCALAPPDATA'])/'ms-playwright').glob('chromium_headless_shell-*/**/chrome-headless-shell.exe')))
subprocess.run(['node','ui.cjs'],check=True)
