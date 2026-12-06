$ErrorActionPreference = "Stop"

if ($env:SEED_DEMO -ne "true") {
    throw "Refusing to seed demo data: set SEED_DEMO=true explicitly."
}

$databaseUrl = $env:DIRECT_URL
if (-not $databaseUrl) {
    $databaseUrl = $env:DATABASE_URL
}
if (-not $databaseUrl) {
    $databaseUrl = "jdbc:postgresql://localhost:5432/campusos"
}
if ($databaseUrl.StartsWith("jdbc:", [StringComparison]::OrdinalIgnoreCase)) {
    $databaseUrl = $databaseUrl.Substring(4)
}

$databaseUser = $env:DB_USER
if (-not $databaseUser) {
    $databaseUser = "campusos"
}
$databasePassword = $env:DB_PASSWORD
if (-not $databasePassword) {
    $databasePassword = "campusos"
}
$env:PGPASSWORD = $databasePassword

$seedFile = Join-Path $PSScriptRoot "..\apps\api\src\main\resources\db\seed\demo_seed.sql"
$connectionArgs = @(
    $databaseUrl,
    "-U", $databaseUser,
    "-v", "ON_ERROR_STOP=1",
    "-c", "SET campusos.seed_demo TO 'true'",
    "-f", $seedFile
)
& psql @connectionArgs
if ($LASTEXITCODE -ne 0) {
    throw "Demo seed failed with exit code $LASTEXITCODE"
}
