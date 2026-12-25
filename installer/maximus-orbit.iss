; Makes Maximus-Orbit-Setup.exe with Inno Setup. GitHub runs this, see .github/workflows/release.yml.
;   ISCC /DVersion=1.0.0 /DFiles="..\out\Maximus Orbit for Windows" installer\maximus-orbit.iss
; It puts his files in one folder and makes a Start menu entry. It needs no admin rights and changes nothing else.

#ifndef Version
  #error Say which version it is: /DVersion=1.0.0
#endif
#ifndef Files
  #define Files "..\out\Maximus Orbit for Windows"
#endif

[Setup]
AppId={{6A28BB03-8E58-4BF1-9E3F-26582BAABEE5}
AppName=Maximus Orbit
AppVersion={#Version}
AppVerName=Maximus Orbit {#Version}
AppPublisher=lwykq
AppPublisherURL=https://github.com/lwykq/maximus-orbit
AppSupportURL=https://github.com/lwykq/maximus-orbit/issues
AppUpdatesURL=https://github.com/lwykq/maximus-orbit/releases
VersionInfoVersion={#Version}
VersionInfoDescription=Maximus Orbit setup
DefaultDirName={autopf}\Maximus Orbit
DefaultGroupName=Maximus Orbit
DisableWelcomePage=no
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.19041
OutputDir=..\out
OutputBaseFilename=Maximus-Orbit-Setup
SetupIconFile=..\maximus\web\icon.ico
UninstallDisplayIcon={app}\maximus\web\icon.ico
UninstallDisplayName=Maximus Orbit
LicenseFile={#Files}\LICENSE
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
CloseApplications=no

[Messages]
WelcomeLabel2=This puts Maximus Orbit on your computer.%n%nHe goes in one folder, needs no admin rights, and you can remove him in the Windows settings like any other app.
FinishedLabel=He's in. The first time he starts, he gets Python and the tools he's made of, a few hundred MB. That can take a few minutes, then the black hole shows up.

[Files]
Source: "{#Files}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Maximus Orbit"; Filename: "{app}\Start Maximus Orbit.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\maximus\web\icon.ico"; Comment: "Start Maximus Orbit"

[Run]
Filename: "{app}\Start Maximus Orbit.cmd"; WorkingDir: "{app}"; Description: "Start Maximus Orbit now"; Flags: postinstall nowait skipifsilent shellexec

[UninstallDelete]
; What he got himself on the first start. His chats and settings (the data folder) are asked about below.
Type: filesandordirs; Name: "{app}\.venv"
Type: filesandordirs; Name: "{app}\.python"
Type: filesandordirs; Name: "{app}\.setup"
Type: files; Name: "{app}\.setting-up"
Type: filesandordirs; Name: "{app}\maximus"
Type: dirifempty; Name: "{app}"

[Code]
{ Asks him to close, and waits until his files are free. Nothing happens if he isn't running from this folder. }
procedure CloseHim(Folder: String);
var
  Http: Variant;
  I: Integer;
  Python: String;
begin
  Python := Folder + '\.venv\Scripts\pythonw.exe';
  if not FileExists(Python) then
    exit;
  try
    Http := CreateOleObject('WinHttp.WinHttpRequest.5.1');
    Http.SetTimeouts(1000, 1000, 2000, 2000);
    Http.Open('GET', 'http://127.0.0.1:8437/api/ping', False);
    Http.Send('');
    if Pos('maximus-orbit', String(Http.ResponseText)) = 0 then
      exit;
    Http.Open('POST', 'http://127.0.0.1:8437/api/overlay/quit', False);
    Http.SetRequestHeader('Content-Type', 'application/json');
    Http.Send('{}');
  except
    exit;  { nobody there, so there is nothing to close }
  end;
  for I := 1 to 40 do
  begin
    Sleep(500);
    try
      Http.Open('GET', 'http://127.0.0.1:8437/api/ping', False);
      Http.Send('');
    except
      Sleep(1500);
      exit;
    end;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  CloseHim(ExpandConstant('{app}'));
  Result := '';
end;

{ The icons he made himself. They only go when they lead to this folder. }
procedure RemoveIcon(Link, Folder: String);
var
  Shell: Variant;
begin
  if not FileExists(Link) then
    exit;
  try
    Shell := CreateOleObject('WScript.Shell');
    if Pos(Lowercase(Folder), Lowercase(String(Shell.CreateShortcut(Link).TargetPath))) = 1 then
      DeleteFile(Link);
  except
  end;
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Folder: String;
begin
  Folder := ExpandConstant('{app}');
  if Step = usUninstall then
  begin
    CloseHim(Folder);
    RemoveIcon(ExpandConstant('{userdesktop}\Maximus Orbit.lnk'), Folder);
    RemoveIcon(ExpandConstant('{userstartup}\Maximus Orbit.lnk'), Folder);
  end;
  { Without anybody there to answer, his chats and settings stay. }
  if (Step = usPostUninstall) and DirExists(Folder + '\data') and not UninstallSilent then
    if SuppressibleMsgBox('Delete his chats and settings too? Your sign-in is in there.' + #13#10#13#10 + 'Pick No if you want to install him again later.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) = IDYES then
      DelTree(Folder, True, True, True);
end;
