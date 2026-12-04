$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $null
try {
  $inputFile = (Get-ChildItem -Filter '*.docx' | Select-Object -First 1).FullName
  $pdfPath = Join-Path (Get-Location) 'qa_render\prd_preview.pdf'
  $doc = $word.Documents.Open($inputFile, $false, $true)
  $doc.ExportAsFixedFormat($pdfPath, 17)
  Write-Output "Pages: $($doc.ComputeStatistics(2))"
} finally {
  if ($doc) { $doc.Close(0) }
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
