# build_msix.ps1 과 build_itch.ps1 이 함께 쓰는 함수
$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$ExeName = '2D Arcade Fight.exe'
$Unpacked = Join-Path $Root 'dist\win-unpacked'
$BuildStamp = Join-Path $Root 'dist\win-unpacked.version'

function Assert-Exit([string]$What) {
    if ($LASTEXITCODE -ne 0) { throw "$What 실패 (종료 코드 $LASTEXITCODE)" }
}

# package.json, package-lock.json, www/data.js 의 버전을 함께 바꾼다
function Set-GameVersion([string]$Version) {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "버전은 3.1.2 같은 형식이어야 합니다: $Version" }
    Push-Location $Root
    try { & npm.cmd version $Version --no-git-tag-version --allow-same-version | Out-Null; Assert-Exit 'npm version' }
    finally { Pop-Location }
    $file = Join-Path $Root 'www\data.js'
    $text = [IO.File]::ReadAllText($file)
    $text = [regex]::Replace($text, 'APP_VERSION: "[^"]+"', "APP_VERSION: `"$Version`"")
    [IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
}

function Get-GameVersion {
    $pkg = ([IO.File]::ReadAllText((Join-Path $Root 'package.json')) | ConvertFrom-Json).version
    $data = [regex]::Match([IO.File]::ReadAllText((Join-Path $Root 'www\data.js')), 'APP_VERSION: "([^"]+)"').Groups[1].Value
    if ($pkg -ne $data) { throw "버전이 서로 다릅니다: package.json $pkg, www/data.js $data. -Version 으로 함께 맞추세요." }
    if ($pkg -notmatch '^\d+\.\d+\.\d+$') { throw "지원하지 않는 버전 형식입니다: $pkg" }
    $pkg
}

# dist\win-unpacked 에 실행 폴더(exe, DLL, resources)를 만든다
function Build-Game([string]$Version, [switch]$SkipBuild) {
    if ($SkipBuild) {
        $built = if (Test-Path $BuildStamp) { (Get-Content $BuildStamp -Raw).Trim() } else { '없음' }
        if ($built -ne $Version) { throw "기존 빌드($built)가 현재 버전($Version)과 다릅니다. -SkipBuild 없이 실행하세요." }
    }
    else {
        Push-Location $Root
        try {
            if (-not (Test-Path 'node_modules\electron-builder')) { & npm.cmd ci --no-audit --no-fund; Assert-Exit 'npm ci' }
            foreach ($old in $Unpacked, $BuildStamp) { if (Test-Path $old) { Remove-Item $old -Recurse -Force } }
            $env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
            & npx.cmd electron-builder --win dir --x64 --publish never; Assert-Exit 'electron-builder'
        }
        finally { Pop-Location }
        Set-Content $BuildStamp $Version -Encoding ascii
    }
    foreach ($need in $ExeName, 'ffmpeg.dll', 'icudtl.dat', 'resources\app.asar') {
        if (-not (Test-Path (Join-Path $Unpacked $need))) { throw "빌드 결과에 $need 파일이 없습니다: $Unpacked" }
    }
}
