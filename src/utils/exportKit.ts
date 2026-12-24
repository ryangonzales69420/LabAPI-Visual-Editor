import type { AllMappings, EditorSettings, ProjectState } from '../types/blocks';
import { getEditorBrandName, sanitizeIdentifier } from './generator';
import { DEFAULT_SETTINGS } from './state';

export interface BuildKitFile {
  path: string;
  name: string;
  content: string;
  language: 'csharp' | 'xml' | 'batch' | 'json' | 'text';
  description: string;
}

export function generateCsproj(project: ProjectState): string {
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const ref = (dll: string) =>
    `    <Reference Include="${dll}"><HintPath>$(SL_REFERENCES)\\${dll}.dll</HintPath><Private>false</Private></Reference>`;
  const optRef = (dll: string) =>
    `    <Reference Include="${dll}" Condition="Exists('$(SL_REFERENCES)\\${dll}.dll')"><HintPath>$(SL_REFERENCES)\\${dll}.dll</HintPath><Private>false</Private></Reference>`;

  return `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net48</TargetFramework>
    <LangVersion>latest</LangVersion>
    <AssemblyName>${cls}</AssemblyName>
    <RootNamespace>BlockPlugins</RootNamespace>
    <GenerateAssemblyInfo>false</GenerateAssemblyInfo>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.NETFramework.ReferenceAssemblies" Version="1.0.3" PrivateAssets="all" />
${['Assembly-CSharp', 'Assembly-CSharp-firstpass', 'UnityEngine', 'UnityEngine.CoreModule', 'Mirror'].map(ref).join('\n')}
${['Northwood.SCPSL', 'NorthwoodLib', 'Pooling', 'CommandSystem.Core', 'DigitalDust', 'UnityEngine.PhysicsModule', 'UnityEngine.UIElementsModule', 'UnityEngine.TextRenderingModule', 'UnityEngine.TextCoreModule', 'UnityEngine.TextCoreTextEngineModule', 'UnityEngine.UIModule', 'UnityEngine.IMGUIModule'].map(optRef).join('\n')}
  </ItemGroup>
  <ItemGroup Condition="Exists('$(SL_REFERENCES)\\LabApi.dll')">
${ref('LabApi')}
  </ItemGroup>
  <ItemGroup Condition="!Exists('$(SL_REFERENCES)\\LabApi.dll') And Exists('$(SL_REFERENCES)\\LabAPI.dll')">
${ref('LabAPI')}
  </ItemGroup>
  <ItemGroup Condition="!Exists('$(SL_REFERENCES)\\LabApi.dll') And !Exists('$(SL_REFERENCES)\\LabAPI.dll')">
    <PackageReference Include="Northwood.LabAPI" Version="*" />
  </ItemGroup>
  <Import Project="ExtraRefs.props" Condition="Exists('ExtraRefs.props')" />
</Project>
`;
}

/**
 * Tiny, zero-fragility Windows batch launchers.
 * All logic lives in build.ps1 so cmd.exe parentheses/quote parsing can never crash silently.
 */
function generateStandaloneBat(
  project: ProjectState,
  mappings: AllMappings,
  settings: EditorSettings,
): string {
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const brand = getEditorBrandName(project.target);
  const profile = mappings[project.target];
  const autoInstall = settings.batAutoInstall ? '1' : '0';
  const defaultDest = (settings.batInstallDir || '').trim() || profile.pluginsFolderWin;
  const config = settings.batConfig === 'Debug' ? 'Debug' : 'Release';
  const openFolder = settings.batOpenFolder ? '1' : '0';

  return `@echo off
setlocal EnableExtensions
title ${brand} - Build ${cls}.dll

:: ============================================================================
::  USER SETTINGS - Edit these values right here inside build.bat
:: ============================================================================
::  AUTO_INSTALL=1  -> Build ${cls}.dll AND auto-install into INSTALL_DIR
::  AUTO_INSTALL=0  -> Compile ${cls}.dll ONLY to the "out" folder
set "AUTO_INSTALL=${autoInstall}"

::  Target plugins folder used when AUTO_INSTALL=1
set "INSTALL_DIR=${defaultDest}"

::  Build configuration: Release (recommended) or Debug
set "CONFIGURATION=${config}"

::  OPEN_FOLDER=1 -> Open the output/plugins folder in Explorer on success
set "OPEN_FOLDER=${openFolder}"

::  Optional manual path to SCPSL_Data\\Managed (leave blank to auto-detect)
set "SL_REFERENCES="
:: ============================================================================

cd /d "%~dp0"
set "LOG=%~dp0build-debug.log"
echo === ${brand} Build Log === > "%LOG%"
echo Plugin: ${cls} >> "%LOG%"
echo AutoInstall: %AUTO_INSTALL% >> "%LOG%"
echo InstallDir: %INSTALL_DIR% >> "%LOG%"
echo Configuration: %CONFIGURATION% >> "%LOG%"
echo WorkingDir: %~dp0 >> "%LOG%"

echo ========================================================
echo   ${brand} - ${cls}
if "%AUTO_INSTALL%"=="1" (
  echo   Mode: Build ^& Auto-Install to "%INSTALL_DIR%"
) else (
  echo   Mode: Compile DLL Only ^(out\\${cls}.dll^)
)
echo   Config: %CONFIGURATION%
echo   ^(Tip: Right-click build.bat -^> Edit to change settings^)
echo ========================================================
echo.

where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] dotnet CLI was not found. Install .NET 8 SDK first.
  echo [ERROR] dotnet CLI was not found. >> "%LOG%"
  pause
  exit /b 2
)

set "SL_REF="
if defined SL_REFERENCES if exist "%SL_REFERENCES%\\Assembly-CSharp.dll" set "SL_REF=%SL_REFERENCES%"
if not defined SL_REF if exist "C:\\Program Files (x86)\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed\\Assembly-CSharp.dll" set "SL_REF=C:\\Program Files (x86)\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed"
if not defined SL_REF if exist "C:\\Program Files\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed\\Assembly-CSharp.dll" set "SL_REF=C:\\Program Files\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed"
if not defined SL_REF if exist "D:\\SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed\\Assembly-CSharp.dll" set "SL_REF=D:\\SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed"
if not defined SL_REF if exist "E:\\SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed\\Assembly-CSharp.dll" set "SL_REF=E:\\SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed"

:prompt_ref
if defined SL_REF goto have_ref
echo Could not auto-detect SCPSL_Data\\Managed.
set /p SL_REF=Paste full path to SCPSL_Data\\Managed: 
if not defined SL_REF exit /b 3
set "SL_REF=%SL_REF:"=%"
if exist "%SL_REF%\\SCPSL_Data\\Managed\\Assembly-CSharp.dll" set "SL_REF=%SL_REF%\\SCPSL_Data\\Managed"
if not exist "%SL_REF%\\Assembly-CSharp.dll" (
  echo [ERROR] Assembly-CSharp.dll not found in "%SL_REF%".
  set "SL_REF="
  goto prompt_ref
)

:have_ref
echo Using SL_REFERENCES: %SL_REF%
echo Using SL_REFERENCES: %SL_REF% >> "%LOG%"
dotnet build "%~dp0${cls}.csproj" -c %CONFIGURATION% -o "%~dp0out" -p:SL_REFERENCES="%SL_REF%" >> "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
type "%LOG%"
if not "%RC%"=="0" (
  echo [FAILED] dotnet build failed with exit code %RC%. See build-debug.log.
  pause
  exit /b %RC%
)
if not exist "%~dp0out\\${cls}.dll" (
  echo [ERROR] Build succeeded but out\\${cls}.dll was not found.
  pause
  exit /b 5
)

if "%AUTO_INSTALL%"=="1" (
  if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
  copy /y "%~dp0out\\${cls}.dll" "%INSTALL_DIR%\\${cls}.dll" >nul
  if errorlevel 1 (
    echo [ERROR] Failed to copy DLL to "%INSTALL_DIR%".
    pause
    exit /b 6
  )
  echo [SUCCESS] Installed "%INSTALL_DIR%\\${cls}.dll"
  echo Restart your SCP:SL server to load ${cls}.dll.
  if "%OPEN_FOLDER%"=="1" start "" explorer.exe /select,"%INSTALL_DIR%\\${cls}.dll"
) else (
  echo [SUCCESS] Built "%~dp0out\\${cls}.dll" for manual upload.
  if "%OPEN_FOLDER%"=="1" start "" explorer.exe /select,"%~dp0out\\${cls}.dll"
)
echo.
pause
`.replace(/\n/g, '\r\n');
}

export function generateBuildBat(
  project: ProjectState,
  mappings?: AllMappings,
  settingsInput?: EditorSettings,
): string {
  const settings = settingsInput ?? DEFAULT_SETTINGS;
  if (!settings.includePs1 && mappings) {
    return generateStandaloneBat(project, mappings, settings);
  }
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const brand = getEditorBrandName(project.target);
  const profile = mappings ? mappings[project.target] : undefined;
  const defaultDest =
    (settings.batInstallDir || '').trim() ||
    profile?.pluginsFolderWin ||
    '%AppData%\\SCP Secret Laboratory\\LabAPI\\plugins\\global';
  const autoInstall = settings.batAutoInstall ? '1' : '0';
  const config = settings.batConfig === 'Debug' ? 'Debug' : 'Release';
  const openFolder = settings.batOpenFolder ? '1' : '0';

  return `@echo off
setlocal EnableExtensions
title ${brand} - Build ${cls}.dll

:: ============================================================================
::  USER SETTINGS - Edit these values right here inside build.bat
:: ============================================================================
::  AUTO_INSTALL=1  -> Build ${cls}.dll AND auto-install into INSTALL_DIR
::  AUTO_INSTALL=0  -> Compile ${cls}.dll ONLY to the "out" folder
set "AUTO_INSTALL=${autoInstall}"

::  Target plugins folder used when AUTO_INSTALL=1
set "INSTALL_DIR=${defaultDest}"

::  Build configuration: Release (recommended) or Debug
set "CONFIGURATION=${config}"

::  OPEN_FOLDER=1 -> Open the output/plugins folder in Explorer on success
set "OPEN_FOLDER=${openFolder}"

::  Optional manual path to SCPSL_Data\\Managed (leave blank to auto-detect)
set "SL_REFERENCES="
:: ============================================================================

if not exist "%~dp0build.ps1" (
  echo [ERROR] build.ps1 is missing. Make sure you extracted the entire .zip first.
  pause
  exit /b 1
)

set "MODE=install"
if not "%AUTO_INSTALL%"=="1" set "MODE=dllonly"

echo ========================================================
echo   ${brand} - ${cls}
if "%AUTO_INSTALL%"=="1" (
  echo   Mode: Build ^& Auto-Install to "%INSTALL_DIR%"
) else (
  echo   Mode: Compile DLL Only ^(out\\${cls}.dll^)
)
echo   Config: %CONFIGURATION%
echo   ^(Tip: Right-click build.bat -^> Edit to change settings^)
echo ========================================================
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1" -Mode "%MODE%" -InstallDir "%INSTALL_DIR%" -Configuration "%CONFIGURATION%" -OpenFolder "%OPEN_FOLDER%" -SlReferences "%SL_REFERENCES%"
set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" (
  echo [FAILED] Build exited with code %RC%.
  echo A full debug log was saved to: "%~dp0build-debug.log"
)
pause
`.replace(/\n/g, '\r\n');
}

export function generateBuildPs1(
  project: ProjectState,
  mappings: AllMappings,
  settingsInput?: EditorSettings,
): string {
  const settings = settingsInput ?? DEFAULT_SETTINGS;
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const brand = getEditorBrandName(project.target);
  const profile = mappings[project.target];
  // Expand %AppData% at runtime in PowerShell
  const psDest = ((settings.batInstallDir || '').trim() || profile.pluginsFolderWin).replace('%AppData%', '$env:APPDATA');
  const defaultMode = settings.batAutoInstall ? 'install' : 'dllonly';
  const defaultConfig = settings.batConfig === 'Debug' ? 'Debug' : 'Release';
  const defaultOpen = settings.batOpenFolder ? '1' : '0';

  return `param(
    [ValidateSet("install", "dllonly")]
    [string]$Mode = "${defaultMode}",
    [string]$InstallDir = "",
    [ValidateSet("Release", "Debug")]
    [string]$Configuration = "${defaultConfig}",
    [string]$OpenFolder = "${defaultOpen}",
    [string]$SlReferences = ""
)

if ($SlReferences -and -not $env:SL_REFERENCES) {
    $env:SL_REFERENCES = $SlReferences
}
$resolvedDest = if ($InstallDir) { [Environment]::ExpandEnvironmentVariables($InstallDir) } else { "${psDest}" }
$shouldOpen = ($OpenFolder -eq "1" -or $OpenFolder -eq "true" -or $OpenFolder -eq "yes")

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir
$logFile = Join-Path $scriptDir "build-debug.log"
$logLines = New-Object System.Collections.Generic.List[string]

function Log([string]$msg) {
    $line = $msg
    Write-Host $line
    $logLines.Add($line) | Out-Null
}

function Save-DebugLog([int]$exitCode) {
    $logLines.Add("") | Out-Null
    $logLines.Add("=== END DEBUG LOG (ExitCode=$exitCode) ===") | Out-Null
    try {
        [System.IO.File]::WriteAllLines($logFile, $logLines, [System.Text.Encoding]::UTF8)
    } catch {
        Write-Host "[WARN] Could not write build-debug.log: $($_.Exception.Message)"
    }
    if ($exitCode -ne 0) {
        Write-Host ""
        Write-Host "========================================================" -ForegroundColor Yellow
        Write-Host "  DEBUG LOG SAVED: $logFile" -ForegroundColor Yellow
        Write-Host "  Open build-debug.log and paste its contents for help." -ForegroundColor Yellow
        Write-Host "========================================================" -ForegroundColor Yellow
    }
}

function Find-ManagedFolder {
    $checked = New-Object System.Collections.Generic.List[string]
    $candidates = New-Object System.Collections.Generic.List[string]

    # 1. Environment variable if already set
    if ($env:SL_REFERENCES) {
        $candidates.Add($env:SL_REFERENCES) | Out-Null
    }

    # 2. Parse Steam libraryfolders.vdf from registry
    try {
        $steamReg = Get-ItemProperty -Path "HKCU:\\Software\\Valve\\Steam" -ErrorAction SilentlyContinue
        if ($steamReg -and $steamReg.SteamPath) {
            $steamPath = $steamReg.SteamPath -replace '/', '\\'
            Log "Steam path from registry: $steamPath"
            $libRoots = @($steamPath)
            $vdf = Join-Path $steamPath "steamapps\\libraryfolders.vdf"
            if (Test-Path $vdf) {
                $vdfText = Get-Content -Path $vdf -Raw -ErrorAction SilentlyContinue
                $matches = [regex]::Matches($vdfText, '"path"\\s+"([^"]+)"')
                foreach ($m in $matches) {
                    $p = $m.Groups[1].Value -replace '\\\\\\\\', '\\'
                    if ($libRoots -notcontains $p) { $libRoots += $p }
                }
            }
            foreach ($root in $libRoots) {
                $candidates.Add((Join-Path $root "steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed")) | Out-Null
                $candidates.Add((Join-Path $root "steamapps\\common\\SCP Secret Laboratory\\SCPSL_Data\\Managed")) | Out-Null
            }
        }
    } catch {
        Log "[WARN] Registry/VDF check failed: $($_.Exception.Message)"
    }

    # 3. Scan common paths on every available drive letter
    $drives = Get-PSDrive -PSProvider FileSystem | ForEach-Object { $_.Root }
    foreach ($drv in $drives) {
        $relPaths = @(
            "Program Files (x86)\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "Program Files\\Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "Steam\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "Games\\SteamLibrary\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "steamcmd\\steamapps\\common\\SCP Secret Laboratory Dedicated Server\\SCPSL_Data\\Managed",
            "Program Files (x86)\\Steam\\steamapps\\common\\SCP Secret Laboratory\\SCPSL_Data\\Managed",
            "SteamLibrary\\steamapps\\common\\SCP Secret Laboratory\\SCPSL_Data\\Managed"
        )
        foreach ($rel in $relPaths) {
            $candidates.Add((Join-Path $drv $rel)) | Out-Null
        }
    }

    foreach ($cand in ($candidates | Select-Object -Unique)) {
        $checked.Add($cand) | Out-Null
        $ac = Join-Path $cand "Assembly-CSharp.dll"
        if (Test-Path $ac) {
            Log "FOUND Assembly-CSharp.dll at: $cand"
            return $cand
        }
    }

    Log "Auto-detect did not find Assembly-CSharp.dll. Checked $($checked.Count) paths."
    foreach ($c in $checked) {
        Log "  [miss] $c"
    }
    return $null
}

try {
    Log "=== ${brand} Debug Log ==="
    Log "Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    Log "Plugin: ${cls} (${profile.label})"
    Log "Mode: $Mode"
    Log "WorkingDir: $scriptDir"
    Log "OS: $([System.Environment]::OSVersion.VersionString)"
    Log "PowerShell: $($PSVersionTable.PSVersion)"
    Log ""

    if ($scriptDir -match "\\\\plugins\\\\") {
        Log "[WARN] This build folder is inside a plugins folder! After it succeeds, move/delete the source folder so only ${cls}.dll stays in plugins."
        Log ""
    }

    # Check dotnet CLI
    $dotnetCmd = Get-Command dotnet -ErrorAction SilentlyContinue
    if (-not $dotnetCmd) {
        Log "[ERROR] dotnet CLI was not found on PATH."
        Log "Install .NET 8 SDK from: https://dotnet.microsoft.com/download"
        Save-DebugLog 2
        exit 2
    }
    Log "dotnet path: $($dotnetCmd.Source)"
    try {
        $sdks = (& dotnet --list-sdks 2>&1) -join "; "
        Log "dotnet SDKs: $sdks"
    } catch {
        Log "[WARN] Could not list dotnet SDKs: $($_.Exception.Message)"
    }
    Log ""

    # Locate SCPSL_Data\Managed
    $slRefs = Find-ManagedFolder
    while (-not $slRefs) {
        Write-Host ""
        Write-Host "Could not auto-find your SCP:SL Managed folder." -ForegroundColor Cyan
        Write-Host "How to find it in Steam:"
        Write-Host "  1. Open Steam -> Library -> check 'Tools' in the filter dropdown"
        Write-Host "  2. Right-click 'SCP: Secret Laboratory Dedicated Server' -> Manage -> Browse local files"
        Write-Host "  3. Open SCPSL_Data -> Managed, then copy the path from the top address bar"
        Write-Host ""
        $userInput = Read-Host "Paste your SCPSL_Data\\Managed folder path (or press Enter to cancel)"
        if ([string]::IsNullOrWhiteSpace($userInput)) {
            Log "[ERROR] Cancelled by user before providing SCPSL_Data\\Managed path."
            Save-DebugLog 3
            exit 3
        }
        $clean = $userInput.Trim().Trim('"').TrimEnd('\\')
        if (Test-Path (Join-Path $clean "Assembly-CSharp.dll")) {
            $slRefs = $clean
        } elseif (Test-Path (Join-Path $clean "SCPSL_Data\\Managed\\Assembly-CSharp.dll")) {
            $slRefs = Join-Path $clean "SCPSL_Data\\Managed"
        } else {
            Log "[ERROR] Assembly-CSharp.dll was NOT found inside: $clean"
        }
    }

    Log "Using SL_REFERENCES: $slRefs"
    foreach ($checkDll in @("Assembly-CSharp.dll", "Assembly-CSharp-firstpass.dll", "UnityEngine.dll", "UnityEngine.CoreModule.dll", "Mirror.dll", "LabApi.dll", "LabAPI.dll", "NorthwoodLib.dll", "Pooling.dll")) {
        $p = Join-Path $slRefs $checkDll
        if (Test-Path $p) {
            $sz = (Get-Item $p).Length
            Log "  DLL $checkDll : True ($sz bytes)"
        } else {
            Log "  DLL $checkDll : False"
        }
    }
    Log ""

    # Scan Managed folder for non-system game DLLs (handles SCP:SL 15.0 split assemblies like PlayerRoles / InventorySystem)
    $alreadyRef = @("Assembly-CSharp", "Assembly-CSharp-firstpass", "UnityEngine", "UnityEngine.CoreModule", "Mirror", "LabApi", "LabAPI", "Northwood.SCPSL", "NorthwoodLib", "Pooling", "CommandSystem.Core", "DigitalDust", "UnityEngine.PhysicsModule", "UnityEngine.UIElementsModule", "UnityEngine.TextRenderingModule", "UnityEngine.TextCoreModule", "UnityEngine.TextCoreTextEngineModule", "UnityEngine.UIModule", "UnityEngine.IMGUIModule")
    $extraGameDlls = New-Object System.Collections.Generic.List[string]
    $allManagedDlls = Get-ChildItem -Path $slRefs -Filter "*.dll" -ErrorAction SilentlyContinue
    $nonSysNames = New-Object System.Collections.Generic.List[string]
    foreach ($dll in $allManagedDlls) {
        $bn = $dll.BaseName
        if ($bn -match "^(System|mscorlib|netstandard|Microsoft\\.|Mono\\.|Unity\\.|UnityEngine\\.|0Harmony|Newtonsoft)") { continue }
        $nonSysNames.Add($bn) | Out-Null
        if ($alreadyRef -notcontains $bn) {
            if ($bn -match "(Player|Role|Item|Inventory|SCPSL|SCP|Map|Respawn|Wave|Facility|Lab|Game|Northwood|Custom|Mirror|MEC|Pooling|Command|Central|Audio|Voice|DigitalDust|LiteNetLib4Mirror|Outline|Effect|Round|Warhead|Cassie|Decontamination|DisplayKit|Door)") {
                $extraGameDlls.Add($dll.FullName) | Out-Null
            }
        }
    }
    Log "Non-system DLLs in Managed ($($nonSysNames.Count)): $(($nonSysNames | Sort-Object) -join ', ')"

    # Generate ExtraRefs.props automatically so any split 15.0 DLLs are linked without editing csproj
    $propsPath = Join-Path $scriptDir "ExtraRefs.props"
    $propsLines = New-Object System.Collections.Generic.List[string]
    $propsLines.Add("<Project><ItemGroup>") | Out-Null
    foreach ($full in $extraGameDlls) {
        $name = [System.IO.Path]::GetFileNameWithoutExtension($full)
        $propsLines.Add("  <Reference Include=\`"$name\`"><HintPath>$full</HintPath><Private>false</Private></Reference>") | Out-Null
    }
    $propsLines.Add("</ItemGroup></Project>") | Out-Null
    [System.IO.File]::WriteAllLines($propsPath, $propsLines, [System.Text.Encoding]::UTF8)
    Log "Wrote ExtraRefs.props with $($extraGameDlls.Count) extra game DLL(s)."
    Log ""

    # Quick metadata check: search raw UTF-8 bytes of game DLLs for "PlayerRoles" namespace string
    foreach ($dll in $allManagedDlls) {
        $bn = $dll.BaseName
        if ($bn -match "^(System|mscorlib|netstandard|Microsoft\\.|Mono\\.|UnityEngine)") { continue }
        try {
            $bytes = [System.IO.File]::ReadAllBytes($dll.FullName)
            $latin = [System.Text.Encoding]::GetEncoding(28591).GetString($bytes)
            if ($latin.Contains("PlayerRoles") -and $latin.Contains("RoleTypeId")) {
                Log "  [SCAN] Found 'PlayerRoles' + 'RoleTypeId' inside: $($dll.Name)"
            }
            if ($latin.Contains("DisplayCanvas")) {
                Log "  [SCAN] Found 'DisplayCanvas' inside: $($dll.Name)"
            }
            if ($latin.Contains("FontType")) {
                Log "  [SCAN] Found 'FontType' inside: $($dll.Name)"
            }
        } catch { }
    }
    Log ""

    # Check csproj & cs exist
    $csprojPath = Join-Path $scriptDir "${cls}.csproj"
    $csPath = Join-Path $scriptDir "${cls}.cs"
    Log "csproj exists: $(Test-Path $csprojPath) ($csprojPath)"
    Log "cs exists: $(Test-Path $csPath) ($csPath)"
    if (-not (Test-Path $csprojPath)) {
        Log "[ERROR] Missing ${cls}.csproj. Make sure the whole zip was extracted."
        Save-DebugLog 4
        exit 4
    }

    # Build with dotnet
    $outDir = Join-Path $scriptDir "out"
    Log ""
    Log "Running: dotnet build '$csprojPath' -c $Configuration -o '$outDir' -p:SL_REFERENCES='$slRefs'"
    Log "--- DOTNET OUTPUT START ---"
    $buildOutput = & dotnet build "$csprojPath" -c $Configuration -o "$outDir" "-p:SL_REFERENCES=$slRefs" 2>&1
    $buildExit = $LASTEXITCODE
    foreach ($line in $buildOutput) {
        Log ([string]$line)
    }
    Log "--- DOTNET OUTPUT END (ExitCode=$buildExit) ---"
    Log ""

    if ($buildExit -ne 0) {
        Log "[ERROR] dotnet build failed with exit code $buildExit."
        Save-DebugLog $buildExit
        exit $buildExit
    }

    $dllPath = Join-Path $outDir "${cls}.dll"
    if (-not (Test-Path $dllPath)) {
        Log "[ERROR] Build reported success, but expected DLL was not found at: $dllPath"
        if (Test-Path $outDir) {
            Log "Files in out\\: $((Get-ChildItem $outDir | Select-Object -ExpandProperty Name) -join ', ')"
        }
        Save-DebugLog 5
        exit 5
    }

    $dllInfo = Get-Item $dllPath
    Log "[SUCCESS] Built DLL: $dllPath ($($dllInfo.Length) bytes)"

    if ($Mode -eq "install") {
        $destDir = $resolvedDest
        if (-not (Test-Path $destDir)) {
            Log "Creating destination plugins folder: $destDir"
            New-Item -ItemType Directory -Path $destDir -Force | Out-Null
        }
        $destFile = Join-Path $destDir "${cls}.dll"
        Copy-Item -Path $dllPath -Destination $destFile -Force
        if (Test-Path $destFile) {
            $copiedInfo = Get-Item $destFile
            Log "[SUCCESS] Installed DLL: $destFile ($($copiedInfo.Length) bytes)"
            Log "Restart your SCP:SL server (LocalAdmin.exe) to load ${cls}.dll."
            if ($shouldOpen) {
                try { Start-Process explorer.exe -ArgumentList "/select,\`"$destFile\`"" } catch {}
            }
        } else {
            Log "[ERROR] Copy appeared to run, but file not found at: $destFile"
            Save-DebugLog 6
            exit 6
        }
    } else {
        Log "Compile-only mode (AUTO_INSTALL=0): skipping copy to plugins folder."
        Log "Your compiled DLL is ready at: $dllPath"
        if ($shouldOpen) {
            try {
                Start-Process explorer.exe -ArgumentList "/select,\`"$dllPath\`""
            } catch {
                Log "[WARN] Could not open File Explorer automatically: $($_.Exception.Message)"
            }
        }
    }

    Save-DebugLog 0
    exit 0
} catch {
    Log "[FATAL EXCEPTION] $($_.Exception.GetType().FullName): $($_.Exception.Message)"
    Log "$($_.ScriptStackTrace)"
    Save-DebugLog 99
    exit 99
}
`.replace(/\n/g, '\r\n');
}

export function generateBuildSh(project: ProjectState, mappings: AllMappings): string {
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const brand = getEditorBrandName(project.target);
  const dest = mappings[project.target].pluginsFolderLinux;
  return `#!/usr/bin/env bash
set -euo pipefail
LOG="build-debug.log"
exec > >(tee "$LOG") 2>&1
echo "=== ${brand} Debug Log ==="
date
echo "Plugin: ${cls}"
if ! command -v dotnet >/dev/null 2>&1; then
  echo "[ERROR] Install .NET 8 SDK first."
  exit 1
fi
dotnet --list-sdks || true
if [ -z "\${SL_REFERENCES:-}" ]; then
  read -rp "Path to SCPSL_Data/Managed: " SL_REFERENCES
fi
SL_REFERENCES="\${SL_REFERENCES%/}"
if [ ! -f "$SL_REFERENCES/Assembly-CSharp.dll" ] && [ -f "$SL_REFERENCES/SCPSL_Data/Managed/Assembly-CSharp.dll" ]; then
  SL_REFERENCES="$SL_REFERENCES/SCPSL_Data/Managed"
fi
if [ ! -f "$SL_REFERENCES/Assembly-CSharp.dll" ]; then
  echo "[ERROR] Assembly-CSharp.dll not found in: $SL_REFERENCES"
  exit 1
fi
export SL_REFERENCES
dotnet build "${cls}.csproj" -c Release -o out -p:SL_REFERENCES="$SL_REFERENCES"
DEST="${dest}"
if [ -d "$DEST" ]; then
  cp -f "out/${cls}.dll" "$DEST/"
  echo "[SUCCESS] Deployed ${cls}.dll to $DEST"
else
  echo "[SUCCESS] Built out/${cls}.dll — upload it to your server's plugins folder: $DEST"
fi
`;
}

export function generateReadme(project: ProjectState, mappings: AllMappings): string {
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const profile = mappings[project.target];
  return `${project.name} — ${profile.label}
Author: ${project.author}
Version: ${project.version}

1. QUICK START (Windows)
------------------------
- Extract the ENTIRE .zip to a normal folder like Desktop\\${cls}
  (Keep build.bat and build.ps1 in the same folder.)
- Double-click:
    build.bat  -> Builds ${cls}.dll using the settings at the top of build.bat.
- To switch between Auto-Install and Compile-DLL-Only, right-click build.bat -> Edit:
    set "AUTO_INSTALL=1"   (1 = build & copy to INSTALL_DIR, 0 = compile only to out\\)
    set "INSTALL_DIR=${profile.pluginsFolderWin}"
    set "CONFIGURATION=Release"
    set "OPEN_FOLDER=0"    (1 = open folder in Explorer on success)
    set "SL_REFERENCES="   (optional manual path to SCPSL_Data\\Managed)
- The window stays open and writes a full debug report to:
    build-debug.log

2. IF ANYTHING FAILS
--------------------
Open "build-debug.log" in the same folder and paste its contents.
It records your .NET SDKs, every Steam path checked, which game DLLs were found,
and the exact compiler error output.

3. WHERE IS MY SCPSL_Data\\Managed FOLDER?
-----------------------------------------
In Steam -> Library, check "Tools" in the dropdown next to search.
Right-click "SCP: Secret Laboratory Dedicated Server" -> Manage -> Browse local files.
Open "SCPSL_Data", then "Managed". (build.ps1 automatically checks Steam's registry
config and all drive letters first!)

4. LOCAL TEST SERVER
--------------------
- Steam's "SCP: Secret Laboratory Dedicated Server" tool + LocalAdmin.exe is all you need.
- When AUTO_INSTALL=1 succeeds, ${cls}.dll will be copied to:
    ${profile.pluginsFolderWin}\\${cls}.dll
`;
}

export function buildKitFiles(
  project: ProjectState,
  code: string,
  mappings: AllMappings,
  settingsInput?: EditorSettings,
): BuildKitFile[] {
  const settings = settingsInput ?? DEFAULT_SETTINGS;
  const cls = sanitizeIdentifier(project.name, 'MyPlugin');
  const files: BuildKitFile[] = [];

  if (settings.includeReadme) {
    files.push({
      path: `${cls}/README.txt`,
      name: 'README.txt',
      content: generateReadme(project, mappings),
      language: 'text',
      description: 'Install, build.bat settings, Steam path & debug log guide',
    });
  }
  if (settings.includeInstallBat) {
    files.push({
      path: `${cls}/build.bat`,
      name: 'build.bat',
      content: generateBuildBat(project, mappings, settings),
      language: 'batch',
      description: settings.includePs1
        ? `Unified builder (${settings.batAutoInstall ? 'auto-install' : 'DLL only'}, editable settings inside)`
        : `Standalone batch (${settings.batAutoInstall ? 'auto-install' : 'DLL only'}, editable settings inside)`,
    });
  }
  if (settings.includePs1) {
    files.push({
      path: `${cls}/build.ps1`,
      name: 'build.ps1',
      content: generateBuildPs1(project, mappings, settings),
      language: 'batch',
      description: 'PowerShell builder + build-debug.log writer',
    });
  }
  if (settings.includeSh) {
    files.push({
      path: `${cls}/build.sh`,
      name: 'build.sh',
      content: generateBuildSh(project, mappings),
      language: 'batch',
      description: 'Build script for Linux/macOS + debug log',
    });
  }

  // Always include the core C# source & .csproj
  files.push(
    {
      path: `${cls}/${cls}.cs`,
      name: `${cls}.cs`,
      content: code,
      language: 'csharp',
      description: 'Generated C# plugin source code',
    },
    {
      path: `${cls}/${cls}.csproj`,
      name: `${cls}.csproj`,
      content: generateCsproj(project),
      language: 'xml',
      description: 'MSBuild project targeting net48',
    },
  );

  if (settings.includeMappingsJson) {
    files.push({
      path: `${cls}/block-definitions.json`,
      name: 'block-definitions.json',
      content: JSON.stringify(mappings, null, 2),
      language: 'json',
      description: 'Editable event & method mapping JSON',
    });
  }
  if (settings.includeProjectJson) {
    files.push({
      path: `${cls}/project.json`,
      name: 'project.json',
      content: JSON.stringify(project, null, 2),
      language: 'json',
      description: 'Block workspace save file',
    });
  }

  return files;
}

// Pure client-side ZIP packager (CRC32 + store)
export function createZipBlob(files: { path: string; content: string }[]): Blob {
  const te = new TextEncoder();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const centralDir: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;

  const toBuf = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => {
    const out = new Uint8Array(new ArrayBuffer(bytes.byteLength));
    out.set(bytes);
    return out;
  };

  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return c >>> 0;
  });

  const crc32 = (bytes: Uint8Array): number => {
    let c = -1;
    for (let i = 0; i < bytes.length; i++) {
      c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    }
    return (c ^ -1) >>> 0;
  };

  for (const file of files) {
    const nameBytes = toBuf(te.encode(file.path));
    const dataBytes = toBuf(te.encode(file.content));
    const crc = crc32(dataBytes);

    const localHeader = new DataView(new ArrayBuffer(30));
    localHeader.setUint32(0, 0x04034b50, true);
    localHeader.setUint16(4, 20, true);
    localHeader.setUint16(6, 0x0800, true); // UTF-8
    localHeader.setUint16(12, 33, true);
    localHeader.setUint32(14, crc, true);
    localHeader.setUint32(18, dataBytes.length, true);
    localHeader.setUint32(22, dataBytes.length, true);
    localHeader.setUint16(26, nameBytes.length, true);

    const cdHeader = new DataView(new ArrayBuffer(46));
    cdHeader.setUint32(0, 0x02014b50, true);
    cdHeader.setUint16(4, 20, true);
    cdHeader.setUint16(6, 20, true);
    cdHeader.setUint16(8, 0x0800, true); // UTF-8
    cdHeader.setUint16(14, 33, true);
    cdHeader.setUint32(16, crc, true);
    cdHeader.setUint32(20, dataBytes.length, true);
    cdHeader.setUint32(24, dataBytes.length, true);
    cdHeader.setUint16(28, nameBytes.length, true);
    cdHeader.setUint32(42, offset, true);

    chunks.push(new Uint8Array(localHeader.buffer), nameBytes, dataBytes);
    centralDir.push(new Uint8Array(cdHeader.buffer), nameBytes);
    offset += 30 + nameBytes.length + dataBytes.length;
  }

  const cdSize = centralDir.reduce((sum, arr) => sum + arr.length, 0);
  const endRecord = new DataView(new ArrayBuffer(22));
  endRecord.setUint32(0, 0x06054b50, true);
  endRecord.setUint16(8, files.length, true);
  endRecord.setUint16(10, files.length, true);
  endRecord.setUint32(12, cdSize, true);
  endRecord.setUint32(16, offset, true);

  return new Blob([...chunks, ...centralDir, new Uint8Array(endRecord.buffer)], {
    type: 'application/zip',
  });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

