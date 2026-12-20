param(
    [string]$TargetDirectory
)

$ErrorActionPreference = "Stop"

try {
    if ([string]::IsNullOrWhiteSpace($TargetDirectory)) {
        $TargetDirectory = Read-Host "waveXX.json があるディレクトリのパスを入力してください"
    }

    $TargetDirectory = $TargetDirectory.Trim().Trim('"')

    if (-not (Test-Path -LiteralPath $TargetDirectory -PathType Container)) {
        throw "指定されたディレクトリが見つかりません: $TargetDirectory"
    }

    # wave1.json, wave2.json ... の形式だけを対象にする
    $files = @(
        Get-ChildItem -LiteralPath $TargetDirectory -File |
        Where-Object { $_.Name -match '^wave([0-9]+)\.json$' } |
        ForEach-Object {
            [PSCustomObject]@{
                Number = [int]([regex]::Match($_.Name, '^wave([0-9]+)\.json$').Groups[1].Value)
                File   = $_
            }
        } |
        Sort-Object Number
    )

    if ($files.Count -eq 0) {
        throw "waveXX.json 形式のファイルが見つかりませんでした。"
    }

    # wave1 から連番になっているか確認
    for ($i = 0; $i -lt $files.Count; $i++) {
        $expected = $i + 1
        if ($files[$i].Number -ne $expected) {
            throw "wave$expected.json がありません。連番になっているか確認してください。"
        }
    }

    $all = [System.Collections.Generic.List[object]]::new()

    foreach ($entry in $files) {
        $waveNumber = $entry.Number
        $offset = ($waveNumber - 1) * 60

        Write-Host "読み込み中: $($entry.File.Name) (加算値: $offset)"

        $jsonText = Get-Content -LiteralPath $entry.File.FullName -Raw -Encoding UTF8
        $data = ConvertFrom-Json -InputObject $jsonText

        foreach ($item in @($data)) {
            # 形式A: item.wave.time
            if ($null -ne $item.wave) {
                if ($null -eq $item.wave.time) {
                    throw "$($entry.File.Name) に wave.time がないデータがあります。"
                }

                $item.wave.time = [double]$item.wave.time + $offset
            }
            # 形式B: item.time
            elseif ($null -ne $item.PSObject.Properties['time']) {
                $item.time = [double]$item.time + $offset
            }
            else {
                throw "$($entry.File.Name) に time または wave.time がないデータがあります。"
            }

            $all.Add($item)
        }
    }

    $outputPath = Join-Path $TargetDirectory "all.json"
    $outputJson = ConvertTo-Json -InputObject @($all.ToArray()) -Depth 100
    $outputJson = $outputJson -replace '(?m)^  ', ' '
    Set-Content -LiteralPath $outputPath -Value $outputJson -Encoding UTF8

    Write-Host ""
    Write-Host "完了: $outputPath" -ForegroundColor Green
    Write-Host "結合したデータ数: $($all.Count)"
}
catch {
    Write-Host ""
    Write-Host "エラー: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Read-Host "Enterキーで終了"
