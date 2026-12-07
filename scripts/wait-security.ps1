param(
  [Parameter(Mandatory = $true)][string]$Repo,
  [Parameter(Mandatory = $true)][string]$Sha,
  [int]$TimeoutMinutes = 20
)

# Espera a que termine el workflow ecurity de actions para este commit
# 0 si paso, 1 si fallo, 3 si se agoto el tiempo.

$headers = @{
  Accept     = 'application/vnd.github+json'
  'User-Agent' = 'jenkins'
}
if ($env:GH_TOKEN) { $headers['Authorization'] = "Bearer $env:GH_TOKEN" }

$deadline = (Get-Date).AddMinutes($TimeoutMinutes)
Write-Output "Esperando el workflow de seguridad de $Repo @ $Sha (max $TimeoutMinutes min)"

while ((Get-Date) -lt $deadline) {
  try {
    $runs = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/actions/runs?head_sha=$Sha&event=push&per_page=20" -Headers $headers -TimeoutSec 30
    $run = $runs.workflow_runs | Where-Object { $_.name -eq 'Security' } | Select-Object -First 1
    if ($null -eq $run) {
      Write-Output 'GitHub aun no registra el workflow de este commit...'
    }
    elseif ($run.status -ne 'completed') {
      Write-Output "En curso: $($run.status)"
    }
    elseif ($run.conclusion -eq 'success') {
      Write-Output "Seguridad OK: $($run.html_url)"
      exit 0
    }
    else {
      Write-Output "FALLO la seguridad ($($run.conclusion)): $($run.html_url)"
      exit 1
    }
  }
  catch {
    Write-Output "Error consultando GitHub: $($_.Exception.Message)"
    if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401 -and $headers.ContainsKey('Authorization')) {
      Write-Output 'GH_TOKEN rechazado (401): continuando sin token. Renovar el PAT de la credencial Github_Jenkins.'
      $headers.Remove('Authorization')
    }
  }
  Start-Sleep -Seconds 15
}

Write-Output "Timeout: el workflow de seguridad no termino en $TimeoutMinutes min."
exit 3
