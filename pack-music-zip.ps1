[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$SourceDir,
    [Parameter(Mandatory = $true)][string]$OutZip
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Assert-RegularDirectoryChain([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force
    while ($null -ne $item) {
        if (-not ($item.Attributes -band [IO.FileAttributes]::Directory) -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Expected a normal directory, not a link or junction: $($item.FullName)"
        }
        $item = $item.Parent
    }
}

$source = (Resolve-Path -LiteralPath $SourceDir).ProviderPath
$target = [IO.Path]::GetFullPath($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutZip))
$targetParent = [IO.Path]::GetDirectoryName($target)
$sourcePrefix = $source.TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
Assert-RegularDirectoryChain $source
Assert-RegularDirectoryChain $targetParent
if ([IO.Path]::GetExtension($target) -ine '.zip' -or $target.StartsWith($sourcePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose a .zip output outside the source directory.'
}
if (Test-Path -LiteralPath $target) { throw "Output already exists. Choose a new filename: $target" }

$pending = [Collections.Generic.Stack[string]]::new()
$pending.Push($source)
$files = [Collections.Generic.List[object]]::new()
$extensions = '.mp3', '.flac', '.wav', '.ogg', '.m4a', '.aac', '.opus'
$total = 0L
while ($pending.Count) {
    foreach ($item in Get-ChildItem -LiteralPath ($pending.Pop()) -Force) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Links are not allowed: $($item.FullName)" }
        if ($item.PSIsContainer) {
            $pending.Push($item.FullName)
        } elseif ($item.Extension -in $extensions -and $item.Length -gt 0) {
            $total += $item.Length
            if ($item.Length -gt 64MB -or $total -gt 256MB -or $files.Count -ge 100) {
                throw 'Music ZIP limit: 64 MiB per track, 256 MiB total, 100 tracks. Split the collection into smaller packs.'
            }
            $entryName = $item.FullName.Substring($sourcePrefix.Length).Replace('\', '/')
            if ([Text.Encoding]::UTF8.GetByteCount($entryName) -gt 4096) { throw 'Audio path is too long.' }
            $files.Add([pscustomobject]@{ File = $item.FullName; Entry = $entryName; Length = $item.Length })
        }
    }
}
if (-not $files.Count) { throw 'No supported audio files found.' }

# Exclusive creation: the final filename stays untouched until all entries are verified.
$temp = Join-Path $targetParent ('.miccheck-music-' + [guid]::NewGuid().ToString('N') + '.tmp')
$created = $false
try {
    $stream = [IO.File]::Open($temp, [IO.FileMode]::CreateNew, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
    $created = $true
    try {
        $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create, $true, [Text.Encoding]::UTF8)
        try {
            foreach ($file in $files) {
                [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.File, $file.Entry, [IO.Compression.CompressionLevel]::NoCompression)
            }
        } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }

    $zip = [IO.Compression.ZipFile]::OpenRead($temp)
    try {
        if ($zip.Entries.Count -ne $files.Count) { throw 'Music ZIP entry count mismatch.' }
        foreach ($file in $files) {
            $entry = $zip.GetEntry($file.Entry)
            if (-not $entry -or $entry.Length -ne $file.Length -or $entry.CompressedLength -gt 64MB) {
                throw "Music ZIP entry mismatch: $($file.Entry)"
            }
            $entryStream = $entry.Open()
            try { $entryHash = (Get-FileHash -InputStream $entryStream).Hash } finally { $entryStream.Dispose() }
            if ($entryHash -ne (Get-FileHash -LiteralPath $file.File).Hash) { throw "Music ZIP data mismatch: $($file.Entry)" }
        }
    } finally { $zip.Dispose() }

    Assert-RegularDirectoryChain $targetParent
    $resolvedTemp = (Resolve-Path -LiteralPath $temp).ProviderPath
    if ($resolvedTemp -ine $temp -or [IO.Path]::GetDirectoryName($target) -ine $targetParent) { throw 'Unexpected output path.' }
    [IO.File]::Move($resolvedTemp, $target) # Never replaces an existing output, even if it appeared while packing.
    $created = $false
    Write-Output "Created $target ($($files.Count) verified tracks)."
} finally {
    if ($created -and (Test-Path -LiteralPath $temp -PathType Leaf)) {
        $resolvedTemp = (Resolve-Path -LiteralPath $temp).ProviderPath
        if ($resolvedTemp -ieq $temp -and -not ((Get-Item -LiteralPath $resolvedTemp -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            Remove-Item -LiteralPath $resolvedTemp
        }
    }
}
