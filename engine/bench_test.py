from bench_server import Handler,ThreadingHTTPServer,threading,root
from pathlib import Path
import os,subprocess
deps=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
os.environ['NODE_PATH']=os.pathsep.join(map(str,[deps]+[d/'node_modules' for d in (deps/'.pnpm').glob('playwright-core@*')]))
os.environ['EXE']=str(next((Path(os.environ['LOCALAPPDATA'])/'ms-playwright').glob('chromium_headless_shell-*/**/chrome-headless-shell.exe')))
with ThreadingHTTPServer(('127.0.0.1',17862),Handler) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:subprocess.run(['node',str(root/'engine/bench-check.cjs')],check=True)
    finally:server.shutdown()
