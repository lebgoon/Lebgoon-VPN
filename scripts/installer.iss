; Inno Setup script for LEBGOON VPN Windows Installer (LEBGOON-VPN-Setup.exe)
; One-click Chrome-style installation: double-click -> progress bar -> LEBGOON VPN launches automatically.
; Zero Node.js, zero console windows, zero wizard prompts.

#ifndef AppVersion
  #define AppVersion "2.2.0"
#endif

#ifndef TargetArch
  #define TargetArch "x64"
#endif

#ifndef OutputName
  #if TargetArch == "arm64"
    #define OutputName "LEBGOON-VPN-Windows-ARM64-Setup"
  #else
    #define OutputName "LEBGOON-VPN-Setup"
  #endif
#endif

#ifndef InputExe
  #define InputExe "..\dist-exe\LEBGOON-VPN.exe"
#endif

[Setup]
AppId={{C8E2F4B1-7D9A-4B3E-91F2-4C4542474F4E}
AppName=LEBGOON VPN
AppVersion={#AppVersion}
AppVerName=LEBGOON VPN {#AppVersion}
AppPublisher=LEBGOON
AppPublisherURL=https://github.com/LEBGOON-VPN/LEBGOON-VPN
AppSupportURL=https://github.com/LEBGOON-VPN/LEBGOON-VPN/issues
AppUpdatesURL=https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases
DefaultDirName={localappdata}\LEBGOON VPN
DefaultGroupName=LEBGOON VPN
PrivilegesRequired=lowest
#if TargetArch == "arm64"
ArchitecturesAllowed=arm64
ArchitecturesInstallIn64BitMode=arm64
#endif
DisableWelcomePage=yes
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
DisableFinishedPage=yes
OutputDir=..\dist-exe
OutputBaseFilename={#OutputName}
SetupIconFile=..\src\cli\assets\lebgoon.ico
UninstallDisplayIcon={app}\LEBGOON-VPN.exe
Compression=lzma2/normal
SolidCompression=yes
WizardStyle=modern
ChangesEnvironment=yes
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#InputExe}"; DestDir: "{app}"; DestName: "LEBGOON-VPN.exe"; Flags: ignoreversion
Source: "..\dist-exe\lebgoon.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist-exe\lebgoon-vpn.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\src\cli\assets\lebgoon.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\LEBGOON VPN"; Filename: "{app}\LEBGOON-VPN.exe"; IconFilename: "{app}\lebgoon.ico"
Name: "{autodesktop}\LEBGOON VPN"; Filename: "{app}\LEBGOON-VPN.exe"; IconFilename: "{app}\lebgoon.ico"

[Run]
Filename: "{app}\LEBGOON-VPN.exe"; Flags: nowait

[UninstallRun]
Filename: "{app}\LEBGOON-VPN.exe"; Parameters: "uninstall-cleanup"; Flags: runhidden waituntilterminated; RunOnceId: "LebgoonCleanup"

[Code]
const
  EnvKey = 'Environment';

function NeedsAddPath(Param: string): boolean;
var
  OrigPath: string;
begin
  if not RegQueryStringValue(HKEY_CURRENT_USER, EnvKey, 'Path', OrigPath) then
  begin
    Result := True;
    exit;
  end;
  Result := Pos(';' + Lowercase(Param) + ';', ';' + Lowercase(OrigPath) + ';') = 0;
end;

procedure AddToUserPath(Dir: string);
var
  OrigPath: string;
begin
  if not NeedsAddPath(Dir) then exit;
  if not RegQueryStringValue(HKEY_CURRENT_USER, EnvKey, 'Path', OrigPath) then
    OrigPath := '';
  if (Length(OrigPath) > 0) and (OrigPath[Length(OrigPath)] <> ';') then
    OrigPath := OrigPath + ';';
  RegWriteExpandStringValue(HKEY_CURRENT_USER, EnvKey, 'Path', OrigPath + Dir);
end;

procedure RemoveFromUserPath(Dir: string);
var
  OrigPath, NewPath, Part, LowerDir: string;
  P: Integer;
begin
  if not RegQueryStringValue(HKEY_CURRENT_USER, EnvKey, 'Path', OrigPath) then exit;
  LowerDir := Lowercase(Dir);
  NewPath := '';
  while Length(OrigPath) > 0 do
  begin
    P := Pos(';', OrigPath);
    if P = 0 then
    begin
      Part := OrigPath;
      OrigPath := '';
    end else begin
      Part := Copy(OrigPath, 1, P - 1);
      Delete(OrigPath, 1, P);
    end;
    if (Length(Part) > 0) and (Lowercase(Part) <> LowerDir) then
    begin
      if Length(NewPath) > 0 then NewPath := NewPath + ';';
      NewPath := NewPath + Part;
    end;
  end;
  RegWriteExpandStringValue(HKEY_CURRENT_USER, EnvKey, 'Path', NewPath);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    AddToUserPath(ExpandConstant('{app}'));
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    RemoveFromUserPath(ExpandConstant('{app}'));
end;
