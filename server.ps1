# Local run: powershell -ExecutionPolicy Bypass -File server.ps1
# Serves this folder plus the same /api/... routes as worker.js. Reachable from this computer only.
param([int]$Port = 8080)
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "http://localhost:$Port/  (Ctrl+C - stop)"
$handler = {
  param($ctx, $root, $cache)
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  [Net.ServicePointManager]::DefaultConnectionLimit = 24
  $gps = 'https://gps.poltava.ua/'
  # Silpo stores in Poltava, same order as in worker.js.
  $silpo = @('1edb7330-4b55-6878-a70f-73524574f50b', '1edb7351-8383-658a-a450-d5cf071d641d', '1edb736b-f3e3-68ec-9f84-73524574f50b', '1ef5671c-11ba-692a-b390-0d58805ea694')
  # ATB stores in Poltava, same order as in worker.js.
  $atb = @(442, 310, 960, 630)
  $api = @{
    'light' = 'https://api.lapka.help/v1/regions/poltava?operator=oblenergo'
    'alarm' = 'https://api.ukrainealarm.com/api/v3/alerts'
    'grid' = 'https://t.me/s/Ukrenergo'
    'cinema' = 'https://multiplex.ua/cinema/poltava/ekvator'; 'shelters' = 'https://online.poltava.ua/map/near'
    'news/kolo' = 'https://kolo.news/rss'; 'news/hvylia' = 'https://poltavawave.com.ua/feed/'; 'news/hvylia-foto' = 'https://poltavawave.com.ua/rss/'; 'news/0532' =
 'https://www.0532.ua/rss'
    'news/suspilne' = 'https://suspilne.media/poltava/'; 'releases' = 'https://api.github.com/repos/n1xeooo/ritm/releases?per_page=8'
    'weather' = 'https://api.open-meteo.com/v1/forecast?latitude=49.5883&longitude=34.5514&timezone=Europe%2FKyiv&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,surface_pressure,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset,uv_index_max,wind_gusts_10m_max&forecast_days=10&wind_speed_unit=ms'
    'air' = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=49.5883&longitude=34.5514&timezone=Europe%2FKyiv&current=european_aqi'; 'rates/usd' = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json&valcode=USD'; 'rates/eur' = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json&valcode=EUR'
    'events/ibilet' = 'https://poltava.internet-bilet.ua/'; 'events/karabas' = 'https://poltava.karabas.com/'
    'events/concert' = 'https://concert.ua/uk/catalog/poltava/all-categories'
    'gps/online' = $gps + 'online.json'; 'gps/route' = $gps + 'routes/{0}.json'
    'goods/atb' = 'https://www.atbmarket.com/catalog/{0}?page={1}'
    'goods/silpo' = 'https://sf-ecom-api.silpo.ua/v1/uk/branches/{3}/products?limit=100&offset={2}&deliveryType=SelfPickup&includeChildCategories=true&category={0}'
    'goods/metro' = 'https://stores-api.zakaz.ua/stores/48215625/categories/{0}/products/?per_page=100&page={1}'
    'search/silpo' = 'https://sf-ecom-api.silpo.ua/v1/uk/branches/{3}/products?limit=100&offset={2}&deliveryType=SelfPickup&search={0}'
    'search/metro' = 'https://stores-api.zakaz.ua/stores/48215625/products/search/?q={0}&per_page=100&page={1}'
    'gps/path' = $gps + 'path.php?act=path&id={0}'; 'gps/stops' = $gps + 'stops.php?act=stops&id={0}'
  }
  $mime = @{ '.html' = 'text/html'; '.js' = 'text/javascript'; '.css' = 'text/css'; '.json' = 'application/json'
    '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'; '.woff2' = 'font/woff2'; '.png' = 'image/png'; '.webp' = 'image/webp'; '.jpg' = 'image/jpeg' }
  $res = $ctx.Response
  $res.Headers['Cache-Control'] = 'no-store'
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($path.StartsWith('/api/')) {
      $name = $path.Substring(5); $id = [string]$ctx.Request.QueryString['id']
      if (-not $api.ContainsKey($name)) { $res.StatusCode = 404; return }
      $find = $name.StartsWith('search/'); $goods = $find -or $name.StartsWith('goods/')
      # QueryString decodes with the system code page, so the search words are read as UTF-8 here.
      if ($find -and $ctx.Request.Url.Query -match '[?&]q=([^&]*)') { $id = [Uri]::UnescapeDataString($Matches[1]) }
      $rule = if ($find) { '^[\p{L}\p{N} .,%&+\u2019-]{2,60}$' } elseif ($goods) { '^[a-z0-9-]{3,60}$' } else { '^pt_(trol|bus)\d{1,3}$' }
      if ($api[$name].Contains('{0}') -and $id -cnotmatch $rule) { $res.StatusCode = 400; return }
      $page = 1; [void][int]::TryParse([string]$ctx.Request.QueryString['page'], [ref]$page); $page = [Math]::Min(12, [Math]::Max(1, $page))
      $branch = 0; [void][int]::TryParse([string]$ctx.Request.QueryString['branch'], [ref]$branch); $branch = [Math]::Min($silpo.Count - 1, [Math]::Max(0, $branch))
      $slot = if ($goods) { "$name $id $branch $page" } else { $name }
      $hit = $cache[$slot]
      if ($hit -and $hit.until -gt [DateTime]::UtcNow) { $bytes = $hit.bytes } else {
      $rq = [Net.WebRequest]::Create($api[$name].Replace('{0}', [Uri]::EscapeDataString($id)).Replace('{1}', [string]$page).Replace('{2}', [string](($page - 1) * 100)).Replace('{3}', $silpo[$branch]).Replace('?page=1', '')
)
      if ($goods) { $rq.Headers['Accept-Language'] = 'uk' }
      if ($name -eq 'goods/atb') { $rq.Headers['Cookie'] = "nstore_id=$($atb[$branch])" }
      if ($name -eq 'light') {
        # The key is kept in .dev.vars (not in git): LAPKA_API_KEY=lpk_live_...
        $vars = Join-Path $root '.dev.vars'; $key = ''
        if ((Test-Path -LiteralPath $vars) -and [IO.File]::ReadAllText($vars) -match '(?m)^\s*LAPKA_API_KEY\s*=\s*"?([\w-]+)') { $key = $Matches[1] }
        if (-not $key) { $res.StatusCode = 503; return }
        $rq.Headers['Authorization'] = "Bearer $key"
      }
      if ($name -eq 'alarm') {
        # Also in .dev.vars: UKRAINEALARM_KEY=... Without it the site shows no alerts.
        $vars = Join-Path $root '.dev.vars'; $key = ''
        if ((Test-Path -LiteralPath $vars) -and [IO.File]::ReadAllText($vars) -match '(?m)^\s*UKRAINEALARM_KEY\s*=\s*"?([\w:-]+)') { $key = $Matches[1] }
        if (-not $key) { $res.StatusCode = 503; return }
        $rq.Headers['Authorization'] = $key
      }
      $rq.AutomaticDecompression = "GZip"; $rq.UserAgent = "Mozilla/5.0 (compatible; RitmWeb/1.0)"; $rq.Timeout = 25000; $rq.ReadWriteTimeout = 25000
      try { $rs = $rq.GetResponse(); $ms = New-Object IO.MemoryStream; try { $rs.GetResponseStream().CopyTo($ms) } finally { $rs.Close() }; $bytes = $ms.ToArray() } catch { $res.StatusCode = 502; return }
      if ($name -eq 'news/hvylia') {
        # Photos are only inside the article text: keep the link to the first one, drop the text.
        $bytes = [Text.Encoding]::UTF8.GetBytes([regex]::Replace([Text.Encoding]::UTF8.GetString($bytes), '(?s)<content:encoded>(.*?)</content:encoded>', { param($m) $i = [regex]::Match($m.Groups[1].Value, '<img[^>]*?\ssrc="(https:[^"<>]+)"'); if ($i.Success) { '<enclosure url="' + ($i.Groups[1].Value -replace '&(?!amp;)', '&amp;') + '"/>' } else { '' } }))
      } elseif ($name.StartsWith('news/')) {
 $bytes = [Text.Encoding]::UTF8.GetBytes([regex]::Replace([Text.Encoding]::UTF8.GetString($bytes), '(?s)<(content:encoded|yandex:full-text)>.*?</\1>', '')) }
      if ($name.StartsWith('events/')) { $bytes = [Text.Encoding]::UTF8.GetBytes((([regex]::Matches([Text.Encoding]::UTF8.GetString($bytes), '(?s)<script[^>]*ld\+json[^>]*>.*?</script>') | ForEach-Object { $_.Value }) -join "`n")) }
      if ($name -eq 'goods/atb') {
        # First line: number of pages. Then one line per product: link, title, price, old price, unit, brand, photo, 1 = out of stock.
        $res0 = @('catalog-item__title[\s\S]*?href="([^"]+)"', 'catalog-item__title[\s\S]*?<a[^>]*>([^<]*)', 'value="([\d.]+)" class="product-price__top', 'value="([\d.]+)" class="product-price__bottom', 'product-price__unit">([^<]*)', 'data-brand="([^"]*)', '<img src="([^"]+)" class="catalog-item__img')
        $html = [Text.Encoding]::UTF8.GetString($bytes); $last = 1
        foreach ($m in [regex]::Matches($html, '[?&;]page=(\d+)')) { $last = [Math]::Max($last, [int]$m.Groups[1].Value) }
        $lines = $html -split '<article' | Select-Object -Skip 1 | ForEach-Object { $a = $_; (@($res0 | ForEach-Object { ([regex]::Match($a, $_).Groups[1].Value -replace '\s+', ' ').Trim() }) + [string][int]$a.Contains('catalog-item--not-available')) -join "`t" }
        $bytes = [Text.Encoding]::UTF8.GetBytes((@("#pages`t$last") + $lines) -join "`n")

      }
      if ($name -eq 'light') { $cache[$name] = @{ bytes = $bytes; until = [DateTime]::UtcNow.AddSeconds(55) } }
      if ($name -eq 'alarm') { $cache[$name] = @{ bytes = $bytes; until = [DateTime]::UtcNow.AddSeconds(61) } }
      if ($goods) { $cache[$slot] =
 @{ bytes = $bytes; until = [DateTime]::UtcNow.AddMinutes(60) } }
      if ($name.StartsWith('news/')) { $cache[$name] = @{ bytes = $bytes; until = [DateTime]::UtcNow.AddSeconds(30) } }
      if ($name -match "^events/|^(cinema|shelters)$") {
 $cache[$name] = @{ bytes = $bytes; until = [DateTime]::UtcNow.AddMinutes(5) } }
      }
      $res.ContentType = 'text/plain; charset=utf-8'
    } else {
      # Hidden files (.dev.vars holds the key, .git) and names with ":" are never served.
      if ($path -match '[/\\]\.|:') { $res.StatusCode = 404; return }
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
$cache = [hashtable]::Synchronized(@{})
$pool = [RunspaceFactory]::CreateRunspacePool(8, 48)
$pool.Open()
# A changed server.ps1 (for example after an update) is picked up without a manual restart.
$stamp = (Get-Item -LiteralPath $PSCommandPath).LastWriteTimeUtc; $again = $false
try {
  while ($listener.IsListening) {
    $task = $listener.GetContextAsync()
    while (-not $task.Wait(300)) {
      $now = (Get-Item -LiteralPath $PSCommandPath -ErrorAction SilentlyContinue).LastWriteTimeUtc
      if ($now -and $now -ne $stamp) {
        $stamp = $now; $bad = $null
        [void][Management.Automation.Language.Parser]::ParseFile($PSCommandPath, [ref]$null, [ref]$bad)
        if (-not $bad) { $again = $true; break }
      }
    }
    if ($again) { break }
    $ps = [PowerShell]::Create()
    $ps.RunspacePool = $pool
    [void]$ps.AddScript($handler).AddArgument($task.Result).AddArgument($PSScriptRoot).AddArgument($cache)
    [void]$ps.BeginInvoke()
  }
} finally { $listener.Close() }
if ($again) { & $PSCommandPath -Port $Port }
