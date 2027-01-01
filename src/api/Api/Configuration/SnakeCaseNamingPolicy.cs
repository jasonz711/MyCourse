using System.Text;
using System.Text.Json;

namespace Api.Configuration;

/// <summary>
/// Converts PascalCase member names to snake_case on the wire (e.g. PriceCents -> price_cents),
/// so the JSON contract matches the PostgreSQL columns and the web typed client (design doc §4).
/// Applied globally in Program.cs via ConfigureHttpJsonOptions.
/// </summary>
public sealed class SnakeCaseNamingPolicy : JsonNamingPolicy
{
    public static SnakeCaseNamingPolicy Instance { get; } = new();

    public override string ConvertName(string name)
    {
        if (string.IsNullOrEmpty(name))
        {
            return name;
        }

        var builder = new StringBuilder(name.Length + 4);
        for (var i = 0; i < name.Length; i++)
        {
            var c = name[i];
            if (char.IsUpper(c) && i > 0)
            {
                var previous = name[i - 1];
                var next = i + 1 < name.Length ? name[i + 1] : '\0';
                // Insert a separator before a new word: before any upper-case letter that follows a
                // lower-case letter, and at the start of an acronym run that ends with a lower-case
                // letter (e.g. HTTPResponse -> http_response).
                if (!char.IsUpper(previous) || (next != '\0' && char.IsLower(next)))
                {
                    builder.Append('_');
                }
            }
            builder.Append(char.ToLowerInvariant(c));
        }
        return builder.ToString();
    }
}