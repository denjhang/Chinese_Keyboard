param([string]$Deck='tempo_rc.cir')
$ErrorActionPreference='Stop'
$library=Join-Path $PSScriptRoot '../toolchain/ng41/Library'
$exe=Join-Path $library 'bin/ngspice_con.exe'
if (!(Test-Path -LiteralPath $exe)) {
    throw 'Extract conda-forge win-64/ngspice-exe-41-h295a5eb_0.conda (pkg-*.tar.zst) into toolchain/ng41 first. See README.md.'
}
$previous=@($env:SPICE_LIB_DIR,$env:SPICE_EXEC_DIR,$env:NGSPICE_INPUT_DIR)
Push-Location $PSScriptRoot
try {
    $env:SPICE_LIB_DIR=(Resolve-Path (Join-Path $library 'share/ngspice')).Path
    $env:SPICE_EXEC_DIR=(Resolve-Path (Join-Path $library 'bin')).Path
    $env:NGSPICE_INPUT_DIR=$PSScriptRoot
    $log=[IO.Path]::ChangeExtension($Deck,'.log')
    & $exe -n -b -o $log $Deck
    if ($LASTEXITCODE -ne 0 -or !(Select-String -LiteralPath $log -Pattern 'ngspice-[0-9]+ done') -or (Select-String -LiteralPath $log -Pattern 'simulation.s. aborted|timestep too small|^Error:')) {throw "ngspice failed. See $log"}
} finally {
    $env:SPICE_LIB_DIR,$env:SPICE_EXEC_DIR,$env:NGSPICE_INPUT_DIR=$previous
    Pop-Location
}
