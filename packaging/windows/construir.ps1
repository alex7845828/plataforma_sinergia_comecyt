$sourceDir = $PSScriptRoot
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $sourceDir '../..')).Path
$backend = Join-Path $repo 'Comecyt/Comecyt/Backend'
$frontend = Join-Path $repo 'Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales'
$buildDir = Join-Path $sourceDir ('work/build-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$stage = Join-Path $buildDir 'payload'
$output = Join-Path $repo 'entregables'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
New-Item -ItemType Directory -Force $stage,$output | Out-Null
$env:VITE_API_URL = ''
Push-Location $frontend
try { & npm.cmd run build; if ($LASTEXITCODE) { throw 'Falló la compilación de la interfaz.' } } finally { Pop-Location; Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force "$stage/app/Backend","$stage/runtime","$stage/licenses","$stage/mariadb/bin" | Out-Null
foreach ($folder in @('config','controllers','middleware','routes','scripts','services','assets')) {
 Copy-Item -LiteralPath (Join-Path $backend $folder) -Destination "$stage/app/Backend/$folder" -Recurse
}
foreach ($file in @('index.js','package.json','package-lock.json')) { Copy-Item -LiteralPath (Join-Path $backend $file) -Destination "$stage/app/Backend/$file" }
# No se copian .env, bases de datos, cuentas ni archivos de alumnos.
Push-Location "$stage/app/Backend"
try { & npm.cmd ci --omit=dev --offline --ignore-scripts; if ($LASTEXITCODE) { throw 'Faltan dependencias en la caché local de npm.' } } finally { Pop-Location }
$course = "$stage/app/RedesSociales/Comecyt/RedesSociales/src/curso"
New-Item -ItemType Directory -Force $course | Out-Null
Copy-Item "$frontend/src/curso/*.json" $course
Copy-Item -LiteralPath "$frontend/dist" -Destination "$stage/web" -Recurse
Copy-Item -LiteralPath "$repo/Comecyt/bd_comecyt_schema.sql" -Destination "$stage/schema.sql"
Copy-Item -LiteralPath (Get-Command node.exe).Source -Destination "$stage/runtime/node.exe"
Copy-Item -LiteralPath "$sourceDir/licenses/Node-LICENSE.txt" -Destination "$stage/licenses/Node-LICENSE.txt"
foreach ($name in @('mysqld.exe','mysql_install_db.exe','mysql.exe','mysqladmin.exe','my_print_defaults.exe')) {Copy-Item -LiteralPath "C:/xampp/mysql/bin/$name" -Destination "$stage/mariadb/bin/$name"}
Copy-Item 'C:/xampp/mysql/bin/*.dll' "$stage/mariadb/bin"
Copy-Item -LiteralPath 'C:/xampp/mysql/share' -Destination "$stage/mariadb/share" -Recurse
Copy-Item -LiteralPath 'C:/xampp/mysql/lib' -Destination "$stage/mariadb/lib" -Recurse
foreach ($name in @('COPYING','CREDITS','THIRDPARTY')) {Copy-Item -LiteralPath "C:/xampp/mysql/$name" -Destination "$stage/licenses/MariaDB-$name"}
Copy-Item -LiteralPath "$sourceDir/arranque.cjs" -Destination "$stage/arranque.cjs"
Copy-Item -LiteralPath "$sourceDir/LEEME.txt" -Destination "$stage/LEEME.txt"
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 ("/out:" + (Join-Path $stage "Agora.exe")) /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll (Join-Path $sourceDir "Launcher.cs")
if ($LASTEXITCODE) { throw 'Falló la creación de Agora.exe.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=Join-Path $buildDir 'payload.zip'
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage,$archive,[System.IO.Compression.CompressionLevel]::Optimal,$false)
$installer=Join-Path $output 'Agora-Pruebas-Windows-x64.exe'
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$installer" "/resource:$archive,Payload" /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll (Join-Path $sourceDir "Installer.cs")
if ($LASTEXITCODE) { throw 'Falló la creación del instalador.' }
Copy-Item -LiteralPath "$sourceDir/LEEME.txt" -Destination "$output/LEEME.txt" -Force
$hash=(Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
Set-Content -LiteralPath "$output/SHA256.txt" -Value "$hash  Agora-Pruebas-Windows-x64.exe"
Write-Output "Instalador: $installer"
Write-Output "Payload: $stage"
