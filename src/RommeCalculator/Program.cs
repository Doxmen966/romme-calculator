using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using RommeCalculator.Components;
using RommeCalculator.Data;
using RommeCalculator.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();

var dataDirectory = builder.Configuration["DataDirectory"] ?? "App_Data";
if (!Path.IsPathRooted(dataDirectory))
{
    dataDirectory = Path.Combine(AppContext.BaseDirectory, dataDirectory);
}
Directory.CreateDirectory(dataDirectory);
var dbPath = Path.Combine(dataDirectory, "romme.db");

builder.Services.AddDbContextFactory<RommeDbContext>(options =>
    options.UseSqlite($"Data Source={dbPath}"));

builder.Services.AddDataProtection()
    .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(dataDirectory, "keys")));

builder.Services.AddScoped<PlayerService>();
builder.Services.AddScoped<GameService>();
builder.Services.AddScoped<StatisticsService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<IDbContextFactory<RommeDbContext>>().CreateDbContext();
    db.Database.Migrate();
}

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}
app.UseStatusCodePagesWithReExecute("/not-found", createScopeForStatusCodePages: true);
app.UseHttpsRedirection();

app.UseAntiforgery();

app.MapStaticAssets();
app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode();

app.Run();
