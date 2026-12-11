using ZXing;
using ZXing.Common;
using ZXing.SkiaSharp;
using SkiaSharp;

namespace Magasin.Api.Mappings
{
    public static class Helpers
    {
        
    public static string? GenererCodeBarre(string codeBarre)
    {
        if (string.IsNullOrWhiteSpace(codeBarre))
            return null;

        var writer = new BarcodeWriter
        {
            Format = BarcodeFormat.CODE_128,
            Options = new EncodingOptions
            {
                Height = 100,
                Width = 300,
                Margin = 2,
                PureBarcode = false
            }
        };

        using SKBitmap bitmap = writer.Write(codeBarre);
        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);

        return Convert.ToBase64String(data.ToArray());
    }
    }
}