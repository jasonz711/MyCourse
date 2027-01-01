using System.Net.Http.Headers;
using Api.Configuration;
using Microsoft.Extensions.Options;

namespace Api.Services;

/// <summary>Transactional email via Resend (magic-link login). Fails soft in dev when unconfigured.</summary>
public sealed class ResendEmailSender(HttpClient httpClient, IOptions<ResendOptions> options, ILogger<ResendEmailSender> logger) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken = default)
    {
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            logger.LogWarning("Resend not configured — email to {To} not sent. Subject: {Subject}", to, subject);
            return;
        }

        httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", settings.ApiKey);
        var response = await httpClient.PostAsJsonAsync(
            "emails",
            new { from = settings.FromEmail, to = new[] { to }, subject, html = htmlBody },
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
            logger.LogError("Resend rejected the send ({Status}): {Body}", (int)response.StatusCode, errorBody);
        }
        response.EnsureSuccessStatusCode();
    }
}