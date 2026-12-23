# Local run: powershell -ExecutionPolicy Bypass -File server.ps1
# Serves this folder plus the same /api/... routes as worker.js. Reachable from this computer only.
param([int]$Port = 8080)
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "http://localhost:$Port/  (Ctrl+C - stop)"
$handler = {
  param($ctx, $root)
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $gps = 'https://gps.poltava.ua/'
  $api = @{
    'alerts' = 'https://api.alerts.in.ua/v3/alerts/active.md'; 'grid' = 'https://t.me/s/Ukrenergo'
    'cinema' = 'https://multiplex.ua/cinema/poltava/ekvator'; 'shelters' = 'https://online.poltava.ua/map/near'
    'gps/online' = $gps + 'online.json'; 'gps/route' = $gps + 'routes/{0}.json'
    'gps/path' = $gps + 'path.php?act=path&id={0}'; 'gps/stops' = $gps + 'stops.php?act=stops&id={0}'
  }
  $mime = @{ '.html' = 'text/html'; '.js' = 'text/javascript'; '.css' = 'text/css'; '.json' = 'application/json'
    '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png' }
  $res = $ctx.Response
  $res.Headers['Cache-Control'] = 'no-store'
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($path.StartsWith('/api/')) {
      $name = $path.Substring(5); $id = [string]$ctx.Request.QueryString['id']
      if (-not $api.ContainsKey($name)) { $res.StatusCode = 404; return }
      if ($api[$name].Contains('{0}') -and $id -notmatch '^pt_(trol|bus)\d{1,3}$') { $res.StatusCode = 400; return }
      $wc = New-Object System.Net.WebClient
      $wc.Headers['User-Agent'] = 'Mozilla/5.0 (compatible; RitmWeb/1.0)'
      try { $bytes = $wc.DownloadData($api[$name].Replace('{0}', $id)) } catch { $res.StatusCode = 502; return }
      $res.ContentType = 'text/plain; charset=utf-8'
    } else {
      if ($path.EndsWith('/')) { $path += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
      if (-not $file.StartsWith($root + '\') -or -not (Test-Path -LiteralPath $file -PathType Leaf)) { $res.StatusCode = 404; return }
      $type = $mime[[IO.Path]::GetExtension($file)]
      if (-not $type) { $res.StatusCode = 404; return }
      $res.ContentType = "$type; charset=utf-8"
      $bytes = [IO.File]::ReadAllBytes($file)
    }
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } catch { } finally { $res.Close() }
}
$pool = [RunspaceFactory]::CreateRunspacePool(1, 12)
$pool.Open()
try {
  while ($listener.IsListening) {
    $task = $listener.GetContextAsync()
    while (-not $task.Wait(300)) { }
    $ps = [PowerShell]::Create()
    $ps.RunspacePool = $pool
    [void]$ps.AddScript($handler).AddArgument($task.Result).AddArgument($PSScriptRoot)
    [void]$ps.BeginInvoke()
  }
} finally { $listener.Stop() }
