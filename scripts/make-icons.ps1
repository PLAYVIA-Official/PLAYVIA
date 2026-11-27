# Генерирует иконки Playvia из официального логотипа (assets/logo-playvia.png).
# Качество: пошаговое уменьшение (HighQualityBicubic) + мягкая резкость для мелких размеров.
#   powershell -ExecutionPolicy Bypass -File scripts\make-icons.ps1 [-Emblem]
# -Emblem: для размеров 16–48 px использовать только знак «P» из того же логотипа
#          (надпись PLAYVIA на таких размерах физически не читается).
param(
  [string]$Source = "assets\logo-playvia.png",
  [string]$OutDir = "src-tauri\icons",
  [switch]$Emblem
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
public static class IconKit {
  static Bitmap Resize(Image src, Rectangle crop, int size) {
    Bitmap cur = new Bitmap(crop.Width, crop.Height, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(cur)) g.DrawImage(src, new Rectangle(0, 0, crop.Width, crop.Height), crop, GraphicsUnit.Pixel);
    while (cur.Width / 2 >= size) {
      var next = new Bitmap(cur.Width / 2, cur.Height / 2, PixelFormat.Format32bppArgb);
      Draw(cur, next); cur.Dispose(); cur = next;
    }
    var fin = new Bitmap(size, size, PixelFormat.Format32bppArgb);
    Draw(cur, fin); cur.Dispose();
    return fin;
  }
  static void Draw(Bitmap a, Bitmap b) {
    using (var g = Graphics.FromImage(b)) {
      g.CompositingQuality = CompositingQuality.HighQuality;
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.SmoothingMode = SmoothingMode.HighQuality;
      using (var wrap = new ImageAttributes()) {
        wrap.SetWrapMode(WrapMode.TileFlipXY);
        g.DrawImage(a, new Rectangle(0, 0, b.Width, b.Height), 0, 0, a.Width, a.Height, GraphicsUnit.Pixel, wrap);
      }
    }
  }
  static void Sharpen(Bitmap bmp, double amount) {
    if (amount <= 0) return;
    int w = bmp.Width, h = bmp.Height;
    var d = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int stride = d.Stride; var src = new byte[stride * h];
    System.Runtime.InteropServices.Marshal.Copy(d.Scan0, src, 0, src.Length);
    var dst = (byte[])src.Clone();
    for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) for (int c = 0; c < 3; c++) {
      int i = y * stride + x * 4 + c;
      double blur = 0;
      for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) blur += src[i + dy * stride + dx * 4];
      blur /= 9.0;
      double v = src[i] + amount * (src[i] - blur);
      dst[i] = (byte)Math.Max(0, Math.Min(255, Math.Round(v)));
    }
    System.Runtime.InteropServices.Marshal.Copy(dst, 0, d.Scan0, dst.Length);
    bmp.UnlockBits(d);
  }
  static Bitmap Make(string path, int size, bool emblem) {
    using (var src = Image.FromFile(path)) {
      int s = src.Width;
      var crop = emblem ? new Rectangle((int)(s * 0.295), (int)(s * 0.17), (int)(s * 0.48), (int)(s * 0.48)) : new Rectangle(0, 0, s, src.Height);
      var bmp = Resize(src, crop, size);
      Sharpen(bmp, size <= 32 ? 0.55 : size <= 64 ? 0.35 : size <= 128 ? 0.2 : 0);
      return bmp;
    }
  }
  public static byte[] Png(string path, int size, bool emblem) {
    using (var bmp = Make(path, size, emblem))
    using (var ms = new MemoryStream()) { bmp.Save(ms, ImageFormat.Png); return ms.ToArray(); }
  }
  // Классическая запись ICO (BITMAPINFOHEADER + 32-bit BGRA снизу вверх + маска AND).
  // RC.EXE принимает PNG-сжатие только для 256x256, остальные размеры — в DIB.
  public static byte[] Dib(string path, int size, bool emblem) {
    using (var bmp = Make(path, size, emblem))
    using (var ms = new MemoryStream())
    using (var bw = new BinaryWriter(ms)) {
      int maskStride = ((size + 31) / 32) * 4;
      bw.Write(40); bw.Write(size); bw.Write(size * 2); bw.Write((short)1); bw.Write((short)32);
      bw.Write(0); bw.Write(size * size * 4 + maskStride * size); bw.Write(0); bw.Write(0); bw.Write(0); bw.Write(0);
      for (int y = size - 1; y >= 0; y--)
        for (int x = 0; x < size; x++) {
          var c = bmp.GetPixel(x, y);
          bw.Write(c.B); bw.Write(c.G); bw.Write(c.R); bw.Write(c.A);
        }
      bw.Write(new byte[maskStride * size]); // логотип непрозрачный: маска пустая
      bw.Flush();
      return ms.ToArray();
    }
  }
}
"@

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root $Source
$out = Join-Path $root $OutDir
$pub = Join-Path $root 'public'
New-Item -ItemType Directory -Force $out, $pub | Out-Null
function P([int]$size) { return [IconKit]::Png($src, $size, ($Emblem -and $size -le 48)) }

foreach ($s in 16, 24, 32, 48, 64, 256) { [IO.File]::WriteAllBytes((Join-Path $out "$($s)x$($s).png"), (P $s)) }
[IO.File]::WriteAllBytes((Join-Path $out '128x128.png'), (P 128))
[IO.File]::WriteAllBytes((Join-Path $out '128x128@2x.png'), (P 256))
[IO.File]::WriteAllBytes((Join-Path $out 'icon.png'), (P 512))

$sizes = 16, 24, 32, 48, 64, 128, 256
# Все записи в классическом формате DIB: так файл принимает компилятор ресурсов Windows (RC.EXE)
$images = $sizes | ForEach-Object { ,([IconKit]::Dib($src, $_, ($Emblem -and $_ -le 48))) }
$ms = New-Object IO.MemoryStream; $bw = New-Object IO.BinaryWriter($ms)
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $len = $images[$i].Length; $b = [byte]($(if ($s -ge 256) { 0 } else { $s }))
  $bw.Write($b); $bw.Write($b); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$len); $bw.Write([UInt32]$offset); $offset += $len
}
foreach ($img in $images) { $bw.Write($img) }
$bw.Flush(); [IO.File]::WriteAllBytes((Join-Path $out 'icon.ico'), $ms.ToArray())

[IO.File]::WriteAllBytes((Join-Path $pub 'logo.png'), (P 1024))
[IO.File]::WriteAllBytes((Join-Path $pub 'logo-64.png'), ([IconKit]::Png($src, 128, [bool]$Emblem)))
Write-Host "OK: icon.ico ($($sizes -join ', ')), emblem=$([bool]$Emblem)"
