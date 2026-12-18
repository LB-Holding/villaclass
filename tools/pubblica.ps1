# VillaClass – pubblica su scuola.bellanova-cosmetics.com con un doppio clic (tramite pubblica.bat).
# Fa le stesse due cose dei pulsanti di cPanel → Git Version Control:
#   1) «Update from Remote»  = UAPI VersionControl::update (branch=main → git pull da GitHub)
#   2) «Deploy HEAD Commit»   = UAPI VersionControlDeployment::create (esegue .cpanel.yml)
# Il token API di cPanel NON è nel repository: sta in C:\Claude\Scuola\VillaClass\cpanel-token.txt
$ErrorActionPreference = 'Stop'
$Server   = 'hostingssd23.netsons.net'
$User     = 'oujnlxzw'
$Repo     = '/home/oujnlxzw/repositories/villaclass'
$TokenFile = 'C:\Claude\Scuola\VillaClass\cpanel-token.txt'

if (-not (Test-Path $TokenFile)) {
    Write-Host "Manca il file $TokenFile con il token API di cPanel (vedi docs/PUBBLICARE.md)." -ForegroundColor Red
    exit 1
}
$Token = (Get-Content $TokenFile -Raw).Trim()
$Headers = @{ Authorization = "cpanel ${User}:$Token" }
$Base = "https://${Server}:2083/execute"
$RepoEnc = [uri]::EscapeDataString($Repo)

function Call-Uapi($Path) {
    $r = Invoke-RestMethod -Uri "$Base/$Path" -Headers $Headers -Method Get
    if ($r.status -ne 1) { throw ("cPanel: " + (($r.errors | Out-String).Trim())) }
    return $r
}

try {
    Write-Host '1/3  Scarico le novità da GitHub…'
    $u = Call-Uapi "VersionControl/update?repository_root=$RepoEnc&branch=main"
    $head = $u.data.last_update.identifier
    Write-Host ("     Commit: " + $u.data.last_update.message + " (" + $head + ")")

    Write-Host '2/3  Avvio la pubblicazione…'
    $d = Call-Uapi "VersionControlDeployment/create?repository_root=$RepoEnc"
    $id = $d.data.deploy_id

    Write-Host '3/3  Attendo la fine…'
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 3
        $s = Call-Uapi "VersionControlDeployment/retrieve"
        $t = $s.data | Where-Object { $_.deploy_id -eq $id }
        if ($t -and $t.timestamps.succeeded) { Write-Host 'Pubblicato: https://scuola.bellanova-cosmetics.com' -ForegroundColor Green; break }
        if ($t -and $t.timestamps.failed)    { throw "Deploy fallito: vedi il log in cPanel ($($t.log_path))" }
    }
    if ($i -ge 30) { Write-Host 'Il deploy è ancora in corso: controlla tra poco in cPanel → Git Version Control.' -ForegroundColor Yellow }
} catch {
    Write-Host ("ERRORE: " + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
