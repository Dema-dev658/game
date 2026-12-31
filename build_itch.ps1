<#
.SYNOPSIS
  itch.io 에 올릴 zip 을 만든다. 결과는 dist\itch 폴더에 생긴다.
.EXAMPLE
  .\build_itch.ps1                  # Windows 판 zip
  .\build_itch.ps1 -Web             # Windows 판 + 웹 판(itch_web.zip)
  .\build_itch.ps1 -WebOnly         # 웹 판만
  .\build_itch.ps1 -Version 3.1.2   # 버전을 올리고 빌드
#>
param(
    [string]$Version,    # 주면 package.json 과 www/data.js 의 버전을 함께 바꾼다
    [switch]$Web,
    [switch]$WebOnly,
    [switch]$SkipBuild   # 같은 버전의 dist\win-unpacked 를 다시 쓴다
)
. "$PSScriptRoot\packaging\common.ps1"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$Exclude = '\.(pdb|map|log|tmp|msix|appx|cer|pfx|ps1|md|yml)$|(^|/)(\.git|\.DS_Store|Thumbs\.db|desktop\.ini|node_modules)(/|$)'

# Compress-Archive 는 경로를 \ 로 적는 경우가 있어 웹 서버에서 깨진다. 항목 이름을 / 로 직접 적는다.
function New-Zip([string]$Source, [string]$Zip, [string]$Prefix = '') {
    if (Test-Path $Zip) { Remove-Item $Zip -Force }
    $base = (Resolve-Path $Source).ProviderPath.TrimEnd('\') + '\'
    $count = 0
    $archive = [IO.Compression.ZipFile]::Open($Zip, 'Create')
    try {
        foreach ($file in Get-ChildItem $Source -Recurse -File -Force) {
            $name = $file.FullName.Substring($base.Length).Replace('\', '/')
            if ($name -match $Exclude) { continue }
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $Prefix + $name, 'Optimal')
            $count++
        }
    }
    finally { $archive.Dispose() }
    Write-Host ("완료: {0} ({1:N1} MB, 파일 {2}개)" -f $Zip, ((Get-Item $Zip).Length / 1MB), $count)
    $count
}

if ($Version) { Set-GameVersion $Version }
$Version = Get-GameVersion
$out = Join-Path $Root 'dist\itch'
New-Item -ItemType Directory -Force $out | Out-Null

if (-not $WebOnly) {
    Build-Game $Version -SkipBuild:$SkipBuild
    [void](New-Zip $Unpacked (Join-Path $out "2D-Arcade-Fight_v${Version}_itch_win.zip") '2D Arcade Fight/')
}
if ($Web -or $WebOnly) {
    # www 는 이미 완성된 HTML5 게임이라 따로 빌드할 것이 없다. index.html 이 zip 맨 위에 있어야 한다.
    $www = Join-Path $Root 'www'
    if (-not (Test-Path "$www\index.html")) { throw 'www\index.html 이 없습니다' }
    $count = New-Zip $www (Join-Path $out 'itch_web.zip')
    if ($count -gt 1000) { Write-Warning "itch.io 웹 게임은 파일 1,000개까지만 됩니다 (현재 $count)" }
}
