param([string]$Zig = 'zig', [switch]$Schur)
Push-Location $PSScriptRoot
try {
    & $Zig c++ -target wasm32-freestanding -O3 -nostdlib '-Wl,--no-entry' '-Wl,--strip-debug' '-Wl,--export=init' '-Wl,--export=tick' '-Wl,--export=current' ports.cpp -o ports.wasm
    if ($LASTEXITCODE) { throw 'WASM compile failed' }
    node check.cjs
    if ($LASTEXITCODE) { throw 'WDF test failed' }
    node specialize.cjs
    if ($LASTEXITCODE) { throw 'Sparse generation failed' }
    node schur.cjs
    if ($LASTEXITCODE) { throw 'Schur generation failed' }
    $exports = 'setup elem pin tap press start render probes residual voltage edges iterations generic specialization reducePitch pitchReduced driver cones acceptedSteps capCurrent oscillatorSteps capacitorProbe transistorProbe resetSample followPulse pulseMetric edgeMode edgeCount edgeOffset dividerState'.Split(' ') | ForEach-Object { "-Wl,--export=$_" }
    $outputName = 'mna.wasm'
    if ($Schur) {
        $outputName = 'schur.wasm'
        $exports += '-DSTUDY_SCHUR'
        $exports += '-Wl,--export=schurMode'
    }
    & $Zig c++ -target wasm32-freestanding -O3 -nostdlib '-Wl,--no-entry' '-Wl,--strip-debug' -mbulk-memory '-Wl,--export=localNewton' '-Wl,--export=controlG' '-Wl,--export=commonAir' @exports mna.cpp -o $outputName
    if ($LASTEXITCODE) { throw 'MNA build failed' }
    if ($Schur) {
        node test-schur.cjs
        if ($LASTEXITCODE) { throw 'Schur comparison failed' }
        node schur-events.cjs
        if ($LASTEXITCODE) { throw 'Schur event audit failed' }
        return
    }
    $payload = [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PSScriptRoot/mna.wasm"))
    Set-Content -Encoding ascii -LiteralPath wasm.js -Value "const KDD_WASM='$payload';"
    node compare.cjs
    if ($LASTEXITCODE) { throw 'MNA test failed' }
} finally { Pop-Location }
