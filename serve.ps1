# A tiny local web server, so the browser can load phrases.json.
# Only this computer can reach it. Start it with start.cmd.
param([switch]$NoBrowser)

$url = 'http://localhost:8000/'
$types = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.png'  = 'image/png'
}

$server = New-Object System.Net.HttpListener
$server.Prefixes.Add($url)
try {
    $server.Start()
} catch {
    Write-Host "Could not start at $url. Is the app already running in another window?"
    exit 1
}

Write-Host "Cantonese lessons: $url"
Write-Host 'Close this window to stop.'
if (-not $NoBrowser) { Start-Process $url }

try {
    while ($true) {
        # Wait in short steps so Ctrl+C still works.
        $pending = $server.GetContextAsync()
        while (-not $pending.Wait(250)) { }
        $context = $pending.Result
        $response = $context.Response
        try {
            # Only the file name is used, so nothing outside this folder can be read.
            $name = [IO.Path]::GetFileName($context.Request.Url.AbsolutePath)
            if (-not $name) { $name = 'index.html' }
            $file = Join-Path $PSScriptRoot $name
            $type = $types[[IO.Path]::GetExtension($name)]

            if ($type -and (Test-Path -LiteralPath $file -PathType Leaf)) {
                $bytes = [IO.File]::ReadAllBytes($file)
                $response.ContentType = $type
                $response.Headers.Add('Cache-Control', 'no-store')
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            } else {
                $response.StatusCode = 404
            }
        } catch {
            Write-Host "Request failed: $_"
        } finally {
            try { $response.Close() } catch { }
        }
    }
} finally {
    $server.Close()
}
