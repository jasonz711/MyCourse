using Microsoft.AspNetCore.HttpOverrides;
using Api.Auth;
using Api.Configuration;
using Api.Contracts;
using Api.Data;
using Api.Endpoints;
using Api.Middleware;
using Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Forwarded headers so Request.Scheme/Host reflect the client origin behind the App Service TLS proxy.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;
    options.KnownProxies.Clear();
    options.KnownIPNetworks.Clear(); // Trust the platform proxy; narrow this if self-hosted.
});

// JSON wire contract is snake_case (matches DB columns and the web typed client; design doc §4).
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.PropertyNamingPolicy = SnakeCaseNamingPolicy.Instance);

// Options (env-backed; see .env.example and design doc §10).
builder.Services.Configure<StripeOptions>(builder.Configuration.GetSection(StripeOptions.SectionName));
builder.Services.Configure<CloudflareOptions>(builder.Configuration.GetSection(CloudflareOptions.SectionName));
builder.Services.Configure<ResendOptions>(builder.Configuration.GetSection(ResendOptions.SectionName));
builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection(AuthOptions.SectionName));

// Data access: Dapper over Npgsql; schema managed by DbUp (not EF Core).
builder.Services.AddSingleton<IDbConnectionFactory, NpgsqlDbConnectionFactory>();

// Application services.
builder.Services.AddSingleton<SlidingWindowRateLimiter>();
builder.Services.AddScoped<ISessionService, SessionService>();
builder.Services.AddScoped<EntitlementService>();
builder.Services.AddScoped<CatalogService>();
builder.Services.AddScoped<MagicLinkService>();
builder.Services.AddScoped<StripeCheckoutService>();
builder.Services.AddScoped<StripeWebhookHandler>();
builder.Services.AddSingleton<IStreamService, NotImplementedStreamService>();
builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>(client => client.BaseAddress = new Uri("https://api.resend.com/"));
builder.Services.AddHttpClient<StripeCheckoutService>();
// Bare HttpClient for admin-initiated third-party calls (e.g. Cloudflare Stream upload tickets).
builder.Services.AddHttpClient();

// CORS allow-list of storefront origins (design doc §10; secrets never in repo).
var corsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(cors =>
{
    cors.AddDefaultPolicy(policy => policy
        .WithOrigins(corsOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials());
});

var app = builder.Build();

// Fail fast on bad config in production.
if (app.Environment.IsProduction())
{
    var missing = new List<string>();
    if (string.IsNullOrWhiteSpace(app.Configuration.GetConnectionString("Postgres"))) missing.Add("CONNECTIONSTRINGS__POSTGRES");
    if (string.IsNullOrWhiteSpace(app.Configuration["Stripe:ApiKey"])) missing.Add("STRIPE__APIKEY");
    if (string.IsNullOrWhiteSpace(app.Configuration["Stripe:WebhookSecret"])) missing.Add("STRIPE__WEBHOOKSECRET");
    if (missing.Count > 0)
    {
        throw new InvalidOperationException($"Missing required configuration: {string.Join(", ", missing)}");
    }
}

// Run DbUp migrations on startup; fail fast if they fail.
Migrator.Run(app.Configuration);
AdminBootstrapper.Run(app.Configuration, app.Services.GetRequiredService<IDbConnectionFactory>());

app.UseForwardedHeaders();
app.UseErrorEnvelope();
app.UseCors();

app.MapHealthEndpoints();
app.MapCatalogEndpoints();
app.MapAuthEndpoints();
app.MapBillingEndpoints();
app.MapLearningEndpoints();
app.MapAdminEndpoints();
app.MapWebhookEndpoints();

app.Run();