$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:8080/")
$listener.Start()

Write-Host "Server running at http://localhost:8080/"
Write-Host "Press Ctrl+C to stop."

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $localFilePath = Join-Path (Get-Location) $request.Url.LocalPath.Replace("/", "\")
        if ($localFilePath.EndsWith("\")) { 
            $localFilePath += "index.html" 
        }
        
        if (Test-Path $localFilePath) {
            $content = [System.IO.File]::ReadAllBytes($localFilePath)
            $response.ContentLength64 = $content.Length
            
            if ($localFilePath.EndsWith(".html")) { $response.ContentType = "text/html" }
            elseif ($localFilePath.EndsWith(".css")) { $response.ContentType = "text/css" }
            elseif ($localFilePath.EndsWith(".js")) { $response.ContentType = "application/javascript" }
            
            $response.OutputStream.Write($content, 0, $content.Length)
        } else {
            $response.StatusCode = 404
        }
        $response.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
