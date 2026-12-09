param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$PayloadBase64
)

$ErrorActionPreference = 'Stop'
try {
  $json = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($PayloadBase64))
  $request = ConvertFrom-Json -InputObject $json
  $executable = [string]$request.command
  $cliArguments = [string[]]@($request.args | ForEach-Object { [string]$_ })
  if ([string]::IsNullOrWhiteSpace($executable)) {
    throw 'Missing executable in encoded CLI request.'
  }
  & $executable @cliArguments
  if ($null -ne $LASTEXITCODE) {
    exit $LASTEXITCODE
  }
  exit 0
}
catch {
  [System.Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
