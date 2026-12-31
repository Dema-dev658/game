<#
.SYNOPSIS
  Microsoft Store 용 .msix 를 만든다. 결과는 dist\msix 폴더에 생긴다.
.EXAMPLE
  .\build_msix.ps1                    # 스토어 업로드용 (서명 없음. 스토어가 무료로 서명한다)
  .\build_msix.ps1 -Version 3.1.2     # 버전을 올리고 바로 빌드
  .\build_msix.ps1 -TestSign          # 내 PC 설치 시험용 (자체 서명)
#>
param(
    [string]$Version,    # 주면 package.json 과 www/data.js 의 버전을 함께 바꾼다
    [switch]$TestSign,   # 자체 서명 인증서로 서명한다
    [switch]$SkipBuild   # 같은 버전의 dist\win-unpacked 를 다시 쓴다
)
. "$PSScriptRoot\packaging\common.ps1"

# Windows SDK 를 먼저 찾고, 없으면 electron-builder 가 받아 둔 Microsoft 도구를 쓴다
function Find-SdkTool([string]$Name) {
    $places = @(
        "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\$Name"
        "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign\*\windows-10\x64\$Name"
    )
    foreach ($place in $places) {
        $hit = Get-ChildItem $place -ErrorAction SilentlyContinue |
            Sort-Object { $_.VersionInfo.FileVersionRaw } -Descending |
            Where-Object { (Get-AuthenticodeSignature $_.FullName).Status -eq 'Valid' } | Select-Object -First 1
        if ($hit) { return $hit.FullName }
    }
    throw "$Name 을 찾을 수 없습니다. Windows SDK 를 설치하세요:`n  winget install --id Microsoft.WindowsSDK.10.0.26100 -e"
}

$makeappx = Find-SdkTool 'makeappx.exe'
if ($TestSign) { $signtool = Find-SdkTool 'signtool.exe' }
Write-Host "makeappx: $makeappx"

if ($Version) { Set-GameVersion $Version }
$Version = Get-GameVersion
$msixVersion = "$Version.0"
Build-Game $Version -SkipBuild:$SkipBuild

# 패키지에 넣을 파일을 모은다
$out = Join-Path $Root 'dist\msix'
$stage = Join-Path $out 'stage'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force "$stage\app" | Out-Null
Copy-Item "$Unpacked\*" "$stage\app" -Recurse
Copy-Item "$Root\packaging\msix\Assets" $stage -Recurse

$manifest = New-Object Xml.XmlDocument
$manifest.PreserveWhitespace = $true
$manifest.Load("$Root\packaging\msix\AppxManifest.xml")
$identity = $manifest.Package.Identity
$identity.SetAttribute('Version', $msixVersion)
$manifest.Save("$stage\AppxManifest.xml")

# 매니페스트가 가리키는 파일이 실제로 있는지 확인한다
$app = $manifest.Package.Applications.Application
$visual = $app.VisualElements
foreach ($file in $app.Executable, $manifest.Package.Properties.Logo, $visual.Square150x150Logo, $visual.Square44x44Logo, $visual.DefaultTile.Wide310x150Logo) {
    if (-not (Test-Path "$stage\$file")) { throw "매니페스트에 적힌 파일이 없습니다: $file" }
}

$suffix = if ($TestSign) { '_test' } else { '' }
$msix = Join-Path $out "2D-Arcade-Fight_${msixVersion}_x64$suffix.msix"
& $makeappx pack /o /h SHA256 /d $stage /p $msix | Select-Object -Last 3
Assert-Exit 'makeappx'
Remove-Item $stage -Recurse -Force

if ($TestSign) {
    # 서명 인증서의 이름은 매니페스트의 Publisher 와 똑같아야 한다. 한 번 만든 인증서는 다시 쓴다.
    $label = '2D Arcade Fight test signing'
    $cert = Get-ChildItem Cert:\CurrentUser\My |
        Where-Object { $_.Subject -eq $identity.Publisher -and $_.FriendlyName -eq $label -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date).AddDays(7) } |
        Select-Object -First 1
    if (-not $cert) {
        $cert = New-SelfSignedCertificate -Type Custom -Subject $identity.Publisher -FriendlyName $label `
            -KeyUsage DigitalSignature -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(1) `
            -TextExtension '2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}'
    }
    # electron-builder 에 딸린 signtool 은 옆에 있는 옛 DLL 때문에 Windows 11 에서 실패한다.
    # 실행 파일만 따로 복사해 Windows 에 들어 있는 DLL 을 쓰게 한다.
    if ($signtool -like '*\electron-builder\*') {
        $solo = Join-Path $out 'signtool.exe'
        Copy-Item $signtool $solo -Force
        $signtool = $solo
    }
    & $signtool sign /fd SHA256 /sha1 $cert.Thumbprint $msix
    $signed = $LASTEXITCODE -eq 0
    if ($solo) { Remove-Item $solo -Force }
    if (-not $signed) { Remove-Item $msix -Force; throw 'signtool 서명 실패' }
    $cer = Join-Path $out '2D-Arcade-Fight_test.cer'
    Export-Certificate -Cert $cert -FilePath $cer | Out-Null
    Write-Host "`n내 PC 에 설치해 보려면 (1번은 처음 한 번만, 관리자 PowerShell 에서):"
    Write-Host "  1) Import-Certificate -FilePath `"$cer`" -CertStoreLocation Cert:\LocalMachine\TrustedPeople"
    Write-Host "  2) Add-AppxPackage `"$msix`""
    Write-Host "시험이 끝나면 관리자 PowerShell 에서 인증서를 지우세요:"
    Write-Host "  Remove-Item Cert:\LocalMachine\TrustedPeople\$($cert.Thumbprint)"
}
elseif ($identity.Publisher -match '0{8}-0{4}' -or $identity.Name -match 'Placeholder') {
    Write-Warning 'Identity 의 Name/Publisher 가 아직 임시 값입니다. Partner Center 값으로 바꾸기 전에는 스토어에 올릴 수 없습니다 (packaging\msix\AppxManifest.xml).'
}
Write-Host ("`n완료: {0} ({1:N1} MB)" -f $msix, ((Get-Item $msix).Length / 1MB))
